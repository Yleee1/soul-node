// UI 会话状态机与实例级协调器单元测试（覆盖 PA-01、PA-02、PA-03、PA-04、PA-05、PA-07 的 UI 路径）。
// 全部使用虚构资料与可控替身，不访问真实 Vault、不持久化、不联网。
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
	DEFAULT_BASENAME,
	type Draft,
	type Issue,
	type SaveResult,
	type Snapshot,
	type Target,
} from '../../src/types';
import {
	ProfileUiCoordinator,
	computeDraftCounts,
	type ProfileUiSessionController,
} from '../../src/ui/controller';
import type { FolderOption, ProfileModalHandle, ProfileUiCoreOps, ProfileUiState } from '../../src/ui/ports';

class FakeModalHandle implements ProfileModalHandle {
	opened = false;
	closed = false;
	focusCalls = 0;
	private readonly session: ProfileUiSessionController;

	constructor(session: ProfileUiSessionController) {
		this.session = session;
	}

	open(): void {
		this.opened = true;
		this.closed = false;
	}

	close(): void {
		this.forceClose();
	}

	forceClose(): void {
		if (this.closed) {
			return;
		}
		this.closed = true;
		this.opened = false;
		this.session.handleModalClosed();
	}

	focus(): void {
		this.focusCalls += 1;
	}
}

function createDeferred<T>(): {
	promise: Promise<T>;
	resolve: (value: T) => void;
	reject: (reason?: unknown) => void;
} {
	let resolve!: (value: T) => void;
	let reject!: (reason?: unknown) => void;
	const promise = new Promise<T>((res, rej) => {
		resolve = res;
		reject = rej;
	});
	return { promise, resolve, reject };
}

function makeSnapshot(draft: Draft, target: Target, token: string, source = '---\nprofile_schema: 1\n---\n'): Snapshot {
	const counts = computeDraftCounts(draft);
	const path = target.folderPath === '' ? `${target.basename}.md` : `${target.folderPath}/${target.basename}.md`;
	return {
		token,
		path,
		source,
		revision: draft.revision,
		count: counts.count,
		healthCount: counts.healthCount,
		excludedCount: counts.excludedCount,
	};
}

function createHarness(overrides: Partial<ProfileUiCoreOps> = {}) {
	const folders: FolderOption[] = [{ folderPath: '' }, { folderPath: '资料' }];
	const calls = {
		beginSession: 0,
		cancelSession: 0,
		revisions: [] as number[],
		previews: [] as Array<{ draft: Draft; target: Target }>,
		confirms: [] as string[],
	};
	const modals: FakeModalHandle[] = [];

	const core: ProfileUiCoreOps = {
		listFolders: overrides.listFolders ?? (() => folders),
		preview:
			overrides.preview ??
			(async (draft, target) => {
				calls.previews.push({ draft, target });
				const counts = computeDraftCounts(draft);
				if (counts.count === 0) {
					return 'empty';
				}
				return makeSnapshot(draft, target, `tok-${calls.previews.length}`);
			}),
		confirm:
			overrides.confirm ??
			(async (token) => {
				calls.confirms.push(token);
				return { kind: 'created', path: '资料/个人 Profile.md' };
			}),
		beginSession: () => {
			calls.beginSession += 1;
			overrides.beginSession?.();
		},
		cancelSession: () => {
			calls.cancelSession += 1;
			overrides.cancelSession?.();
		},
		onDraftRevision: (rev) => {
			calls.revisions.push(rev);
			overrides.onDraftRevision?.(rev);
		},
		getPendingSave: overrides.getPendingSave,
	};

	const coordinator = new ProfileUiCoordinator(core);
	const openModal = (): ProfileUiSessionController => {
		const session = coordinator.open((s) => {
			const handle = new FakeModalHandle(s);
			modals.push(handle);
			return handle;
		});
		assert.ok(session, 'expected session to open');
		return session;
	};

	return { coordinator, calls, modals, openModal };
}

test('PA-01: 初始六维未选、默认文件名为个人 Profile，连续触发仅保留单一窗口', () => {
	const { coordinator, calls, modals, openModal } = createHarness();

	const session1 = openModal();
	const state1 = session1.getState();
	assert.equal(state1.step, 'select-dimensions');
	assert.equal(state1.draft.dimensions.size, 0);
	assert.equal(state1.draft.fields.size, 0);
	assert.equal(state1.target.folderPath, '');
	assert.equal(state1.target.basename, DEFAULT_BASENAME);
	assert.equal(calls.beginSession, 1);
	assert.equal(modals.length, 1);

	// 连续第二次触发命令：不创建第二个窗口，仅聚焦原窗口
	const session2 = openModal();
	assert.equal(session2, session1);
	assert.equal(modals.length, 1);
	assert.equal(modals[0]?.focusCalls, 1);
	assert.equal(calls.beginSession, 1);

	// 关闭后重新打开为全新空白会话
	session1.toggleDimension('work', true);
	session1.requestClose();
	assert.equal(coordinator.isOpen(), false);

	const session3 = openModal();
	assert.notEqual(session3, session1);
	assert.equal(session3.getState().draft.dimensions.size, 0);
	assert.equal(calls.beginSession, 2);
});

test('PA-02: 各字段写入初始未勾选、保留原话与首尾空白，向 preview 传入隔离副本', async () => {
	const capturedDrafts: Draft[] = [];
	const { openModal } = createHarness({
		preview: async (draft, target) => {
			capturedDrafts.push(draft);
			return makeSnapshot(draft, target, 'tok-1');
		},
	});

	const session = openModal();
	session.toggleDimension('work', true);
	session.toggleDimension('preferences', true);
	session.continueToEdit();

	session.toggleField('work.role', true);
	assert.equal(session.getState().draft.fields.get('work.role')?.include, false);

	session.setFieldValue('work.role', '  我曾经做展板。\n');
	session.setFieldInclude('work.role', true);

	session.toggleField('preferences.routines', true);
	session.setFieldValue('preferences.routines', '有空时我会在午饭后散步。');
	// 不勾写入：只排除，不删值
	assert.equal(session.getState().draft.fields.get('preferences.routines')?.value, '有空时我会在午饭后散步。');

	await session.goToPreview();
	assert.equal(capturedDrafts.length, 1);
	const sent = capturedDrafts[0]!;
	assert.equal(sent.fields.get('work.role')?.value, '  我曾经做展板。\n');
	assert.equal(sent.fields.get('work.role')?.include, true);
	assert.equal(sent.fields.get('preferences.routines')?.include, false);

	// 后续编辑不会污染已传出的不可变草稿副本
	session.backToEditFields();
	session.setFieldValue('work.role', '修改后的文本');
	assert.equal(sent.fields.get('work.role')?.value, '  我曾经做展板。\n');
});

test('PA-03: 全跳过阻止保存，返回保留仍选项，跳过/取消/卸载清空草稿并中止未开始 create 的复检', async () => {
	const confirmDeferred = createDeferred<SaveResult>();
	const { coordinator, calls, modals, openModal } = createHarness({
		confirm: async (token) => {
			calls.confirms.push(token);
			return confirmDeferred.promise;
		},
	});

	// 1. 全跳过空态
	const s1 = openModal();
	s1.continueToEdit();
	assert.equal(s1.getState().allSkipped, true);
	assert.equal(s1.getState().step, 'edit-fields');
	s1.requestClose();
	assert.equal(calls.cancelSession, 1);

	// 2. 返回保留仍选，跳过整维或取消字段清除对应数据
	const s2 = openModal();
	s2.toggleDimension('work', true);
	s2.toggleDimension('preferences', true);
	s2.continueToEdit();
	s2.toggleField('work.role', true);
	s2.setFieldValue('work.role', '我在纸舟工作室设计展板。');
	s2.setFieldInclude('work.role', true);
	s2.toggleField('preferences.routines', true);
	s2.setFieldValue('preferences.routines', '午饭后散步。');
	s2.setFieldInclude('preferences.routines', true);

	// 返回选择应保留数据
	s2.backToSelectDimensions();
	assert.equal(s2.getState().draft.fields.get('work.role')?.value, '我在纸舟工作室设计展板。');
	s2.continueToEdit();

	// 单独关闭写入只排除不清空
	s2.setFieldInclude('preferences.routines', false);
	assert.equal(s2.getState().draft.fields.get('preferences.routines')?.value, '午饭后散步。');

	// 跳过整维清除该维输入
	s2.skipDimension('preferences');
	assert.equal(s2.getState().draft.dimensions.has('preferences'), false);
	assert.equal(s2.getState().draft.fields.has('preferences.routines'), false);
	assert.equal(s2.getState().draft.fields.get('work.role')?.value, '我在纸舟工作室设计展板。');

	// 取消选择字段清除该字段
	s2.toggleField('work.role', false);
	assert.equal(s2.getState().draft.fields.has('work.role'), false);

	// 跳过剩余维度进入全跳过
	s2.skipDimension('work');
	assert.equal(s2.getState().allSkipped, true);

	// 重新选择并进入预检复检期间关闭（模拟尚未 create 时取消）
	s2.backToSelectDimensions();
	s2.toggleDimension('work', true);
	s2.continueToEdit();
	s2.toggleField('work.role', true);
	s2.setFieldValue('work.role', '纸舟展板');
	s2.setFieldInclude('work.role', true);
	await s2.goToPreview();

	const observedStates: ProfileUiState[] = [];
	s2.subscribe((st) => observedStates.push(st));

	const confirmPromise = s2.confirmSave();
	assert.equal(s2.getState().step, 'pending');
	const countBeforeClose = observedStates.length;

	// 复检期间关闭：通知 Core cancelSession，且销毁窗口不再收到迟到状态
	const cancelBefore = calls.cancelSession;
	modals[1]!.forceClose();
	assert.equal(calls.cancelSession, cancelBefore + 1);
	assert.equal(s2.getState().draft.fields.size, 0);

	// Core 复检识别取消后返回 stale，旧窗口不更新且锁释放
	confirmDeferred.resolve({ kind: 'blocked', issue: 'stale' });
	await confirmPromise;
	assert.equal(observedStates.length, countBeforeClose);
	assert.equal(coordinator.hasPendingSave(), false);

	// 3. 插件卸载 dispose() 关闭窗口并阻止迟到异步结果
	const previewDeferred = createDeferred<Snapshot | Issue>();
	const h2 = createHarness({
		preview: async () => previewDeferred.promise,
	});
	const s3 = h2.openModal();
	s3.toggleDimension('work', true);
	s3.continueToEdit();
	s3.toggleField('work.role', true);
	s3.setFieldValue('work.role', '临时数据');
	s3.setFieldInclude('work.role', true);
	const p3 = s3.goToPreview();
	const s3Updates: ProfileUiState[] = [];
	s3.subscribe((st) => s3Updates.push(st));

	h2.coordinator.dispose();
	assert.equal(h2.coordinator.isDisposed, true);
	assert.equal(s3.isClosed, true);
	assert.equal(s3.getState().draft.fields.size, 0);
	assert.equal(h2.calls.cancelSession, 1);

	previewDeferred.resolve(
		makeSnapshot(s3.getState().draft, s3.getState().target, 'late-tok'),
	);
	await p3;
	assert.equal(s3Updates.length, 0);
});

test('PA-04: 健康字段逐项同意，改值（含改回原值）、关闭写入、撤回或取消维度均撤销同意', () => {
	const { openModal } = createHarness();
	const session = openModal();

	session.toggleDimension('health', true);
	session.continueToEdit();
	session.toggleField('health.accommodations', true);

	// 空值或未勾写入时不能同意
	session.setHealthConsent('health.accommodations', true);
	assert.equal(session.getState().draft.fields.get('health.accommodations')?.healthConsentRevision, undefined);

	session.setFieldValue('health.accommodations', '我希望会场有安静的休息区。');
	// 未勾写入仍不能同意
	session.setHealthConsent('health.accommodations', true);
	assert.equal(session.getState().counts.healthCount, 0);
	assert.equal(session.getState().counts.excludedCount, 1);

	// 勾写入但未同意 -> 仍排除
	session.setFieldInclude('health.accommodations', true);
	assert.equal(session.getState().counts.healthCount, 0);
	assert.equal(session.getState().counts.excludedCount, 1);

	// 明确逐项同意 -> 纳入
	session.setHealthConsent('health.accommodations', true);
	const afterConsent = session.getState();
	assert.equal(afterConsent.counts.count, 1);
	assert.equal(afterConsent.counts.healthCount, 1);
	assert.equal(afterConsent.counts.excludedCount, 0);
	const consentedRev = afterConsent.draft.fields.get('health.accommodations')?.valueRevision;
	assert.equal(
		afterConsent.draft.fields.get('health.accommodations')?.healthConsentRevision,
		consentedRev,
	);

	// 修改值（即使改回原值）-> 递增 valueRevision 并撤销同意
	session.setFieldValue('health.accommodations', '我希望会场有安静的休息区。');
	const afterEdit = session.getState();
	assert.equal(afterEdit.draft.fields.get('health.accommodations')?.healthConsentRevision, undefined);
	assert.equal(afterEdit.counts.healthCount, 0);
	assert.equal(afterEdit.counts.excludedCount, 1);

	// 重新同意，再关闭写入 -> 撤销同意但保留文本
	session.setHealthConsent('health.accommodations', true);
	assert.equal(session.getState().counts.healthCount, 1);
	session.setFieldInclude('health.accommodations', false);
	assert.equal(session.getState().draft.fields.get('health.accommodations')?.value, '我希望会场有安静的休息区。');
	assert.equal(session.getState().draft.fields.get('health.accommodations')?.healthConsentRevision, undefined);
	assert.equal(session.getState().counts.healthCount, 0);

	// 重新勾选并同意，再撤回同意 -> 撤销
	session.setFieldInclude('health.accommodations', true);
	session.setHealthConsent('health.accommodations', true);
	assert.equal(session.getState().counts.healthCount, 1);
	session.setHealthConsent('health.accommodations', false);
	assert.equal(session.getState().counts.healthCount, 0);

	// 取消健康维度再重选 -> 原值与同意全部清空
	session.setHealthConsent('health.accommodations', true);
	session.backToSelectDimensions();
	session.toggleDimension('health', false);
	session.toggleDimension('health', true);
	session.continueToEdit();
	assert.equal(session.getState().draft.fields.has('health.accommodations'), false);
	assert.equal(session.getState().counts.healthCount, 0);
});

test('PA-05: 计数口径、原始文件名透传、变更使预览过期、倒序异步预览丢弃旧结果', async () => {
	const pendingPreviews: Array<{
		draft: Draft;
		target: Target;
		deferred: ReturnType<typeof createDeferred<Snapshot | Issue>>;
	}> = [];

	const { calls, openModal } = createHarness({
		preview: async (draft, target) => {
			const deferred = createDeferred<Snapshot | Issue>();
			pendingPreviews.push({ draft, target, deferred });
			return deferred.promise;
		},
	});

	const session = openModal();
	session.toggleDimension('work', true);
	session.toggleDimension('preferences', true);
	session.toggleDimension('health', true);
	session.continueToEdit();

	// 1 个普通纳入 + 1 个非空未勾写入 + 1 个健康未同意 + 1 个纯空格
	session.toggleField('work.role', true);
	session.setFieldValue('work.role', '纸舟展板设计');
	session.setFieldInclude('work.role', true);

	session.toggleField('preferences.routines', true);
	session.setFieldValue('preferences.routines', '午饭后散步');

	session.toggleField('health.accommodations', true);
	session.setFieldValue('health.accommodations', '安静休息区');
	session.setFieldInclude('health.accommodations', true);

	session.toggleField('work.field', true);
	session.setFieldValue('work.field', '   \t\n  ');
	session.setFieldInclude('work.field', true);

	assert.deepEqual(session.getState().counts, {
		count: 1,
		healthCount: 0,
		excludedCount: 2,
	});

	// 关掉唯一写入项 -> 纳入 0，遗漏 3
	session.setFieldInclude('work.role', false);
	assert.deepEqual(session.getState().counts, {
		count: 0,
		healthCount: 0,
		excludedCount: 3,
	});

	// 恢复写入并进入预览
	session.setFieldInclude('work.role', true);
	const p1 = session.goToPreview();
	// 等待 listFolders 完成后第一个 preview 发出
	await new Promise((r) => setTimeout(r, 0));
	assert.equal(pendingPreviews.length, 1);

	// 更改目标为「资料/  特殊\u00a0名\\测试  」：不修剪、不规范化
	session.setTargetFolder('资料');
	session.setTargetBasename('  特殊\u00a0名\\测试  ');
	assert.equal(session.getState().previewStatus, 'stale');

	// 发起第二次预览（最新请求）
	const p2 = session.requestPreview();
	assert.equal(pendingPreviews.length, 2);
	assert.equal(pendingPreviews[1]!.target.folderPath, '资料');
	assert.equal(pendingPreviews[1]!.target.basename, '  特殊\u00a0名\\测试  ');

	// 倒序返回：先结算第 2 次（最新），再结算第 1 次（过期）
	const snap2 = makeSnapshot(pendingPreviews[1]!.draft, pendingPreviews[1]!.target, 'tok-new', 'NEW SOURCE');
	pendingPreviews[1]!.deferred.resolve(snap2);
	await p2;
	assert.equal(session.getState().previewStatus, 'ready');
	assert.equal(session.getState().snapshot?.token, 'tok-new');

	const snap1 = makeSnapshot(pendingPreviews[0]!.draft, pendingPreviews[0]!.target, 'tok-old', 'OLD SOURCE');
	pendingPreviews[0]!.deferred.resolve(snap1);
	await p1;
	// 旧响应不得覆盖新预览
	assert.equal(session.getState().snapshot?.token, 'tok-new');
	assert.equal(session.getState().snapshot?.source, 'NEW SOURCE');

	// 改目标回根目录 "" -> 立即过期，且无法确认提交
	session.setTargetFolder('');
	assert.equal(session.getState().previewStatus, 'stale');
	assert.equal(session.getState().snapshot, null);
	const staleRes = await session.confirmSave();
	assert.deepEqual(staleRes, { kind: 'blocked', issue: 'stale' });
	assert.equal(calls.confirms.length, 0);
});

test('PA-07: 双击防重、pending 跨窗口锁、迟到结算不更新旧窗、occupied/uncertain/created 状态流转', async () => {
	const confirmQueue: Array<ReturnType<typeof createDeferred<SaveResult>>> = [];
	const confirmTokens: string[] = [];
	let nextPreviewResult: Snapshot | Issue | null = null;

	const { coordinator, modals, openModal } = createHarness({
		preview: async (draft, target) => {
			if (nextPreviewResult !== null) {
				const r = nextPreviewResult;
				nextPreviewResult = null;
				return r;
			}
			return makeSnapshot(draft, target, `tok-${draft.revision}`);
		},
		confirm: async (token) => {
			confirmTokens.push(token);
			const d = createDeferred<SaveResult>();
			confirmQueue.push(d);
			return d.promise;
		},
	});

	// 1. 预检冲突 occupied -> 换名再预览
	const s1 = openModal();
	s1.toggleDimension('work', true);
	s1.continueToEdit();
	s1.toggleField('work.role', true);
	s1.setFieldValue('work.role', '展板设计师');
	s1.setFieldInclude('work.role', true);

	nextPreviewResult = 'occupied';
	await s1.goToPreview();
	assert.equal(s1.getState().previewStatus, 'issue');
	assert.equal(s1.getState().previewIssue, 'occupied');

	// 换名并重新预览
	s1.setTargetFolder('资料');
	s1.setTargetBasename('我的介绍');
	assert.equal(s1.getState().previewStatus, 'stale');
	await s1.requestPreview();
	assert.equal(s1.getState().previewStatus, 'ready');
	assert.equal(s1.getState().snapshot?.path, '资料/我的介绍.md');

	// 2. 双击确认：至多调用一次 confirm，第二次直接 busy
	const c1 = s1.confirmSave();
	const c2 = await s1.confirmSave();
	assert.equal(confirmTokens.length, 1);
	assert.deepEqual(c2, { kind: 'blocked', issue: 'busy' });
	assert.equal(s1.getState().step, 'pending');
	assert.equal(s1.getState().pendingSave?.path, '资料/我的介绍.md');

	// 3. 挂起期间关闭原窗口并从命令重开：仅显示 pending，无草稿
	const s1AfterCloseEvents: ProfileUiState[] = [];
	s1.subscribe((st) => s1AfterCloseEvents.push(st));
	modals[0]!.forceClose();
	assert.equal(s1.isClosed, true);
	assert.equal(s1.getState().draft.fields.size, 0);
	assert.equal(coordinator.hasPendingSave(), true);

	const sPendingReopen = openModal();
	assert.equal(sPendingReopen.reopenedPendingOnly, true);
	assert.equal(sPendingReopen.getState().step, 'pending');
	assert.equal(sPendingReopen.getState().pendingSave?.path, '资料/我的介绍.md');
	assert.deepEqual(await sPendingReopen.confirmSave(), { kind: 'blocked', issue: 'busy' });
	assert.equal(confirmTokens.length, 1);

	// 结算为 created：旧已销毁窗口零更新，重开等待窗显示成功，实例锁释放
	confirmQueue[0]!.resolve({ kind: 'created', path: '资料/我的介绍.md' });
	await c1;
	assert.equal(s1AfterCloseEvents.length, 0);
	assert.equal(coordinator.hasPendingSave(), false);
	assert.equal(sPendingReopen.getState().step, 'created');
	assert.equal(sPendingReopen.getState().created?.path, '资料/我的介绍.md');
	sPendingReopen.requestClose();

	// 4. 新会话遇到 create 抛错 -> 归为 uncertain，保留内存草稿，不自动重试
	const s2 = openModal();
	s2.toggleDimension('work', true);
	s2.continueToEdit();
	s2.toggleField('work.role', true);
	s2.setFieldValue('work.role', '保留的输入');
	s2.setFieldInclude('work.role', true);
	await s2.goToPreview();
	const cUncertain = s2.confirmSave();
	confirmQueue[1]!.reject(new Error('EACCES'));
	const uncertainResult = await cUncertain;
	assert.deepEqual(uncertainResult, { kind: 'uncertain', path: '个人 Profile.md' });
	assert.equal(s2.getState().step, 'preview');
	assert.equal(s2.getState().uncertain?.path, '个人 Profile.md');
	assert.equal(s2.getState().snapshot, null);
	// 仍在打开的窗口保留内存草稿
	assert.equal(s2.getState().draft.fields.get('work.role')?.value, '保留的输入');
	// 不允许直接重复确认旧 token
	assert.deepEqual(await s2.confirmSave(), { kind: 'blocked', issue: 'stale' });
	assert.equal(confirmTokens.length, 2);

	// 5. 换名重新预览并成功 -> 立即清空草稿
	s2.setTargetBasename('我的介绍-2');
	await s2.requestPreview();
	const cCreated = s2.confirmSave();
	confirmQueue[2]!.resolve({ kind: 'created', path: '我的介绍-2.md' });
	await cCreated;
	assert.equal(s2.getState().step, 'created');
	assert.equal(s2.getState().created?.path, '我的介绍-2.md');
	assert.equal(s2.getState().draft.fields.size, 0);
	assert.equal(s2.getState().draft.dimensions.size, 0);
});

// ---- T-019 F2：返回修改的时机竞态（目录加载中、预览进行中）----

function fillAndAdvanceToEdit(s: ProfileUiSessionController): void {
	s.toggleDimension('work', true);
	s.toggleField('work.role', true);
	s.setFieldValue('work.role', '我曾经做展板');
	s.setFieldInclude('work.role', true);
	s.continueToEdit();
}

async function settle(predicate: () => boolean): Promise<void> {
	for (let i = 0; i < 50 && !predicate(); i += 1) {
		await Promise.resolve();
	}
}

test('F2: 目录加载期间返回修改，迟到的目录结果不得发起预览，预览区不残留 loading', async () => {
	const folderGate = createDeferred<FolderOption[]>();
	const { calls, openModal } = createHarness({ listFolders: () => folderGate.promise });
	const s = openModal();
	fillAndAdvanceToEdit(s);

	const pending = s.goToPreview();
	assert.equal(s.getState().step, 'preview');
	s.backToEditFields();
	folderGate.resolve([{ folderPath: '' }, { folderPath: '资料' }]);
	await pending;

	assert.equal(calls.previews.length, 0, '返回后的迟到目录结果不得发起 preview');
	const state = s.getState();
	assert.equal(state.step, 'edit-fields');
	assert.equal(state.previewStatus, 'idle', '预览状态不得停留在 loading');
	assert.equal(state.snapshot, null);
});

test('F2: 预览进行中返回修改，迟到快照不得更新窗口，并撤销已发出的确认权', async () => {
	const previewGate = createDeferred<Snapshot | Issue>();
	let previewCalls = 0;
	let captured: { draft: Draft; target: Target } | null = null;
	const { calls, openModal } = createHarness({
		preview: (draft, target) => {
			previewCalls += 1;
			captured = { draft, target };
			return previewGate.promise;
		},
	});
	const s = openModal();
	fillAndAdvanceToEdit(s);

	const pending = s.goToPreview();
	await settle(() => previewCalls === 1);
	assert.equal(previewCalls, 1, '预览应已发出');
	assert.equal(s.getState().previewStatus, 'loading');

	const revisionBefore = calls.revisions.length;
	s.backToEditFields();
	assert.equal(s.getState().previewStatus, 'idle', '返回后预览状态应立即复位');
	assert.equal(calls.revisions.length, revisionBefore + 1, '返回应通知 Core 撤销已发出的确认权');

	const late = captured as unknown as { draft: Draft; target: Target };
	previewGate.resolve(makeSnapshot(late.draft, late.target, 'tok-late'));
	await pending;

	const state = s.getState();
	assert.equal(state.step, 'edit-fields');
	assert.equal(state.snapshot, null, '迟到快照不得显示或挂接');
	assert.equal(state.previewStatus, 'idle');
	assert.deepEqual(await s.confirmSave(), { kind: 'blocked', issue: 'stale' });
	assert.equal(calls.confirms.length, 0, '迟到快照的 token 不得被确认');
});

test('F2: 返回后再次前进须重新预览，旧请求不覆盖新结果', async () => {
	let previewCalls = 0;
	const { openModal } = createHarness({
		preview: async (draft, target) => {
			previewCalls += 1;
			return makeSnapshot(draft, target, `tok-${previewCalls}`);
		},
	});
	const s = openModal();
	fillAndAdvanceToEdit(s);

	await s.goToPreview();
	assert.equal(previewCalls, 1);
	s.backToEditFields();
	assert.equal(s.getState().snapshot, null);

	await s.goToPreview();
	assert.equal(previewCalls, 2);
	assert.equal(s.getState().previewStatus, 'ready');
	assert.equal(s.getState().snapshot?.token, 'tok-2');
});
