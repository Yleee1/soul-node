// 插件端到端接线测试（替身 Vault）：命令 → 原生窗口控制器 → Core 会话 → 模板渲染 → 唯一一次 create。
// 全部使用虚构资料与内存替身，不访问真实 Vault、不联网、不写入任何真实路径。
// 注意：这是替身级验证，不等同于桌面宿主通过；桌面验收另行执行。
import { test } from 'node:test';
import assert from 'node:assert/strict';

import type { App, PluginManifest } from 'obsidian';
import PersonalProfileGeneratorPlugin from '../../src/main';
import type { ProfileRuntime } from '../../src/integration/runtime';
import type { ProfileUiSessionController } from '../../src/ui/controller';
import type { ProfileUiCoreOps } from '../../src/ui/ports';
import type { Snapshot } from '../../src/types';
import { Modal } from './plugin-support/obsidian';
import { FakeVault } from './plugin-support/fake-vault';

const PROFILE_PATH = '资料/个人 Profile.md';
const WORK_VALUE = '我曾经做展板';

interface StubCommand {
	readonly callback?: () => unknown;
}

interface StubModal {
	readonly session: ProfileUiSessionController;
	readonly isOpen: boolean;
	close(): void;
}

function startPlugin(vault: FakeVault): PersonalProfileGeneratorPlugin {
	Modal.instances.length = 0;
	const app = { vault } as unknown as App;
	const manifest = { id: 'personal-profile-generator' } as unknown as PluginManifest;
	return new PersonalProfileGeneratorPlugin(app, manifest);
}

function callCommand(plugin: PersonalProfileGeneratorPlugin): void {
	const commands = (plugin as unknown as { commands: StubCommand[] }).commands;
	const callback = commands[0]?.callback;
	assert.ok(callback, '命令回调缺失');
	callback();
}

function latestModal(): StubModal {
	const modal = Modal.instances.at(-1);
	assert.ok(modal, '窗口未创建');
	return modal as unknown as StubModal;
}

function runtimeOf(plugin: PersonalProfileGeneratorPlugin): ProfileRuntime {
	const runtime = (plugin as unknown as { runtime: ProfileRuntime | null }).runtime;
	assert.ok(runtime);
	return runtime;
}

function opsOf(plugin: PersonalProfileGeneratorPlugin): ProfileUiCoreOps {
	return runtimeOf(plugin).ops;
}

async function flush(): Promise<void> {
	await new Promise<void>((resolve) => setImmediate(resolve));
}

function fillWorkRole(s: ProfileUiSessionController): void {
	s.toggleDimension('work', true);
	s.toggleField('work.role', true);
	s.setFieldValue('work.role', WORK_VALUE);
	s.setFieldInclude('work.role', true);
}

async function previewWorkRole(s: ProfileUiSessionController): Promise<Snapshot> {
	fillWorkRole(s);
	s.continueToEdit();
	s.setTargetFolder('资料');
	await s.goToPreview();
	const snapshot = s.getState().snapshot;
	assert.ok(snapshot, '预览未就绪');
	return snapshot;
}

test('正向：同一草稿与 revision 进入 Core，快照只含所选项，确认只凭 token 新建一次', async () => {
	const vault = new FakeVault();
	const plugin = startPlugin(vault);
	await plugin.onload();
	callCommand(plugin);
	const s = latestModal().session;

	const snapshot = await previewWorkRole(s);
	const state = s.getState();
	assert.equal(state.previewStatus, 'ready');
	assert.equal(snapshot.revision, state.draft.revision, '快照 revision 必须与 UI 草稿一致');
	assert.equal(snapshot.path, PROFILE_PATH);
	assert.equal(snapshot.count, 1);
	assert.equal(snapshot.healthCount, 0);
	assert.equal(snapshot.excludedCount, 0);
	assert.match(snapshot.source, /^---\nprofile_schema: 1\n---\n# 个人 Profile\n\n以下自述是用户提供的个人资料。\n/);
	assert.ok(snapshot.source.includes(`### 职业与职责（work.role）\n\`\`\`text\n${WORK_VALUE}\n\`\`\``));
	assert.equal(snapshot.source.includes('health.'), false);
	assert.equal(vault.createCalls.length, 0, '预览阶段不得写入');

	const result = await s.confirmSave();
	assert.deepEqual(result, { kind: 'created', path: PROFILE_PATH });
	assert.equal(vault.createCalls.length, 1);
	assert.equal(vault.createCalls[0]?.path, PROFILE_PATH);
	assert.equal(vault.createCalls[0]?.data, snapshot.source, '写入内容必须与屏幕快照逐字一致');
	assert.ok(vault.listFilePaths().includes(PROFILE_PATH));

	const after = s.getState();
	assert.equal(after.step, 'created');
	assert.equal(after.created?.path, PROFILE_PATH);
	assert.equal(after.draft.dimensions.size, 0, '成功后草稿须清空');
	assert.equal(after.draft.fields.size, 0);
});

test('旧快照与旧 token 均被拒绝，且零创建', async () => {
	const vault = new FakeVault();
	const plugin = startPlugin(vault);
	await plugin.onload();
	callCommand(plugin);
	const s = latestModal().session;

	const oldSnapshot = await previewWorkRole(s);
	s.setFieldValue('work.role', '修改后的内容');
	assert.equal(s.getState().previewStatus, 'stale');

	const viaUi = await s.confirmSave();
	assert.deepEqual(viaUi, { kind: 'blocked', issue: 'stale' });

	const viaOps = await opsOf(plugin).confirm(oldSnapshot.token);
	assert.deepEqual(viaOps, { kind: 'blocked', issue: 'stale' }, '旧 token 在草稿变化后必须失效');
	assert.equal(vault.createCalls.length, 0);
});

test('pending：双击只创建一次；关窗重开只显示等待态；结算后不额外写入', async () => {
	const vault = new FakeVault();
	vault.holdCreates = true;
	const plugin = startPlugin(vault);
	await plugin.onload();
	callCommand(plugin);
	const s = latestModal().session;
	await previewWorkRole(s);

	const first = s.confirmSave();
	await flush();
	assert.equal(vault.createCalls.length, 1, 'create 应已发出且尚未结算');
	assert.equal(runtimeOf(plugin).core.saveState().kind, 'creating');

	const second = await s.confirmSave();
	assert.deepEqual(second, { kind: 'blocked', issue: 'busy' });
	assert.equal(vault.createCalls.length, 1, '双击不得重复 create');

	latestModal().close();
	callCommand(plugin);
	const reopened = latestModal().session.getState();
	assert.equal(reopened.reopenedPendingOnly, true);
	assert.equal(reopened.step, 'pending');
	assert.equal(reopened.pendingSave?.path, PROFILE_PATH);
	assert.equal(vault.createCalls.length, 1, '重开不得重新 create');

	vault.resolvePendingCreates();
	const firstResult = await first;
	assert.deepEqual(firstResult, { kind: 'created', path: PROFILE_PATH });
	assert.equal(latestModal().session.getState().created?.path, PROFILE_PATH);
	assert.equal(vault.createCalls.length, 1);
	assert.equal(vault.listFilePaths().filter((p) => p === PROFILE_PATH).length, 1);
	assert.equal(runtimeOf(plugin).core.saveState().kind, 'idle');
});

test('create 抛错：结果为 uncertain，不写文件，不自动重试', async () => {
	const vault = new FakeVault();
	const plugin = startPlugin(vault);
	await plugin.onload();
	callCommand(plugin);
	const s = latestModal().session;
	await previewWorkRole(s);

	vault.nextCreateFails = true;
	const result = await s.confirmSave();
	assert.deepEqual(result, { kind: 'uncertain', path: PROFILE_PATH });
	assert.equal(vault.createCalls.length, 1);
	assert.equal(vault.listFilePaths().includes(PROFILE_PATH), false, '替身未写入文件');
	assert.equal(s.getState().uncertain?.path, PROFILE_PATH);

	const again = await s.confirmSave();
	assert.deepEqual(again, { kind: 'blocked', issue: 'stale' });
	assert.equal(vault.createCalls.length, 1, 'uncertain 后不得自动重试');
});

test('同名文件已存在：预览返回 occupied，不调用 create', async () => {
	const vault = new FakeVault();
	vault.seedFile(PROFILE_PATH);
	const plugin = startPlugin(vault);
	await plugin.onload();
	callCommand(plugin);
	const s = latestModal().session;

	fillWorkRole(s);
	s.continueToEdit();
	s.setTargetFolder('资料');
	await s.goToPreview();
	const state = s.getState();
	assert.equal(state.previewStatus, 'issue');
	assert.equal(state.previewIssue, 'occupied');
	assert.equal(state.snapshot, null);
	assert.equal(vault.createCalls.length, 0);
});

test('健康字段：未同意不输出；同意后只纳入该项；改值后同意失效', async () => {
	const vault = new FakeVault();
	const plugin = startPlugin(vault);
	await plugin.onload();
	callCommand(plugin);
	const s = latestModal().session;

	// 另加一个合格的工作字段，否则仅有未同意的健康项时 Core 会正确返回 empty。
	fillWorkRole(s);
	s.toggleDimension('health', true);
	s.toggleField('health.description', true);
	s.setFieldValue('health.description', '虚构的身体状况描述');
	s.setFieldInclude('health.description', true);
	s.continueToEdit();
	s.setTargetFolder('资料');
	await s.goToPreview();
	let snapshot = s.getState().snapshot;
	assert.ok(snapshot);
	assert.equal(snapshot.healthCount, 0);
	assert.equal(snapshot.excludedCount, 1);
	assert.equal(snapshot.source.includes('虚构的身体状况描述'), false, '未同意的健康值不得进入文件');

	s.setHealthConsent('health.description', true);
	await s.requestPreview();
	snapshot = s.getState().snapshot;
	assert.ok(snapshot);
	assert.equal(snapshot.healthCount, 1);
	assert.equal(snapshot.excludedCount, 0);
	assert.ok(snapshot.source.includes('health.description'));

	s.setFieldValue('health.description', '改过的健康描述');
	await s.requestPreview();
	snapshot = s.getState().snapshot;
	assert.ok(snapshot);
	assert.equal(snapshot.healthCount, 0, '改值后同意必须失效');
	assert.equal(snapshot.source.includes('health.description'), false);
});

test('关闭窗口清空草稿并取消 Core 会话，重开为空白新会话', async () => {
	const vault = new FakeVault();
	const plugin = startPlugin(vault);
	await plugin.onload();
	callCommand(plugin);
	const s = latestModal().session;
	await previewWorkRole(s);

	latestModal().close();
	assert.equal(runtimeOf(plugin).core.saveState().kind, 'idle');
	assert.equal(vault.createCalls.length, 0);

	callCommand(plugin);
	const fresh = latestModal().session.getState();
	assert.equal(fresh.step, 'select-dimensions');
	assert.equal(fresh.draft.dimensions.size, 0);
	assert.equal(fresh.draft.fields.size, 0);
	assert.equal(fresh.reopenedPendingOnly, false);
});

test('卸载后：窗口关闭，旧 token 无效，零创建', async () => {
	const vault = new FakeVault();
	const plugin = startPlugin(vault);
	await plugin.onload();
	callCommand(plugin);
	const s = latestModal().session;
	const snapshot = await previewWorkRole(s);
	const ops = opsOf(plugin);

	plugin.onunload();

	assert.equal(latestModal().isOpen, false);
	const result = await ops.confirm(snapshot.token);
	assert.deepEqual(result, { kind: 'blocked', issue: 'stale' });
	assert.equal(vault.createCalls.length, 0);
});

// ---- T-019 F1：异步预览在途时的代次与序号校验（经真实插件、Core 与替身 Vault）----

test('F1: 预览在途时草稿变化，迟到快照不得重新挂接确认权，Vault.create 为零', async () => {
	const vault = new FakeVault();
	const plugin = startPlugin(vault);
	await plugin.onload();
	callCommand(plugin);
	const s = latestModal().session;
	fillWorkRole(s);
	s.continueToEdit();
	s.setTargetFolder('资料');
	const ops = opsOf(plugin);
	const { draft, target } = s.getState();

	const inFlight = ops.preview(draft, target);
	ops.onDraftRevision?.(draft.revision + 1);
	const late = await inFlight;

	assert.equal(late, 'stale', '迟到快照不得作为可确认的快照返回');
	const result = await ops.confirm('any-token-from-late-preview');
	assert.deepEqual(result, { kind: 'blocked', issue: 'stale' });
	assert.equal(vault.createCalls.length, 0);
});

test('F1: 迟到快照被丢弃后，新预览仍可正常提交一次', async () => {
	const vault = new FakeVault();
	const plugin = startPlugin(vault);
	await plugin.onload();
	callCommand(plugin);
	const s = latestModal().session;
	fillWorkRole(s);
	s.continueToEdit();
	s.setTargetFolder('资料');
	const ops = opsOf(plugin);
	const { draft, target } = s.getState();

	const inFlight = ops.preview(draft, target);
	ops.onDraftRevision?.(draft.revision + 1);
	assert.equal(await inFlight, 'stale');

	const fresh = await ops.preview(draft, target);
	assert.equal(typeof fresh, 'object');
	if (typeof fresh !== 'object') return;
	assert.equal(fresh.path, PROFILE_PATH);
	const result = await ops.confirm(fresh.token);
	assert.deepEqual(result, { kind: 'created', path: PROFILE_PATH });
	assert.equal(vault.createCalls.length, 1);
	assert.equal(vault.createCalls[0]?.data, fresh.source);
});

test('F1: 较新预览先完成后，较旧预览迟到不得覆盖确认权', async () => {
	const vault = new FakeVault();
	const plugin = startPlugin(vault);
	await plugin.onload();
	callCommand(plugin);
	const s = latestModal().session;
	fillWorkRole(s);
	s.continueToEdit();
	s.setTargetFolder('资料');
	const ops = opsOf(plugin);
	const { draft, target } = s.getState();

	const older = ops.preview(draft, target);
	const newer = ops.preview(draft, target);
	const newerResult = await newer;
	const olderResult = await older;

	assert.equal(typeof newerResult, 'object');
	assert.equal(olderResult, 'stale');
	if (typeof newerResult !== 'object') return;
	assert.deepEqual(await ops.confirm(newerResult.token), { kind: 'created', path: PROFILE_PATH });
	assert.equal(vault.createCalls.length, 1);
});
