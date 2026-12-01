// 文件名规则（唯一所有者：Core）。依据 docs/CONSTRAINTS.md「原始文件名」与「创建语义」。

/** 原始文件名（不含扩展名）的最大 Unicode 码点数。 */
export const MAX_BASENAME_CODE_POINTS = 48;

/** 允许的单个码点：Unicode Script=Han、ASCII 字母数字、普通空格 U+0020、下划线、ASCII 连字符。 */
const ALLOWED_CODE_POINT = /^[\p{Script=Han}A-Za-z0-9 _-]$/u;

/** 忽略 ASCII 大小写后拒绝的保留名（小写形式）。 */
const RESERVED_BASENAMES = new Set<string>([
	'con',
	'prn',
	'aux',
	'nul',
	...Array.from({ length: 9 }, (_, i) => `com${i + 1}`),
	...Array.from({ length: 9 }, (_, i) => `lpt${i + 1}`),
]);

/**
 * 同级等价键：先 NFC，再把 ASCII A–Z 映射为 a–z。两个名称的键逐码点相等即视为占用。
 * 只用于同级比较，不作为写入的文件名。
 */
export function siblingKey(name: string): string {
	return name.normalize('NFC').replace(/[A-Z]/g, (c) => c.toLowerCase());
}

/**
 * 校验原始输入（不修剪、不做 NFC、不调用 normalizePath）。
 * 规则：1 至 48 个码点；每个码点都在允许集合内；不得以空格开头或结尾；忽略 ASCII 大小写后不是保留名。
 */
export function isValidBasename(raw: unknown): raw is string {
	if (typeof raw !== 'string') return false;
	const points = Array.from(raw);
	if (points.length < 1 || points.length > MAX_BASENAME_CODE_POINTS) return false;
	for (const point of points) {
		if (!ALLOWED_CODE_POINT.test(point)) return false;
	}
	if (points[0] === ' ' || points[points.length - 1] === ' ') return false;
	if (RESERVED_BASENAMES.has(siblingKey(raw))) return false;
	return true;
}
