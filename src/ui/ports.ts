// Frontend 对外契约与可注入的 Core 操作接口。
// 仅依赖 src/types（共享契约），不依赖 src/core 内部文件或 obsidian 运行时。
import type {
	ConfirmFn,
	DimensionId,
	Draft,
	FieldKey,
	Issue,
	PreviewFn,
	Snapshot,
	Target,
} from '../types';

/** 目标文件夹选项；根目录 folderPath 必须为零长度字符串 ""。 */
export type FolderOption = Readonly<{
	folderPath: string;
	/** 可选显示标签；省略时由 UI 按「当前 Vault（根目录）」或「当前 Vault / <path>」格式展示。 */
	label?: string;
}>;

/** 实例级挂起保存信息（create 已发出但尚未结算）。 */
export type PendingSaveInfo = Readonly<{
	path: string;
}>;

/**
 * Core / Integration 注入给 Frontend 的操作端口。
 * 必填项仅包含预览、确认与可见目录枚举；会话生命周期钩子均为可选，方便按 Core 实现接入。
 */
export type ProfileUiCoreOps = Readonly<{
	/** 枚举当前 Vault 中已存在、可见的正常文件夹（含根目录 ""）。 */
	listFolders: () => readonly FolderOption[] | Promise<readonly FolderOption[]>;
	/** 生成不可变预览快照或预检失败原因码。 */
	preview: PreviewFn;
	/** 消费 token 并尝试新建文件。 */
	confirm: ConfirmFn;
	/** 可选：新编辑会话开始时通知 Core。 */
	beginSession?: () => void;
	/** 可选：编辑取消、关闭或插件卸载时通知 Core 使未发起 create 的会话失效。 */
	cancelSession?: () => void;
	/** 可选：草稿或目标每次变更递增 revision 后通知 Core。 */
	onDraftRevision?: (revision: number) => void;
	/** 可选：查询 Core 侧实例级未结算保存状态。 */
	getPendingSave?: () => PendingSaveInfo | null;
}>;

/** 窗口导航步骤。 */
export type ProfileUiStep =
	| 'select-dimensions'
	| 'edit-fields'
	| 'preview'
	| 'pending'
	| 'created';

/** 预览区域状态。 */
export type PreviewStatus = 'idle' | 'loading' | 'ready' | 'stale' | 'issue';

/** 草稿计数摘要（与 INTERFACES.md 中 Snapshot 计数口径一致）。 */
export type DraftCounts = Readonly<{
	/** 已纳入输出的字段数。 */
	count: number;
	/** 其中已逐项同意并纳入的健康字段数。 */
	healthCount: number;
	/** 仍选中且非全空白、但当前未纳入的字段数。 */
	excludedCount: number;
}>;

/** 无法确认是否落盘的反馈信息（confirm 返回 uncertain）。 */
export type UncertainFeedback = Readonly<{
	path: string;
}>;

/** 成功新建结果（confirm 返回 created）。 */
export type CreatedFeedback = Readonly<{
	path: string;
}>;

/** 传给 DOM 视图渲染的只读状态快照。 */
export type ProfileUiState = Readonly<{
	step: ProfileUiStep;
	/** 是否处于“未结算期间从命令重开”的只读等待模式（无草稿）。 */
	reopenedPendingOnly: boolean;
	/** 是否处于全跳过空态（无选中维度或无合格字段）。 */
	allSkipped: boolean;
	draft: Draft;
	counts: DraftCounts;
	target: Target;
	folders: readonly FolderOption[];
	foldersLoaded: boolean;
	previewStatus: PreviewStatus;
	snapshot: Snapshot | null;
	previewIssue: Issue | null;
	pendingSave: PendingSaveInfo | null;
	uncertain: UncertainFeedback | null;
	created: CreatedFeedback | null;
	/** 当前会话是否已关闭或已销毁。 */
	closed: boolean;
}>;

/** Frontend 对外暴露的弹窗控制器抽象（供测试替身或 Obsidian Modal 适配层实现）。 */
export interface ProfileModalHandle {
	open(): void;
	close(): void;
	/** 强制关闭（用于按钮点击或插件卸载），不受中文输入法组字 Esc 拦截。 */
	forceClose(): void;
	focus?(): void;
}

/** 便于调用方按维度/字段键快速引用的只读重导出类型。 */
export type { DimensionId, Draft, FieldKey, Issue, Snapshot, Target };
