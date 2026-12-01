// 插件入口接线测试：命令注册、窗口复用、卸载销毁。使用 obsidian 替身与虚构替身 Vault，不访问真实 Vault。
import { test } from 'node:test';
import assert from 'node:assert/strict';

import type { App, PluginManifest } from 'obsidian';
import PersonalProfileGeneratorPlugin, { PROFILE_COMMAND_ID, PROFILE_COMMAND_NAME } from '../../src/main';
import type { ProfileRuntime } from '../../src/integration/runtime';
import { Modal } from './plugin-support/obsidian';
import { FakeVault } from './plugin-support/fake-vault';

interface StubCommand {
	readonly id: string;
	readonly name: string;
	readonly callback?: () => unknown;
}

function startPlugin(vault: FakeVault): PersonalProfileGeneratorPlugin {
	Modal.instances.length = 0;
	const app = { vault } as unknown as App;
	const manifest = { id: 'personal-profile-generator' } as unknown as PluginManifest;
	return new PersonalProfileGeneratorPlugin(app, manifest);
}

function commandsOf(plugin: PersonalProfileGeneratorPlugin): readonly StubCommand[] {
	return (plugin as unknown as { commands: StubCommand[] }).commands;
}

function runtimeOf(plugin: PersonalProfileGeneratorPlugin): ProfileRuntime | null {
	return (plugin as unknown as { runtime: ProfileRuntime | null }).runtime;
}

test('onload 只注册一个命令，标识符与名称固定', async () => {
	const plugin = startPlugin(new FakeVault());
	await plugin.onload();
	const commands = commandsOf(plugin);
	assert.equal(commands.length, 1);
	assert.equal(commands[0]?.id, PROFILE_COMMAND_ID);
	assert.equal(commands[0]?.name, PROFILE_COMMAND_NAME);
	assert.equal(PROFILE_COMMAND_NAME, '生成个人 Profile');
	plugin.onunload();
});

test('重复执行命令只打开同一个窗口', async () => {
	const plugin = startPlugin(new FakeVault());
	await plugin.onload();
	const callback = commandsOf(plugin)[0]?.callback;
	assert.ok(callback);
	callback();
	callback();
	assert.equal(Modal.instances.length, 1);
	assert.equal(Modal.instances[0]?.isOpen, true);
	plugin.onunload();
});

test('onunload 关闭窗口、销毁运行时，卸载后命令不再创建窗口', async () => {
	const plugin = startPlugin(new FakeVault());
	await plugin.onload();
	const callback = commandsOf(plugin)[0]?.callback;
	assert.ok(callback);
	callback();
	const runtime = runtimeOf(plugin);
	assert.ok(runtime);
	const modal = Modal.instances[0];
	assert.equal(modal?.isOpen, true);

	plugin.onunload();

	assert.equal(modal?.isOpen, false);
	assert.equal(runtimeOf(plugin), null);
	callback();
	assert.equal(Modal.instances.length, 1, '卸载后不应再创建窗口');
	assert.throws(() => runtime.core.openSession(), /disposed/);
});

test('目标文件夹列表包含根目录 ""，排除隐藏段与配置目录子树', async () => {
	const plugin = startPlugin(new FakeVault());
	await plugin.onload();
	const runtime = runtimeOf(plugin);
	assert.ok(runtime);
	const folders = await runtime.ops.listFolders();
	const paths = folders.map((f) => f.folderPath);
	assert.deepEqual(paths.slice().sort(), ['', '资料', '其他目录'].sort());
	assert.equal(paths.includes('.hidden'), false);
	assert.equal(paths.includes('.obsidian'), false);
	assert.equal(paths.includes('.obsidian/plugins'), false);
	plugin.onunload();
});

test('未打开窗口时卸载是安全的，且可重复调用', async () => {
	const plugin = startPlugin(new FakeVault());
	await plugin.onload();
	plugin.onunload();
	assert.doesNotThrow(() => plugin.onunload());
	assert.equal(Modal.instances.length, 0);
});
