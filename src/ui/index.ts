// Frontend 公开导入入口。
// Integration 通过此入口挂接原生窗口与可注入的 Core 操作，无需触及内部实现细节。
export { ProfileModal, ProfileModalLauncher } from './modal';
export {
	ProfileUiCoordinator,
	ProfileUiSessionController,
	cloneDraftImmutable,
	cloneTargetImmutable,
	computeDraftCounts,
	createEmptyDraft,
	isBlankValue,
	type StateListener,
} from './controller';
export { ProfileModalView } from './view';
export { ImeCompositionGuard, type KeyboardEventLike } from './ime';
export {
	UI_COPY,
	describeIssue,
	formatExcludedNotice,
	formatFolderOptionLabel,
	formatPreviewCounts,
} from './copy';
export type {
	CreatedFeedback,
	DraftCounts,
	FolderOption,
	PendingSaveInfo,
	PreviewStatus,
	ProfileModalHandle,
	ProfileUiCoreOps,
	ProfileUiState,
	ProfileUiStep,
	UncertainFeedback,
} from './ports';
