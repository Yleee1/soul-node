// Markdown 渲染（唯一所有者：Template）。
// 纯函数：只接收 Core 已过滤的 Entry[]，不访问宿主、文件系统、网络或设置，不修改输入。
// 依据 docs/INTERFACES.md「render」、docs/DEVELOPMENT_REQUIREMENTS.md 完整样例，以及已批准的 PA-06、PA-09 字符级格式。
import {
	FIELD_CATALOG,
	PROFILE_SCHEMA_VERSION,
	PROFILE_SOURCE_NOTICE,
	PROFILE_TITLE,
	SELF_DESCRIPTION_HEADING,
	SUMMARY_HEADING,
	SUMMARY_SOURCE_ORDER,
	type Entry,
	type RenderFn,
} from '../types';

/** 字段稳定键到中文标签；仅由字段目录派生，不接受外部输入。 */
const LABEL_BY_KEY: ReadonlyMap<string, string> = new Map(
	FIELD_CATALOG.map((field): [string, string] => [field.key, field.label]),
);

/** 通过校验、非空白、待输出的一项。 */
type Item = Readonly<{ key: string; label: string; value: string }>;

/**
 * 校验输入并去除空白项。未知键与重复键属于调用方契约错误，直接抛出；
 * 全空白值按规格省略（与 project 的过滤规则一致），键名一并不输出。
 */
function selectItems(entries: readonly Entry[]): Item[] {
	const seen = new Set<string>();
	const items: Item[] = [];
	for (const entry of entries) {
		const label = LABEL_BY_KEY.get(entry.key);
		if (label === undefined) {
			throw new TypeError(`render: 未知字段键 ${String(entry.key)}`);
		}
		if (seen.has(entry.key)) {
			throw new TypeError(`render: 重复字段键 ${entry.key}`);
		}
		seen.add(entry.key);
		if (/^\s*$/.test(entry.value)) {
			continue;
		}
		items.push({ key: entry.key, label, value: entry.value });
	}
	return items;
}

/** 按固定优先级取首个已纳入字段作为摘要来源；无可用字段时返回 undefined。 */
function pickSummary(items: readonly Item[]): Item | undefined {
	for (const key of SUMMARY_SOURCE_ORDER) {
		const hit = items.find((item) => item.key === key);
		if (hit !== undefined) {
			return hit;
		}
	}
	return undefined;
}

/** 归一 CRLF 与单独 CR 为 LF；其余字符（前后空格、连续换行、末尾换行）原样保留。 */
function normalizeLineEndings(value: string): string {
	return value.replace(/\r\n?/g, '\n');
}

/**
 * 围栏长度 = max(3, 值中最长连续反引号数 + 1)。
 * 值内任一反引号行的长度都小于围栏，因而无法提前闭合围栏。
 */
function fenceFor(value: string): string {
	let longest = 0;
	for (const run of value.match(/`+/g) ?? []) {
		longest = Math.max(longest, run.length);
	}
	return '`'.repeat(Math.max(3, longest + 1));
}

/**
 * 单个用户值的 text 围栏块：起始围栏 + "text" + LF，接归一后的完整值，
 * 再加一个结构性 LF 与闭合围栏及 LF。抽取时去掉这一个结构性 LF。
 */
function fencedBlock(value: string): string {
	const fence = fenceFor(value);
	return `${fence}text\n${normalizeLineEndings(value)}\n${fence}\n`;
}

/**
 * 渲染完整 Profile（schema 1）。输出顺序：frontmatter、一级标题、固定资料说明、
 * 可选摘要节、自述节。自述项保持输入顺序；摘要节无可用字段时整节省略。
 * 若过滤后没有任何可输出项，抛出 RangeError（Core 应在 preview 阶段以 empty 处理）。
 */
export const render: RenderFn = (entries) => {
	const items = selectItems(entries);
	if (items.length === 0) {
		throw new RangeError('render: 没有可输出的自述项');
	}

	const summary = pickSummary(items);
	const out: string[] = [
		'---\n',
		`profile_schema: ${PROFILE_SCHEMA_VERSION}\n`,
		'---\n',
		`# ${PROFILE_TITLE}\n`,
		'\n',
		`${PROFILE_SOURCE_NOTICE}\n`,
	];

	if (summary !== undefined) {
		out.push(
			'\n',
			`## ${SUMMARY_HEADING}\n`,
			`摘自 \`${summary.key}\`\n`,
			'\n',
			fencedBlock(summary.value),
		);
	}

	out.push('\n', `## ${SELF_DESCRIPTION_HEADING}\n`);
	for (const item of items) {
		out.push('\n', `### ${item.label}（${item.key}）\n`, fencedBlock(item.value));
	}

	return out.join('');
};
