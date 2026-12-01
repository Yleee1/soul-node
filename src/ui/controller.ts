// 原生 Modal 的会话状态机与实例级提交协调器（无 obsidian 运行时依赖，可在 node:test 中直接验证）。
// 严格遵循 docs/SPEC.md、docs/INTERFACES.md、docs/CONSTRAINTS.md、docs/UI_PROPOSAL.md。
import {
	DEFAULT_BASENAME,
	FIELD_CATALOG,
	type DimensionId,
	type Draft,
	type FieldDefinition,
	type FieldInput,
	type FieldKey,
	type Issue,
	type SaveResult,
	type Snapshot,
	type Target,
} from '../types';
import type {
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

const FIELD_BY_KEY = new Map<FieldKey, FieldDefinition>(
	FIELD_CATALOG.map((field) => [field.key, field]),
);

const FIELDS_BY_DIMENSION = new Map<DimensionId, readonly FieldDefinition[]>();
for (const field of FIELD_CATALOG) {
	const existing = FIELDS_BY_DIMENSION.get(field.dimension) ?? [];
	FIELDS_BY_DIMENSION.set(field.dimension, [...existing, field]);
}

/** 判断字段值是否为空或全空白。 */
export function isBlankValue(value: string): boolean {
	return value.trim().length === 0;
}

/** 按目录规则计算当前草稿的纳入数、健康纳入数与已填写但未纳入数（与 INTERFACES.md 一致）。 */
export function computeDraftCounts(draft: Draft): DraftCounts {
	let count = 0;
	let healthCount = 0;
	let nonEmptySelectedCount = 0;

	for (const field of FIELD_CATALOG) {
		if (!draft.dimensions.has(field.dimension)) {
			continue;
		}
		const input = draft.fields.get(field.key);
		if (!input || !input.selected) {
			continue;
		}
		if (isBlankValue(input.value)) {
			continue;
		}
		nonEmptySelectedCount += 1;

		if (!input.include) {
			continue;
		}
		if (field.health && input.healthConsentRevision !== input.valueRevision) {
			continue;
		}

		count += 1;
		if (field.health) {
			healthCount += 1;
		}
	}

	return {
		count,
		healthCount,
		excludedCount: nonEmptySelectedCount - count,
	};
}

/** 创建空草稿（六维未选、零字段、版本 0）。 */
export function createEmptyDraft(revision = 0): Draft {
	return Object.freeze({
		revision,
		dimensions: new Set<DimensionId>(),
		fields: new Map<FieldKey, FieldInput>(),
	});
}

/** 生成深度隔离且字段对象冻结的草稿副本，用于传给 Core 的 preview()。 */
export function cloneDraftImmutable(draft: Draft): Draft {
	const dimensions = new Set<DimensionId>(draft.dimensions);
	const fields = new Map<FieldKey, FieldInput>();
	for (const [key, input] of draft.fields.entries()) {
		const copy: FieldInput =
			input.healthConsentRevision !== undefined
				? Object.freeze({
						selected: input.selected,
						value: input.value,
						include: input.include,
						healthConsentRevision: input.healthConsentRevision,
						valueRevision: input.valueRevision,
					})
				: Object.freeze({
						selected: input.selected,
						value: input.value,
						include: input.include,
						valueRevision: input.valueRevision,
					});
		fields.set(key, copy);
	}
	return Object.freeze({
		revision: draft.revision,
		dimensions,
		fields,
	});
}

/** 生成不可变 Target 副本，不修剪、不规范化原始 basename。 */
export function cloneTargetImmutable(target: Target): Target {
	return Object.freeze({
		folderPath: target.folderPath,
		basename: target.basename,
	});
}

export type StateListener = (state: ProfileUiState) => void;

interface ActivePendingRecord {
	readonly path: string;
	readonly promise: Promise<SaveResult>;
	readonly originSessionId: number;
}

/**
 * 单次弹窗会话的状态控制器。
 * 不持久化任何草稿；关闭、保存成功或卸载时立即释放内存中的输入与健康授权。
 */
export class ProfileUiSessionController {
	readonly sessionId: number;
	readonly reopenedPendingOnly: boolean;

	private readonly core: ProfileUiCoreOps;
	private readonly coordinator: ProfileUiCoordinator;
	private readonly listeners = new Set<StateListener>();

	private step: ProfileUiStep;
	private allSkipped = false;
	private revision = 0;
	private dimensions = new Set<DimensionId>();
	private fields = new Map<FieldKey, FieldInput>();
	private target: Target = Object.freeze({
		folderPath: '',
		basename: DEFAULT_BASENAME,
	});
	private folders: readonly FolderOption[] = [];
	private foldersLoaded = false;

	private previewStatus: PreviewStatus = 'idle';
	private previewSeq = 0;
	private snapshot: Snapshot | null = null;
	private previewIssue: Issue | null = null;
	private pendingSave: PendingSaveInfo | null;
	private uncertain: UncertainFeedback | null = null;
	private created: CreatedFeedback | null = null;

	private closed = false;
	private disposed = false;

	constructor(
		sessionId: number,
		core: ProfileUiCoreOps,
		coordinator: ProfileUiCoordinator,
		initialPending: PendingSaveInfo | null,
	) {
		this.sessionId = sessionId;
		this.core = core;
		this.coordinator = coordinator;
		this.reopenedPendingOnly = initialPending !== null;
		this.pendingSave = initialPending ? Object.freeze({ path: initialPending.path }) : null;
		this.step = initialPending !== null ? 'pending' : 'select-dimensions';
	}

	get isClosed(): boolean {
		return this.closed;
	}

	subscribe(listener: StateListener): () => void {
		if (this.closed || this.disposed) {
			return () => {};
		}
		this.listeners.add(listener);
		return () => {
			this.listeners.delete(listener);
		};
	}

	getState(): ProfileUiState {
		const draft = cloneDraftImmutable({
			revision: this.revision,
			dimensions: this.dimensions,
			fields: this.fields,
		});
		return Object.freeze({
			step: this.step,
			reopenedPendingOnly: this.reopenedPendingOnly,
			allSkipped: this.allSkipped,
			draft,
			counts: computeDraftCounts(draft),
			target: cloneTargetImmutable(this.target),
			folders: this.folders,
			foldersLoaded: this.foldersLoaded,
			previewStatus: this.previewStatus,
			snapshot: this.snapshot,
			previewIssue: this.previewIssue,
			pendingSave: this.pendingSave,
			uncertain: this.uncertain,
			created: this.created,
			closed: this.closed,
		});
	}

	private isEditable(): boolean {
		return (
			!this.closed &&
			!this.disposed &&
			!this.reopenedPendingOnly &&
			this.step !== 'pending' &&
			this.step !== 'created'
		);
	}

	private emit(): void {
		if (this.closed || this.disposed) {
			return;
		}
		const state = this.getState();
		for (const listener of Array.from(this.listeners)) {
			if (this.closed || this.disposed) {
				break;
			}
			listener(state);
		}
	}

	private bumpRevisionAndInvalidatePreview(): void {
		this.revision += 1;
		this.core.onDraftRevision?.(this.revision);
		if (this.snapshot !== null || this.previewStatus === 'ready' || this.previewStatus === 'loading') {
			this.snapshot = null;
			this.previewStatus = 'stale';
			this.previewIssue = null;
		} else if (this.previewStatus === 'issue') {
			this.snapshot = null;
			this.previewStatus = 'stale';
			this.previewIssue = null;
		}
	}

	private clearDimensionFields(dimension: DimensionId): void {
		const dimFields = FIELDS_BY_DIMENSION.get(dimension) ?? [];
		for (const field of dimFields) {
			this.fields.delete(field.key);
		}
	}

	private clearDraftMemory(): void {
		this.dimensions.clear();
		this.fields.clear();
		this.snapshot = null;
		this.previewIssue = null;
		this.previewStatus = 'idle';
		this.target = Object.freeze({
			folderPath: '',
			basename: DEFAULT_BASENAME,
		});
	}

	// ---- 步骤 1：维度选择 ----

	toggleDimension(dimension: DimensionId, selected: boolean): void {
		if (!this.isEditable()) {
			return;
		}
		if (selected) {
			this.dimensions.add(dimension);
			this.allSkipped = false;
		} else {
			this.dimensions.delete(dimension);
			this.clearDimensionFields(dimension);
		}
		this.bumpRevisionAndInvalidatePreview();
		this.emit();
	}

	continueToEdit(): void {
		if (!this.isEditable()) {
			return;
		}
		this.step = 'edit-fields';
		this.allSkipped = this.dimensions.size === 0;
		this.emit();
	}

	// ---- 步骤 2：字段填写与健康逐项同意 ----

	backToSelectDimensions(): void {
		if (!this.isEditable()) {
			return;
		}
		this.step = 'select-dimensions';
		this.allSkipped = false;
		this.emit();
	}

	skipDimension(dimension: DimensionId): void {
		if (!this.isEditable()) {
			return;
		}
		this.dimensions.delete(dimension);
		this.clearDimensionFields(dimension);
		this.allSkipped = this.dimensions.size === 0;
		this.bumpRevisionAndInvalidatePreview();
		this.emit();
	}

	toggleField(key: FieldKey, selected: boolean): void {
		if (!this.isEditable()) {
			return;
		}
		const def = FIELD_BY_KEY.get(key);
		if (!def || !this.dimensions.has(def.dimension)) {
			return;
		}
		if (selected) {
			if (!this.fields.has(key)) {
				this.fields.set(
					key,
					Object.freeze({
						selected: true,
						value: '',
						include: false,
						valueRevision: 0,
					}),
				);
			}
		} else {
			// 取消选择字段时清除对应值、写入勾选与健康同意
			this.fields.delete(key);
		}
		this.bumpRevisionAndInvalidatePreview();
		this.emit();
	}

	setFieldValue(key: FieldKey, value: string): void {
		if (!this.isEditable()) {
			return;
		}
		const def = FIELD_BY_KEY.get(key);
		if (!def || !this.dimensions.has(def.dimension)) {
			return;
		}
		const prev = this.fields.get(key);
		if (!prev || !prev.selected) {
			return;
		}
		// 即使改回原值也递增 valueRevision 与会话 revision，并撤销健康字段同意
		const next: FieldInput = Object.freeze({
			selected: true,
			value,
			include: prev.include,
			valueRevision: prev.valueRevision + 1,
		});
		this.fields.set(key, next);
		this.bumpRevisionAndInvalidatePreview();
		this.emit();
	}

	setFieldInclude(key: FieldKey, include: boolean): void {
		if (!this.isEditable()) {
			return;
		}
		const def = FIELD_BY_KEY.get(key);
		if (!def || !this.dimensions.has(def.dimension)) {
			return;
		}
		const prev = this.fields.get(key);
		if (!prev || !prev.selected) {
			return;
		}
		// 单独关闭「写入」只从结果排除该值，保留输入文本；健康字段关闭写入时同时撤销同意
		const keepConsent =
			include && def.health && prev.healthConsentRevision !== undefined
				? prev.healthConsentRevision
				: undefined;
		const next: FieldInput =
			keepConsent !== undefined
				? Object.freeze({
						selected: true,
						value: prev.value,
						include,
						healthConsentRevision: keepConsent,
						valueRevision: prev.valueRevision,
					})
				: Object.freeze({
						selected: true,
						value: prev.value,
						include,
						valueRevision: prev.valueRevision,
					});
		this.fields.set(key, next);
		this.bumpRevisionAndInvalidatePreview();
		this.emit();
	}

	setHealthConsent(key: FieldKey, consented: boolean): void {
		if (!this.isEditable()) {
			return;
		}
		const def = FIELD_BY_KEY.get(key);
		if (!def || !def.health || !this.dimensions.has(def.dimension)) {
			return;
		}
		const prev = this.fields.get(key);
		if (!prev || !prev.selected) {
			return;
		}
		if (consented) {
			// 健康同意必须建立在“已勾选写入且当前值非空”的前提下
			if (!prev.include || isBlankValue(prev.value)) {
				return;
			}
			this.fields.set(
				key,
				Object.freeze({
					selected: true,
					value: prev.value,
					include: prev.include,
					healthConsentRevision: prev.valueRevision,
					valueRevision: prev.valueRevision,
				}),
			);
		} else {
			this.fields.set(
				key,
				Object.freeze({
					selected: true,
					value: prev.value,
					include: prev.include,
					valueRevision: prev.valueRevision,
				}),
			);
		}
		this.bumpRevisionAndInvalidatePreview();
		this.emit();
	}

	// ---- 步骤 3：选择保存位置与预览 ----

	async goToPreview(): Promise<void> {
		if (!this.isEditable()) {
			return;
		}
		this.step = 'preview';
		this.allSkipped = this.dimensions.size === 0;
		this.emit();
		const reqSessionId = this.sessionId;
		await this.refreshFolders();
		// 目录返回前若用户已退回填写、关闭或会话被替换，则不发起预览（避免残留 loading 与迟到的确认权）
		if (this.closed || this.disposed || this.sessionId !== reqSessionId || this.step !== 'preview') {
			return;
		}
		await this.requestPreview();
	}

	backToEditFields(): void {
		if (!this.isEditable()) {
			return;
		}
		this.step = 'edit-fields';
		this.allSkipped = this.dimensions.size === 0;
		// 退回填写即放弃正在进行或已返回的预览：清空预览区域，并通知 Core 撤销已发出的确认权。
		// 迟到的预览结果因步骤已变化而被丢弃，不会再更新本窗口。
		this.snapshot = null;
		this.previewIssue = null;
		this.previewStatus = 'idle';
		this.core.onDraftRevision?.(this.revision);
		this.emit();
	}

	async refreshFolders(): Promise<void> {
		if (!this.isEditable()) {
			return;
		}
		const reqSessionId = this.sessionId;
		try {
			const result = await this.core.listFolders();
			if (this.closed || this.disposed || this.sessionId !== reqSessionId) {
				return;
			}
			const normalized: FolderOption[] = result.map((item) =>
				item.label !== undefined
					? Object.freeze({ folderPath: item.folderPath, label: item.label })
					: Object.freeze({ folderPath: item.folderPath }),
			);
			this.folders = Object.freeze(normalized);
			this.foldersLoaded = true;
			this.emit();
		} catch {
			if (this.closed || this.disposed || this.sessionId !== reqSessionId) {
				return;
			}
			this.folders = Object.freeze([]);
			this.foldersLoaded = true;
			// 仅在仍处于预览步骤时呈现预览错误；已退回填写则不改动预览区域
			if (this.step === 'preview') {
				this.previewStatus = 'issue';
				this.previewIssue = 'unavailable';
				this.snapshot = null;
			}
			this.emit();
		}
	}

	setTargetFolder(folderPath: string): void {
		if (!this.isEditable()) {
			return;
		}
		this.target = Object.freeze({
			folderPath,
			basename: this.target.basename,
		});
		this.bumpRevisionAndInvalidatePreview();
		this.emit();
	}

	setTargetBasename(basename: string): void {
		if (!this.isEditable()) {
			return;
		}
		// 严格保留原始输入，不做 trim 或 NFC 替换，交由 Core 按 CONSTRAINTS.md 校验
		this.target = Object.freeze({
			folderPath: this.target.folderPath,
			basename,
		});
		this.bumpRevisionAndInvalidatePreview();
		this.emit();
	}

	async requestPreview(): Promise<Snapshot | Issue | null> {
		// 只在预览步骤发起预览；返回填写后的请求不得启动预览（F2）
		if (!this.isEditable() || this.step !== 'preview') {
			return null;
		}

		const reqSessionId = this.sessionId;
		const reqRevision = this.revision;
		const reqSeq = ++this.previewSeq;

		const draftCopy = cloneDraftImmutable({
			revision: this.revision,
			dimensions: this.dimensions,
			fields: this.fields,
		});
		const targetCopy = cloneTargetImmutable(this.target);

		this.snapshot = null;
		this.previewIssue = null;
		this.uncertain = null;
		this.previewStatus = 'loading';
		this.emit();

		let result: Snapshot | Issue;
		try {
			result = await this.core.preview(draftCopy, targetCopy);
		} catch {
			if (!this.isPreviewCurrent(reqSessionId, reqRevision, reqSeq)) {
				return null;
			}
			this.snapshot = null;
			this.previewStatus = 'issue';
			this.previewIssue = 'unavailable';
			this.emit();
			return 'unavailable';
		}

		// 异步返回前校验会话身份、revision 与最后一次请求序号，过期即丢弃
		if (!this.isPreviewCurrent(reqSessionId, reqRevision, reqSeq)) {
			return null;
		}

		if (typeof result === 'string') {
			this.snapshot = null;
			this.previewStatus = 'issue';
			this.previewIssue = result;
			this.emit();
			return result;
		}

		if (result.revision !== reqRevision) {
			this.snapshot = null;
			this.previewStatus = 'stale';
			this.previewIssue = null;
			this.emit();
			return 'stale';
		}

		this.snapshot = Object.freeze({ ...result });
		this.previewStatus = 'ready';
		this.previewIssue = null;
		this.emit();
		return this.snapshot;
	}

	private isPreviewCurrent(reqSessionId: number, reqRevision: number, reqSeq: number): boolean {
		return (
			!this.closed &&
			!this.disposed &&
			this.step === 'preview' &&
			this.sessionId === reqSessionId &&
			this.revision === reqRevision &&
			this.previewSeq === reqSeq
		);
	}

	// ---- 确认保存与结果处理 ----

	async confirmSave(): Promise<SaveResult | null> {
		if (this.closed || this.disposed) {
			return null;
		}
		if (this.reopenedPendingOnly || this.step === 'pending' || this.coordinator.hasPendingSave()) {
			return { kind: 'blocked', issue: 'busy' };
		}
		if (
			this.step !== 'preview' ||
			this.previewStatus !== 'ready' ||
			this.snapshot === null ||
			this.snapshot.revision !== this.revision
		) {
			this.snapshot = null;
			this.previewStatus = 'stale';
			this.previewIssue = null;
			this.emit();
			return { kind: 'blocked', issue: 'stale' };
		}

		const { token, path } = this.snapshot;
		// 同步消费 UI 侧快照并立即切入等待态，防止双击重复调用 confirm()
		this.snapshot = null;
		this.previewIssue = null;
		this.uncertain = null;
		this.step = 'pending';
		this.pendingSave = Object.freeze({ path });
		this.emit();

		return this.coordinator.dispatchConfirm(this, token, path);
	}

	/** 仅由 Coordinator 在 confirm 结算且当前会话仍存活时调用。 */
	applyConfirmSettlement(result: SaveResult): void {
		if (this.closed || this.disposed) {
			return;
		}
		this.pendingSave = null;

		if (result.kind === 'created') {
			this.clearDraftMemory();
			this.step = 'created';
			this.created = Object.freeze({ path: result.path });
			this.uncertain = null;
			this.emit();
			return;
		}

		if (this.reopenedPendingOnly) {
			// 重开等待态窗口不含草稿，仅告知结算结果并允许用户关闭后新开
			if (result.kind === 'uncertain') {
				this.uncertain = Object.freeze({ path: result.path });
				this.previewIssue = null;
			} else {
				this.previewIssue = result.issue;
				this.uncertain = null;
			}
			this.emit();
			return;
		}

		// 仍在打开中的原编辑窗口：保留内存输入，清空已消费快照，提示下一步并要求重新预览
		this.step = 'preview';
		this.snapshot = null;
		if (result.kind === 'uncertain') {
			this.uncertain = Object.freeze({ path: result.path });
			this.previewStatus = 'stale';
			this.previewIssue = null;
		} else {
			this.uncertain = null;
			this.previewStatus = 'issue';
			this.previewIssue = result.issue;
		}
		this.emit();
	}

	/** 供视图中的「取消 / 退出 / 关闭」按钮触发关闭。 */
	requestClose(): void {
		this.coordinator.requestCloseActiveModal();
	}

	/** 由 Modal.onClose() 调用：销毁草稿、停止一切后续状态广播并通知 Core 取消未开始写入的会话。 */
	handleModalClosed(): void {
		if (this.closed) {
			return;
		}
		const shouldCancelCore = !this.reopenedPendingOnly && this.step !== 'created';
		this.closed = true;
		this.listeners.clear();
		this.clearDraftMemory();
		this.pendingSave = null;
		this.uncertain = null;
		this.created = null;
		this.coordinator.onSessionClosed(this, shouldCancelCore);
	}

	/** 插件卸载时调用：彻底阻断后续更新并清空内存。 */
	markDisposed(): void {
		this.disposed = true;
		this.handleModalClosed();
	}
}

/**
 * 插件实例级协调器：
 * 1. 保证同一插件实例同一时刻最多一个活动窗口（PA-01）；
 * 2. 跨窗口保存 pending 确认锁与目标路径，重开命令只显示等待态（PA-07）；
 * 3. 保证迟到的异步结果不会更新已销毁窗口或已卸载插件（PA-03 / PA-07）。
 */
export class ProfileUiCoordinator {
	private readonly core: ProfileUiCoreOps;
	private nextSessionId = 1;
	private activeSession: ProfileUiSessionController | null = null;
	private activeModal: ProfileModalHandle | null = null;
	private pendingRecord: ActivePendingRecord | null = null;
	private disposed = false;

	constructor(core: ProfileUiCoreOps) {
		this.core = core;
	}

	get isDisposed(): boolean {
		return this.disposed;
	}

	isOpen(): boolean {
		return this.activeModal !== null && this.activeSession !== null && !this.activeSession.isClosed;
	}

	getActiveSession(): ProfileUiSessionController | null {
		return this.activeSession && !this.activeSession.isClosed ? this.activeSession : null;
	}

	getPendingSave(): PendingSaveInfo | null {
		if (this.pendingRecord !== null) {
			return Object.freeze({ path: this.pendingRecord.path });
		}
		const corePending = this.core.getPendingSave?.() ?? null;
		return corePending ? Object.freeze({ path: corePending.path }) : null;
	}

	hasPendingSave(): boolean {
		return this.getPendingSave() !== null;
	}

	/**
	 * 打开或聚焦唯一窗口。
	 * - 若已有打开窗口，仅聚焦不创建第二个会话（PA-01）；
	 * - 若实例级保存尚未结算，新窗口直接进入只读等待态（PA-07）；
	 * - 否则创建空白新会话并通知 Core beginSession。
	 */
	open(createModal: (session: ProfileUiSessionController) => ProfileModalHandle): ProfileUiSessionController | null {
		if (this.disposed) {
			return null;
		}
		if (this.activeModal !== null && this.activeSession !== null && !this.activeSession.isClosed) {
			this.activeModal.focus?.();
			return this.activeSession;
		}

		const pending = this.getPendingSave();
		const sessionId = this.nextSessionId++;
		const session = new ProfileUiSessionController(sessionId, this.core, this, pending);

		this.activeSession = session;
		if (pending === null) {
			this.core.beginSession?.();
		}

		const modal = createModal(session);
		this.activeModal = modal;
		modal.open();
		return session;
	}

	requestCloseActiveModal(): void {
		if (this.activeModal !== null) {
			this.activeModal.forceClose();
		} else if (this.activeSession !== null) {
			this.activeSession.handleModalClosed();
		}
	}

	dispatchConfirm(
		originSession: ProfileUiSessionController,
		token: string,
		path: string,
	): Promise<SaveResult> {
		let confirmPromise: Promise<SaveResult>;
		try {
			confirmPromise = Promise.resolve(this.core.confirm(token)).catch(
				(): SaveResult => ({ kind: 'uncertain', path }),
			);
		} catch {
			confirmPromise = Promise.resolve({ kind: 'uncertain', path });
		}

		const record: ActivePendingRecord = {
			path,
			promise: confirmPromise,
			originSessionId: originSession.sessionId,
		};
		this.pendingRecord = record;

		const settledPromise = confirmPromise.then((result) => {
			if (this.pendingRecord === record) {
				this.pendingRecord = null;
			}
			if (this.disposed) {
				return result;
			}
			// 只更新当前存活且未销毁的窗口；已关闭的旧窗口绝不收到迟到更新
			const liveSession = this.activeSession;
			if (liveSession !== null && !liveSession.isClosed) {
				if (liveSession === originSession || liveSession.reopenedPendingOnly) {
					liveSession.applyConfirmSettlement(result);
				}
			}
			return result;
		});

		return settledPromise;
	}

	onSessionClosed(session: ProfileUiSessionController, shouldCancelCore: boolean): void {
		if (this.activeSession === session) {
			this.activeSession = null;
			this.activeModal = null;
		}
		if (shouldCancelCore) {
			this.core.cancelSession?.();
		}
	}

	/** 供 Plugin.onunload() 调用：关闭窗口、清空所有草稿与引用并阻断迟到回调。 */
	dispose(): void {
		if (this.disposed) {
			return;
		}
		this.disposed = true;
		const modal = this.activeModal;
		const session = this.activeSession;
		const hadActiveSession = session !== null && !session.isClosed;
		this.activeModal = null;
		this.activeSession = null;
		this.pendingRecord = null;

		if (modal !== null) {
			modal.forceClose();
		}
		if (session !== null && !session.isClosed) {
			session.markDisposed();
		} else if (!hadActiveSession) {
			this.core.cancelSession?.();
		}
	}
}
