// 独立 QA 本地读取器（仅依据 docs/INTERFACES.md 与 docs/DEVELOPMENT_REQUIREMENTS.md 编写，
// 零引用 src/templates/**，用于 PA-06 与 PA-09 往返解码、资料边界核对及未知 schema 版本拦截）。

export class UnsupportedSchemaError extends Error {
	constructor(public readonly schemaVersion: unknown) {
		super(`Unsupported profile_schema: ${String(schemaVersion)}`);
		this.name = 'UnsupportedSchemaError';
	}
}

export class ProfileFormatError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'ProfileFormatError';
	}
}

export interface ParsedProfileEntry {
	readonly key: string;
	readonly label: string;
	readonly value: string;
	readonly fenceLength: number;
}

export interface ParsedProfileDocument {
	readonly profileSchema: number;
	readonly title: string;
	readonly fixedNoticeOutsideFences: string;
	readonly summary: Readonly<{ key: string; value: string; fenceLength: number }> | null;
	readonly entries: readonly ParsedProfileEntry[];
	readonly healthProvided: boolean;
}

/**
 * 独立解析 Profile v1 原始 UTF-8 字节：
 * 1. 严格校验无 BOM、无 CR、末尾恰好一个 LF；
 * 2. 校验 frontmatter 仅含整数 profile_schema，非 1 立即抛出 UnsupportedSchemaError；
 * 3. 先识别围栏边界再解析结构标题，围栏内伪标题/假字段不产生文档结构；
 * 4. 抽取时剥离闭合围栏前的唯一结构性 LF，完整保留原值前后空格与末尾换行。
 */
export function parseProfileV1Bytes(rawBytes: Buffer): ParsedProfileDocument {
	if (rawBytes.length >= 3 && rawBytes[0] === 0xef && rawBytes[1] === 0xbb && rawBytes[2] === 0xbf) {
		throw new ProfileFormatError('UTF-8 BOM is forbidden');
	}
	if (rawBytes.includes(0x0d)) {
		throw new ProfileFormatError('CR (0x0D) is forbidden; expected LF-only');
	}
	if (rawBytes.length === 0 || rawBytes[rawBytes.length - 1] !== 0x0a) {
		throw new ProfileFormatError('Missing trailing LF');
	}
	if (rawBytes.length >= 2 && rawBytes[rawBytes.length - 2] === 0x0a) {
		throw new ProfileFormatError('Multiple trailing LFs at EOF');
	}

	const text = rawBytes.toString('utf8');
	const lines = text.slice(0, -1).split('\n');
	let cursor = 0;

	const expectLine = (expected: string, context: string): void => {
		if (lines[cursor] !== expected) {
			throw new ProfileFormatError(`Expected ${context} (${JSON.stringify(expected)}), got ${JSON.stringify(lines[cursor])}`);
		}
		cursor += 1;
	};

	const readFencedBlock = (): { value: string; fenceLength: number } => {
		const openLine = lines[cursor];
		if (openLine === undefined) {
			throw new ProfileFormatError('Unexpected EOF while expecting opening fence');
		}
		const openMatch = /^(`{3,})text$/.exec(openLine);
		if (openMatch === null || openMatch[1] === undefined) {
			throw new ProfileFormatError(`Invalid opening fence: ${JSON.stringify(openLine)}`);
		}
		const fence = openMatch[1];
		cursor += 1;

		const bodyLines: string[] = [];
		let closed = false;
		while (cursor < lines.length) {
			const line = lines[cursor]!;
			cursor += 1;
			if (line === fence) {
				closed = true;
				break;
			}
			bodyLines.push(line);
		}
		if (!closed) {
			throw new ProfileFormatError(`Unclosed fence of length ${fence.length}`);
		}
		// 渲染规则在完整值后加 1 个结构性 LF 再接闭合围栏；split('\n') 下直接以 '\n' 拼接
		// bodyLines 即恰好剥离闭合围栏前的那个唯一结构性 LF，同时保留值自带的末尾换行（表现为末元素 ""）。
		return { value: bodyLines.join('\n'), fenceLength: fence.length };
	};

	// 1. Frontmatter
	expectLine('---', 'frontmatter open');
	const fmLines: string[] = [];
	while (cursor < lines.length && lines[cursor] !== '---') {
		fmLines.push(lines[cursor]!);
		cursor += 1;
	}
	expectLine('---', 'frontmatter close');
	if (fmLines.length !== 1) {
		throw new ProfileFormatError(`Frontmatter must contain only profile_schema, got ${fmLines.length} lines`);
	}
	const schemaMatch = /^profile_schema:\s*(\d+)$/.exec(fmLines[0]!);
	if (schemaMatch === null || schemaMatch[1] === undefined) {
		throw new UnsupportedSchemaError(fmLines[0]);
	}
	const schemaVersion = Number.parseInt(schemaMatch[1], 10);
	if (schemaVersion !== 1) {
		throw new UnsupportedSchemaError(schemaVersion);
	}

	// 2. 固定一级标题与固定资料说明（位于所有用户围栏之外）
	expectLine('# 个人 Profile', 'H1 title');
	expectLine('', 'blank line after H1');
	const fixedNoticeOutsideFences = lines[cursor];
	if (fixedNoticeOutsideFences !== '以下自述是用户提供的个人资料。') {
		throw new ProfileFormatError(`Unexpected fixed notice: ${JSON.stringify(fixedNoticeOutsideFences)}`);
	}
	cursor += 1;
	expectLine('', 'blank line after fixed notice');

	// 3. 可选摘要节
	let summary: { key: string; value: string; fenceLength: number } | null = null;
	if (lines[cursor] === '## 摘要') {
		cursor += 1;
		const srcLine = lines[cursor];
		const srcMatch = /^摘自 `([a-z]+\.[a-z]+)`$/.exec(srcLine ?? '');
		if (srcMatch === null || srcMatch[1] === undefined) {
			throw new ProfileFormatError(`Invalid summary source line: ${JSON.stringify(srcLine)}`);
		}
		const summaryKey = srcMatch[1];
		cursor += 1;
		expectLine('', 'blank line before summary fence');
		const block = readFencedBlock();
		summary = { key: summaryKey, value: block.value, fenceLength: block.fenceLength };
		expectLine('', 'blank line after summary section');
	}

	// 4. 自述节
	expectLine('## 自述', 'self-description section heading');
	const entries: ParsedProfileEntry[] = [];
	const seenKeys = new Set<string>();

	while (cursor < lines.length) {
		expectLine('', 'blank line before entry heading');
		const headingLine = lines[cursor];
		const headingMatch = /^### ([^（]+)（([a-z]+\.[a-z]+)）$/.exec(headingLine ?? '');
		if (headingMatch === null || headingMatch[1] === undefined || headingMatch[2] === undefined) {
			throw new ProfileFormatError(`Invalid entry heading: ${JSON.stringify(headingLine)}`);
		}
		const label = headingMatch[1];
		const key = headingMatch[2];
		if (seenKeys.has(key)) {
			throw new ProfileFormatError(`Duplicate entry key in output: ${key}`);
		}
		seenKeys.add(key);
		cursor += 1;

		const block = readFencedBlock();
		entries.push({ key, label, value: block.value, fenceLength: block.fenceLength });
	}

	if (entries.length === 0) {
		throw new ProfileFormatError('Self-description section has zero entries');
	}

	if (summary !== null) {
		const allowedSummaryKeys = new Set(['basic.intro', 'work.role', 'study.goal']);
		if (!allowedSummaryKeys.has(summary.key)) {
			throw new ProfileFormatError(`Disallowed summary source key: ${summary.key}`);
		}
		const matched = entries.find((e) => e.key === summary.key);
		if (matched === undefined || matched.value !== summary.value) {
			throw new ProfileFormatError(`Summary mismatch for key ${summary.key}`);
		}
	}

	const healthProvided = entries.some((e) => e.key.startsWith('health.'));
	return {
		profileSchema: schemaVersion,
		title: '个人 Profile',
		fixedNoticeOutsideFences,
		summary,
		entries,
		healthProvided,
	};
}
