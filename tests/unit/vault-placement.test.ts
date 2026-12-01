// Vault 适配层测试：文件名规则、同级等价、路径形状、父目录同一性与单次新建的结果映射。
// 使用虚构替身，不导入 obsidian 运行时（宿主实现见 src/vault/obsidian-port.ts，仅在 Obsidian 内验证）。
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createOnce, inspectPlacement, isValidBasename, resolveTargetPath, siblingKey } from '../../src/vault';
import type { VaultFolder, VaultItem, VaultPort } from '../../src/vault/port';

class Folder implements VaultFolder {
	readonly children: Item[] = [];
	constructor(
		readonly name: string,
		readonly path: string,
	) {}
}
class File implements VaultItem {
	constructor(
		readonly name: string,
		readonly path: string,
	) {}
}
type Item = Folder | File;

class Vault implements VaultPort {
	readonly configDir = '.obsidian';
	readonly root = new Folder('', '/');
	calls: Array<{ path: string; data: string }> = [];
	failCreate: 'none' | 'reject' | 'throw' = 'none';

	getRoot(): VaultFolder {
		return this.root;
	}
	getItem(path: string): VaultItem | null {
		let node: Folder = this.root;
		let found: Item | undefined;
		const segments = path.split('/');
		for (const [index, segment] of segments.entries()) {
			found = node.children.find((c) => c.name === segment);
			if (found === undefined) return null;
			if (index < segments.length - 1) {
				if (!(found instanceof Folder)) return null;
				node = found;
			}
		}
		return found ?? null;
	}
	isFolder(item: VaultItem): item is VaultFolder {
		return item instanceof Folder;
	}
	normalizePath(path: string): string {
		return path
			.normalize('NFC')
			.replace(/[  ]/g, ' ')
			.replace(/\\/g, '/')
			.replace(/\/+/g, '/')
			.replace(/^\/|\/$/g, '');
	}
	create(path: string, data: string): Promise<unknown> {
		this.calls.push({ path, data });
		if (this.failCreate === 'throw') throw new Error('sync boom');
		if (this.failCreate === 'reject') return Promise.reject(new Error('EACCES'));
		return Promise.resolve(undefined);
	}
	folder(path: string): Folder {
		let node: Folder = this.root;
		let prefix = '';
		for (const segment of path.split('/')) {
			prefix = prefix === '' ? segment : `${prefix}/${segment}`;
			let next = node.children.find((c) => c.name === segment);
			if (next === undefined) {
				next = new Folder(segment, prefix);
				node.children.push(next);
			}
			if (!(next instanceof Folder)) throw new Error('not a folder');
			node = next;
		}
		return node;
	}
	file(path: string): void {
		const slash = path.lastIndexOf('/');
		const parent = slash < 0 ? this.root : this.folder(path.slice(0, slash));
		parent.children.push(new File(slash < 0 ? path : path.slice(slash + 1), path));
	}
}

test('文件名：48 个码点可用，49 个不可用；允许汉字、ASCII 字母数字、普通空格、下划线、连字符', () => {
	assert.equal(isValidBasename('甲'.repeat(48)), true);
	assert.equal(isValidBasename('甲'.repeat(49)), false);
	assert.equal(isValidBasename('个人 Profile_2-a'), true);
	assert.equal(isValidBasename(''), false);
	assert.equal(isValidBasename('a'.repeat(48)), true);
	assert.equal(isValidBasename('a'.repeat(49)), false);
});

test('文件名：拒绝首尾空格、NBSP、U+202F、反斜杠、斜杠、句点、全角空格与忽略大小写的保留名', () => {
	for (const bad of [' a', 'a ', ' a', 'a b', 'a\\b', 'a/b', 'a.b', 'a　b', 'CON', 'Nul', 'com1', 'LPT9', '甲\n乙']) {
		assert.equal(isValidBasename(bad), false, JSON.stringify(bad));
	}
	assert.equal(isValidBasename('COM10'), true, 'COM10 不是保留名');
	assert.equal(isValidBasename('CONSOLE'), true);
});

test('同级等价键：先 NFC 再折叠 ASCII 大小写，兼容汉字与 ASCII 变体相等', () => {
	assert.equal(siblingKey('个人 Profile.md'), siblingKey('个人 profile.MD'));
	assert.equal(siblingKey('豈.md'), siblingKey('豈.md'));
	assert.equal(siblingKey('é.md'), siblingKey('é.md'));
	assert.notEqual(siblingKey('个人 Profile.md'), siblingKey('个人 Profile.txt'));
});

test('路径形状：根为空串并生成无前导斜杠路径；子目录拼接一次分隔符；非法形状返回 null', () => {
	const vault = new Vault();
	assert.deepEqual(resolveTargetPath({ folderPath: '', basename: '个人 Profile' }, vault), {
		folderPath: '',
		filename: '个人 Profile.md',
		path: '个人 Profile.md',
	});
	assert.equal(resolveTargetPath({ folderPath: '资料', basename: '个人 Profile' }, vault)?.path, '资料/个人 Profile.md');
	for (const folder of ['/', '/资料', '资料/', '资料//a', '资料\\a', '资料/./a', '资料/../a', '.obsidian', '.hidden/a', '.OBSIDIAN']) {
		assert.equal(resolveTargetPath({ folderPath: folder, basename: '甲' }, vault), null, folder);
	}
});

test('路径形状：宿主规范化会改变完整候选路径时拒绝（例如 NBSP 目录名）', () => {
	const vault = new Vault();
	assert.equal(resolveTargetPath({ folderPath: '资 料', basename: '甲' }, vault), null);
});

test('父目录与占用：存在的文件夹且无同级等价项时返回对象，父目录被同路径替换即 unavailable', async () => {
	const vault = new Vault();
	const folder = vault.folder('资料');
	const tp = resolveTargetPath({ folderPath: '资料', basename: '甲' }, vault);
	assert.ok(tp);
	const placed = await inspectPlacement(vault, tp);
	assert.equal(placed.issue, null);
	assert.equal(placed.folder, folder);

	const interceptVault = new Vault();
	interceptVault.folder('资料');
	const originalGetItem = interceptVault.getItem.bind(interceptVault);
	let calls = 0;
	interceptVault.getItem = (path: string) => {
		calls += 1;
		if (calls === 2) {
			// 第二次父目录查询前，对象被替换
			interceptVault.root.children.splice(0, interceptVault.root.children.length);
			interceptVault.folder('资料');
		}
		return originalGetItem(path);
	};
	const tp2 = resolveTargetPath({ folderPath: '资料', basename: '甲' }, interceptVault);
	assert.ok(tp2);
	assert.equal((await inspectPlacement(interceptVault, tp2)).issue, 'unavailable');
});

test('同级冲突：同名文件、同名目录、ASCII 大小写与兼容汉字规范化均为 occupied；其他目录不冲突', async () => {
	const cases: Array<{ name: string; setup: (v: Vault) => void; basename: string }> = [
		{ name: '同名文件', setup: (v) => v.file('资料/个人 Profile.md'), basename: '个人 Profile' },
		{ name: 'ASCII 大小写', setup: (v) => v.file('资料/个人 profile.MD'), basename: '个人 Profile' },
		{
			name: '同名目录',
			setup: (v) => {
				v.folder('资料/个人 Profile.md');
			},
			basename: '个人 Profile',
		},
		{ name: '兼容汉字', setup: (v) => v.file('资料/豈.md'), basename: '豈' },
	];
	for (const item of cases) {
		const vault = new Vault();
		vault.folder('资料');
		item.setup(vault);
		const tp = resolveTargetPath({ folderPath: '资料', basename: item.basename }, vault);
		assert.ok(tp, item.name);
		assert.equal((await inspectPlacement(vault, tp)).issue, 'occupied', item.name);
	}

	const vault = new Vault();
	vault.folder('资料');
	vault.file('其他/个人 Profile.md');
	const tp = resolveTargetPath({ folderPath: '资料', basename: '个人 Profile' }, vault);
	assert.ok(tp);
	assert.equal((await inspectPlacement(vault, tp)).issue, null);
});

test('宿主查询异常转为 unavailable，而不是抛出', async () => {
	const vault = new Vault();
	vault.folder('资料');
	vault.getItem = () => {
		throw new Error('index not ready');
	};
	const tp = resolveTargetPath({ folderPath: '资料', basename: '甲' }, vault);
	assert.ok(tp);
	assert.equal((await inspectPlacement(vault, tp)).issue, 'unavailable');
});

test('单次新建：成功为 created 且只调用一次；拒绝或同步抛错均为 uncertain', async () => {
	const vault = new Vault();
	assert.deepEqual(await createOnce(vault, 'a.md', 'x'), { kind: 'created' });
	assert.equal(vault.calls.length, 1);

	vault.failCreate = 'reject';
	assert.deepEqual(await createOnce(vault, 'b.md', 'y'), { kind: 'uncertain' });
	assert.equal(vault.calls.length, 2);

	vault.failCreate = 'throw';
	assert.deepEqual(await createOnce(vault, 'c.md', 'z'), { kind: 'uncertain' });
	assert.equal(vault.calls.length, 3);
});
