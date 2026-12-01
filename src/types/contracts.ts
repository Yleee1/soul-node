// 模块间共享契约（唯一所有者：Core；其他模块只读引用，变更须报总控）。
// 依据 docs/INTERFACES.md「数据契约」。类型收窄说明：Entry.key 与 Draft 的键使用
// FieldKey（字段目录的字面量联合），等价于规格中的 string 键，但拒绝目录之外的键。
import type { DimensionId, FieldKey } from './catalog';

/** 已纳入输出的一条键值，按字段目录顺序排列。 */
export type Entry = Readonly<{ key: FieldKey; value: string }>;

/** 单个字段的草稿输入。valueRevision 在值变动时递增；healthConsentRevision 仅健康字段使用。 */
export type FieldInput = Readonly<{
	selected: boolean;
	value: string;
	include: boolean;
	healthConsentRevision?: number;
	valueRevision: number;
}>;

/** 内存草稿（仅一次会话内存在，不持久化）。 */
export type Draft = Readonly<{
	revision: number;
	dimensions: ReadonlySet<DimensionId>;
	fields: ReadonlyMap<FieldKey, FieldInput>;
}>;

/**
 * 目标位置。folderPath 为相对 Vault 根的目录；根目录以零长度字符串 "" 表示。
 * basename 不含扩展名。
 */
export type Target = Readonly<{ folderPath: string; basename: string }>;

/** 预览快照；token 绑定 Vault、会话、revision、请求序号、父目录对象、路径与完整 source。 */
export type Snapshot = Readonly<{
	token: string;
	path: string;
	source: string;
	revision: number;
	/** 纳入字段数。 */
	count: number;
	/** 其中健康字段数。 */
	healthCount: number;
	/** 仍选中且值非全空白、但未纳入的字段数。 */
	excludedCount: number;
}>;

/**
 * 预检或确认失败的原因码。pending 不在此列：它是 Frontend 对未结算 confirm 的界面状态，
 * 不属于 SaveResult。
 */
export type Issue = 'empty' | 'invalid' | 'unavailable' | 'occupied' | 'busy' | 'stale';

/** confirm 的结算结果。 */
export type SaveResult =
	| { kind: 'created'; path: string }
	| { kind: 'blocked'; issue: Issue }
	| { kind: 'uncertain'; path: string };

/** 按目录顺序输出当前选中、已纳入且非全空白的项；仅 Core 实现。 */
export type ProjectFn = (draft: Draft) => readonly Entry[];

/** 纯函数渲染，输出确定文本；仅 Template 实现，不接触草稿。 */
export type RenderFn = (entries: readonly Entry[]) => string;

/** 生成预览快照或失败原因；仅 Core 实现。 */
export type PreviewFn = (draft: Draft, target: Target) => Promise<Snapshot | Issue>;

/** 消费 token 并尝试新建文件；仅 Core 实现。 */
export type ConfirmFn = (token: string) => Promise<SaveResult>;
