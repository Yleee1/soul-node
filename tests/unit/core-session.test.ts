// Core 会话、预览、确认与竞态测试。使用虚构夹具与内存替身 Vault，不接触真实宿主或个人资料。
// 覆盖 PA-02 至 PA-07 的 Core 可控部分；中文输入法、真实宿主行为与外部客户端不在此范围内。
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createProfileCore, project, countDraft, type ProfileSession } from '../../src/core';
import type { Draft, Issue, SaveResult, Snapshot, Target } from '../../src/types';
import type { MaybePromise, VaultFolder, VaultItem, VaultPort } from '../../src/vault/port';

class FakeFile implements VaultItem {
	readonly name: string;
	readonly path: string;
	content: string;
	constructor(name: string, path: string, content: string) {
		this.name = name;
		this.path = path;
		this.content = content;
	}
}

class FakeFolder implements VaultFolder {
	readonly name: string;
	readonly path: string;
	readonly children: Array<FakeFile | FakeFolder> = [];
	constructor(name: string, path: string) {
		this.name = name;
		this.path = path;
	}
}

type FakeNode = FakeFile | FakeFolder;

interface Intercept {
	readonly match: (path: string) => boolean;
	readonly run: () => MaybePromise<void>;
}

/** 替身 Vault：文件夹以对象身份区分；可在下一次 getItem 前插入动作以制造交错。 */
class FakeVault implements VaultPort {
	readonly configDir = '.obsidian';
	readonly root = new FakeFolder('', '/');
	readonly createCalls: Array<{ path: string; data: string }> = [];
	createImpl: (path: string, data: string) => MaybePromise<unknown> = (path, data) => {
		if (this.lookup(path) !== undefined) throw new Error('File already exists.');
		this.addFile(path, data);
		return undefined;
	};
	private intercepts: Intercept[] = [];

	getRoot(): VaultFolder {
		return this.root;
	}

	async getItem(path: string): Promise<VaultItem | null> {
		const index = this.intercepts.findIndex((i) => i.match(path));
		if (index >= 0) {
			const [hit] = this.intercepts.splice(index, 1);
			if (hit) await hit.run();
		}
		return this.lookup(path) ?? null;
	}

	isFolder(item: VaultItem): item is VaultFolder {
		return item instanceof FakeFolder;
	}

	normalizePath(path: string): string {
		return path
			.normalize('NFC')
			.replace(/[  ]/g, ' ')
			.replace(/\\/g, '/')
			.replace(/\/+/g, '/')
			.replace(/^\/|\/$/g, '');
	}

	create(path: string, data: string): MaybePromise<unknown> {
		this.createCalls.push({ path, data });
		return this.createImpl(path, data);
	}

	/** 下一次对匹配路径的 getItem 之前执行 run（一次性）。 */
	interceptNextGetItem(match: (path: string) => boolean, run: () => MaybePromise<void>): void {
		this.intercepts.push({ match, run });
	}

	lookup(path: string): FakeNode | undefined {
		let node: FakeFolder = this.root;
		let found: FakeNode | undefined;
		const segments = path.split('/');
		for (const [index, segment] of segments.entries()) {
			found = node.children.find((c) => c.name === segment);
			if (found === undefined) return undefined;
			if (index < segments.length - 1) {
				if (!(found instanceof FakeFolder)) return undefined;
				node = found;
			}
		}
		return found;
	}

	addFolder(path: string): FakeFolder {
		let node: FakeFolder = this.root;
		let prefix = '';
		for (const segment of path.split('/')) {
			prefix = prefix === '' ? segment : `${prefix}/${segment}`;
			let next = node.children.find((c) => c.name === segment);
			if (next === undefined) {
				next = new FakeFolder(segment, prefix);
				node.children.push(next);
			}
			if (!(next instanceof FakeFolder)) throw new Error(`not a folder: ${prefix}`);
			node = next;
		}
		return node;
	}

	addFile(path: string, content: string): FakeFile {
		const slash = path.lastIndexOf('/');
		const parent = slash < 0 ? this.root : this.addFolder(path.slice(0, slash));
		const name = slash < 0 ? path : path.slice(slash + 1);
		const file = new FakeFile(name, path, content);
		parent.children.push(file);
		return file;
	}

	removeItem(path: string): void {
		const slash = path.lastIndexOf('/');
		const parent = slash < 0 ? this.root : this.lookup(path.slice(0, slash));
		const name = slash < 0 ? path : path.slice(slash + 1);
		if (!(parent instanceof FakeFolder)) throw new Error(`missing parent: ${path}`);
		const index = parent.children.findIndex((c) => c.name === name);
		if (index >= 0) parent.children.splice(index, 1);
	}
}

const render = (entries: readonly { key: string; value: string }[]): string =>
	entries.map((e) => `[${e.key}]${e.value}`).join('\n') + '\n';

function newCore(vault: FakeVault) {
	return createProfileCore({ vault, render });
}

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

function fileContent(vault: FakeVault, path: string): string | undefined {
	const node = vault.lookup(path);
	return node instanceof FakeFile ? node.content : undefined;
}

function fillWork(session: ProfileSession, value = '我在纸舟工作室设计展板。'): void {
	assert.equal(session.selectDimension('work', true), true);
	assert.equal(session.selectField('work.role', true), true);
	assert.equal(session.setValue('work.role', value), true);
	assert.equal(session.setInclude('work.role', true), true);
}

function expectSnapshot(result: Snapshot | Issue): Snapshot {
	assert.equal(typeof result, 'object', `expected snapshot, got ${String(result)}`);
	return result as Snapshot;
}

function target(folderPath: string, basename = '个人 Profile'): Target {
	return { folderPath, basename };
}

test('PA-02：投影仅含选中、勾选写入且非空的字段，并按目录顺序输出', () => {
	const vault = new FakeVault();
	const session = newCore(vault).openSession();
	session.selectDimension('preferences', true);
	session.selectDimension('work', true);
	session.selectField('preferences.routines', true);
	session.setValue('preferences.routines', '有空时我会在午饭后散步。');
	session.setInclude('preferences.routines', true);
	fillWork(session);
	session.selectField('work.field', true);
	session.setValue('work.field', '展陈设计');
	session.selectField('work.project', true);
	session.setValue('work.project', '   ');
	session.setInclude('work.project', true);

	assert.deepEqual(project(session.draft()), [
		{ key: 'work.role', value: '我在纸舟工作室设计展板。' },
		{ key: 'preferences.routines', value: '有空时我会在午饭后散步。' },
	]);
});

test('PA-02：未展开维度的字段不能选择，收起维度后其值与勾选全部清除', () => {
	const vault = new FakeVault();
	const session = newCore(vault).openSession();
	assert.equal(session.selectField('study.goal', true), false);
	fillWork(session);
	assert.equal(session.selectDimension('work', false), true);
	assert.deepEqual(project(session.draft()), []);
	assert.equal(session.draft().fields.size, 0);
	assert.equal(session.draft().dimensions.size, 0);
});

test('PA-04：健康字段需逐项同意；改值、撤回或关闭写入均撤销同意，且须重新同意', () => {
	const vault = new FakeVault();
	const session = newCore(vault).openSession();
	session.selectDimension('health', true);
	session.selectField('health.limits', true);
	session.setValue('health.limits', '不能久站。');
	assert.equal(session.setHealthConsent('health.limits', true), false, '未勾写入不能同意');
	session.setInclude('health.limits', true);
	assert.deepEqual(project(session.draft()), [], '未同意不纳入');

	assert.equal(session.setHealthConsent('health.limits', true), true);
	assert.deepEqual(project(session.draft()), [{ key: 'health.limits', value: '不能久站。' }]);

	session.setValue('health.limits', '不能久站，午后会累。');
	assert.deepEqual(project(session.draft()), [], '改值撤销同意');

	session.setHealthConsent('health.limits', true);
	assert.equal(project(session.draft()).length, 1);
	session.setHealthConsent('health.limits', false);
	assert.deepEqual(project(session.draft()), [], '撤回同意');

	session.setHealthConsent('health.limits', true);
	session.setInclude('health.limits', false);
	session.setInclude('health.limits', true);
	assert.deepEqual(project(session.draft()), [], '关闭写入后同意已清除');
});

test('PA-04：收起健康维度后再展开，原有值与同意均不保留', () => {
	const vault = new FakeVault();
	const session = newCore(vault).openSession();
	session.selectDimension('health', true);
	session.selectField('health.description', true);
	session.setValue('health.description', '虚构身体状况。');
	session.setInclude('health.description', true);
	session.setHealthConsent('health.description', true);
	assert.equal(project(session.draft()).length, 1);

	session.selectDimension('health', false);
	session.selectDimension('health', true);
	assert.equal(session.draft().fields.has('health.description'), false);
	assert.deepEqual(project(session.draft()), []);
});

test('PA-05：计数为纳入数、健康纳入数与已填未纳入数，纯空白不计入未纳入', () => {
	const vault = new FakeVault();
	const session = newCore(vault).openSession();
	fillWork(session);
	session.selectField('work.field', true);
	session.setValue('work.field', '展陈设计');
	session.selectField('work.project', true);
	session.setValue('work.project', '   ');
	session.setInclude('work.project', true);
	session.selectDimension('health', true);
	session.selectField('health.limits', true);
	session.setValue('health.limits', '虚构限制。');
	session.setInclude('health.limits', true);

	const counts = countDraft(session.draft());
	assert.deepEqual(counts, { count: 1, healthCount: 0, excludedCount: 2 });

	session.setHealthConsent('health.limits', true);
	assert.deepEqual(countDraft(session.draft()), { count: 2, healthCount: 1, excludedCount: 1 });
});

test('PA-03：无可纳入字段时预览返回 empty，且不创建文件', async () => {
	const vault = new FakeVault();
	const session = newCore(vault).openSession();
	fillWork(session);
	session.setInclude('work.role', false);
	assert.equal(await session.preview(session.draft(), session.currentTarget()), 'empty');
	assert.equal(vault.createCalls.length, 0);
});

test('PA-05：编辑后旧预览的 token 失效，确认返回 stale 且零创建', async () => {
	const vault = new FakeVault();
	vault.addFolder('资料');
	const session = newCore(vault).openSession();
	session.setTarget(target('资料'));
	fillWork(session);
	const snap = expectSnapshot(await session.preview(session.draft(), session.currentTarget()));

	session.setValue('work.role', '改过的内容。');
	assert.deepEqual(await session.confirm(snap.token), { kind: 'blocked', issue: 'stale' });
	assert.equal(vault.createCalls.length, 0);
});

test('PA-05：改回原值仍递增会话版本，旧预览仍 stale', async () => {
	const vault = new FakeVault();
	vault.addFolder('资料');
	const session = newCore(vault).openSession();
	session.setTarget(target('资料'));
	fillWork(session);
	const snap = expectSnapshot(await session.preview(session.draft(), session.currentTarget()));

	session.setValue('work.role', '别的内容');
	session.setValue('work.role', '我在纸舟工作室设计展板。');
	assert.deepEqual(await session.confirm(snap.token), { kind: 'blocked', issue: 'stale' });
	assert.equal(vault.createCalls.length, 0);
});

test('PA-05：目标位置变化使旧草稿与旧 token 失效，并要求重新预览', async () => {
	const vault = new FakeVault();
	vault.addFolder('资料');
	vault.addFolder('其他');
	const session = newCore(vault).openSession();
	session.setTarget(target('资料'));
	fillWork(session);
	const oldDraft = session.draft();
	const snap = expectSnapshot(await session.preview(oldDraft, session.currentTarget()));

	session.setTarget(target('其他'));
	assert.equal(await session.preview(oldDraft, target('其他')), 'stale');
	assert.deepEqual(await session.confirm(snap.token), { kind: 'blocked', issue: 'stale' });
	assert.equal(vault.createCalls.length, 0);
});

test('PA-05：较早的异步预览在较新请求之后返回时为 stale，较新的 token 仍可确认', async () => {
	const vault = new FakeVault();
	vault.addFolder('资料');
	const session = newCore(vault).openSession();
	session.setTarget(target('资料'));
	fillWork(session);
	const draft = session.draft();

	let release!: () => void;
	const hold = new Promise<void>((resolve) => {
		release = resolve;
	});
	vault.interceptNextGetItem((p) => p === '资料', () => hold);

	const first = session.preview(draft, session.currentTarget());
	const second = expectSnapshot(await session.preview(draft, session.currentTarget()));
	release();
	assert.equal(await first, 'stale');

	const result = await session.confirm(second.token);
	assert.deepEqual(result, { kind: 'created', path: '资料/个人 Profile.md' });
	assert.equal(vault.createCalls.length, 1);
});

test('PA-05：根目录以空串定位，路径不含前导斜杠并生成「个人 Profile.md」', async () => {
	const vault = new FakeVault();
	const session = newCore(vault).openSession();
	fillWork(session);
	const snap = expectSnapshot(await session.preview(session.draft(), session.currentTarget()));
	assert.equal(snap.path, '个人 Profile.md');
	const result = await session.confirm(snap.token);
	assert.deepEqual(result, { kind: 'created', path: '个人 Profile.md' });
	assert.equal(vault.createCalls[0]?.path, '个人 Profile.md');
});

test('PA-05：传入非会话发出或已过期的草稿对象返回 stale', async () => {
	const vault = new FakeVault();
	const session = newCore(vault).openSession();
	fillWork(session);
	const issued = session.draft();
	const forged = { ...issued } as Draft;
	assert.equal(await session.preview(forged, session.currentTarget()), 'stale');
	session.setInclude('work.role', false);
	assert.equal(await session.preview(issued, session.currentTarget()), 'stale');
});

test('PA-07：确认成功仅一次 create，字节等于预览源文，成功后清空会话且下次命令新开', async () => {
	const vault = new FakeVault();
	vault.addFolder('资料');
	const core = newCore(vault);
	const session = core.openSession();
	session.setTarget(target('资料', '我的介绍'));
	fillWork(session);
	fillWork2(session);
	const snap = expectSnapshot(await session.preview(session.draft(), session.currentTarget()));

	const result = await session.confirm(snap.token);
	assert.deepEqual(result, { kind: 'created', path: '资料/我的介绍.md' });
	assert.equal(vault.createCalls.length, 1);
	assert.equal(vault.createCalls[0]?.data, snap.source);
	assert.equal(fileContent(vault, '资料/我的介绍.md'), snap.source);
	assert.equal(core.saveState().kind, 'idle');
	assert.equal(session.isActive(), false);
	assert.equal(session.draft().fields.size, 0);
	assert.notEqual(core.openSession(), session);
});

function fillWork2(session: ProfileSession): void {
	session.selectField('work.project', true);
	session.setValue('work.project', '展板巡展');
	session.setInclude('work.project', true);
}

test('PA-07：同一 token 不可重复使用；挂起期间重复确认返回 busy，结算后旧 token 为 stale', async () => {
	const vault = new FakeVault();
	const core = newCore(vault);
	const session = core.openSession();
	fillWork(session);
	const snap = expectSnapshot(await session.preview(session.draft(), session.currentTarget()));

	let settle!: () => void;
	vault.createImpl = (path, data) =>
		new Promise<void>((resolve) => {
			settle = () => {
				vault.addFile(path, data);
				resolve();
			};
		});

	const first = session.confirm(snap.token);
	await flush();
	assert.deepEqual(core.saveState(), { kind: 'creating', path: '个人 Profile.md' });
	assert.deepEqual(await session.confirm(snap.token), { kind: 'blocked', issue: 'busy' });
	assert.equal(await session.preview(session.draft(), session.currentTarget()), 'busy');
	assert.equal(vault.createCalls.length, 1);

	settle();
	assert.deepEqual(await first, { kind: 'created', path: '个人 Profile.md' });
	assert.deepEqual(await session.confirm(snap.token), { kind: 'blocked', issue: 'stale' });
	assert.equal(vault.createCalls.length, 1);
	assert.equal(core.saveState().kind, 'idle');
});

test('PA-07：挂起期间关闭窗口不释放锁，实例仍显示进行态，结算后才释放', async () => {
	const vault = new FakeVault();
	const core = newCore(vault);
	const session = core.openSession();
	fillWork(session);
	const snap = expectSnapshot(await session.preview(session.draft(), session.currentTarget()));

	let settle!: () => void;
	vault.createImpl = (path, data) =>
		new Promise<void>((resolve) => {
			settle = () => {
				vault.addFile(path, data);
				resolve();
			};
		});
	const first = session.confirm(snap.token);
	await flush();
	session.close();

	assert.deepEqual(core.saveState(), { kind: 'creating', path: '个人 Profile.md' });
	const reopened = core.openSession();
	assert.notEqual(reopened, session);
	assert.equal(reopened.selectDimension('work', true), true);
	assert.equal(await reopened.preview(reopened.draft(), reopened.currentTarget()), 'busy', '挂起期间新会话不可预览');

	settle();
	assert.deepEqual(await first, { kind: 'created', path: '个人 Profile.md' });
	assert.equal(core.saveState().kind, 'idle');
	assert.equal(vault.createCalls.length, 1);
});

test('PA-07：create 拒绝或抛出同步异常均为 uncertain，不自动重试，草稿保留', async () => {
	for (const failure of ['reject', 'throw'] as const) {
		const vault = new FakeVault();
		const core = newCore(vault);
		const session = core.openSession();
		fillWork(session);
		const snap = expectSnapshot(await session.preview(session.draft(), session.currentTarget()));
		vault.createImpl = () => {
			if (failure === 'throw') throw new Error('EACCES: permission denied');
			return Promise.reject(new Error('EACCES: permission denied'));
		};

		const result: SaveResult = await session.confirm(snap.token);
		assert.deepEqual(result, { kind: 'uncertain', path: '个人 Profile.md' });
		assert.equal(vault.createCalls.length, 1);
		assert.equal(core.saveState().kind, 'idle');
		assert.equal(session.isActive(), true);
		assert.equal(session.draft().fields.size, 1, 'draft is kept after failed create');
	}
});

test('PA-07：复检期间会话被关闭时返回 stale，不调用 create 并释放复检锁', async () => {
	const vault = new FakeVault();
	vault.addFolder('资料');
	const core = newCore(vault);
	const session = core.openSession();
	session.setTarget(target('资料'));
	fillWork(session);
	const snap = expectSnapshot(await session.preview(session.draft(), session.currentTarget()));

	vault.interceptNextGetItem((p) => p === '资料', () => {
		session.close();
	});
	assert.deepEqual(await session.confirm(snap.token), { kind: 'blocked', issue: 'stale' });
	assert.equal(vault.createCalls.length, 0);
	assert.equal(core.saveState().kind, 'idle');
});

test('PA-07：父目录被移走或被同路径新对象替换，确认返回 unavailable 且零创建', async () => {
	const vault = new FakeVault();
	vault.addFolder('资料');
	const core = newCore(vault);
	const session = core.openSession();
	session.setTarget(target('资料'));
	fillWork(session);
	const snap = expectSnapshot(await session.preview(session.draft(), session.currentTarget()));
	vault.removeItem('资料');
	assert.deepEqual(await session.confirm(snap.token), { kind: 'blocked', issue: 'unavailable' });

	const replaceVault = new FakeVault();
	replaceVault.addFolder('资料');
	const replaceCore = newCore(replaceVault);
	const replaceSession = replaceCore.openSession();
	replaceSession.setTarget(target('资料'));
	fillWork(replaceSession);
	const replaceSnap = expectSnapshot(
		await replaceSession.preview(replaceSession.draft(), replaceSession.currentTarget()),
	);
	replaceVault.removeItem('资料');
	replaceVault.addFolder('资料');
	assert.deepEqual(await replaceSession.confirm(replaceSnap.token), { kind: 'blocked', issue: 'unavailable' });
	assert.equal(replaceVault.createCalls.length, 0);
});

test('PA-07：确认前抢建同名文件，复检返回 occupied，原文件字节保持', async () => {
	const vault = new FakeVault();
	vault.addFolder('资料');
	const core = newCore(vault);
	const session = core.openSession();
	session.setTarget(target('资料'));
	fillWork(session);
	const snap = expectSnapshot(await session.preview(session.draft(), session.currentTarget()));

	vault.addFile('资料/个人 Profile.md', '既有内容');
	assert.deepEqual(await session.confirm(snap.token), { kind: 'blocked', issue: 'occupied' });
	assert.equal(vault.createCalls.length, 0);
	assert.equal(fileContent(vault, '资料/个人 Profile.md'), '既有内容');
});

test('PA-07：同级等价（ASCII 大小写、兼容汉字规范化、同名目录）均为 occupied；其他父目录不冲突', async () => {
	const cases: Array<{ name: string; basename: string; setup: (v: FakeVault) => void }> = [
		{ name: 'ASCII 大小写', basename: '个人 Profile', setup: (v) => v.addFile('资料/个人 profile.MD', 'x') },
		{ name: '同名目录', basename: '个人 Profile', setup: (v) => v.addFolder('资料/个人 Profile.md') },
		{ name: '兼容汉字 U+F900', basename: '豈', setup: (v) => v.addFile('资料/豈.md', 'x') },
	];
	for (const item of cases) {
		const vault = new FakeVault();
		vault.addFolder('资料');
		item.setup(vault);
		const session = newCore(vault).openSession();
		session.setTarget(target('资料', item.basename));
		fillWork(session);
		assert.equal(await session.preview(session.draft(), session.currentTarget()), 'occupied', item.name);
	}

	const vault = new FakeVault();
	vault.addFolder('资料');
	vault.addFolder('其他');
	vault.addFile('其他/个人 Profile.md', 'x');
	const session = newCore(vault).openSession();
	session.setTarget(target('资料'));
	fillWork(session);
	expectSnapshot(await session.preview(session.draft(), session.currentTarget()));
});

test('PA-05：原始文件名边界：48 个汉字可用，49 个及特殊字符、保留名、路径段均 invalid', async () => {
	const vault = new FakeVault();
	const session = newCore(vault).openSession();
	fillWork(session);
	const ok = '甲'.repeat(48);
	session.setTarget(target('', ok));
	expectSnapshot(await session.preview(session.draft(), session.currentTarget()));

	const invalidNames = [
		'甲'.repeat(49),
		'',
		' 甲',
		'甲 ',
		' 甲',
		'甲 乙',
		'甲\\乙',
		'甲/乙',
		'../甲',
		'CON',
		'con',
		'lpt9',
		'甲.md',
		'甲　乙',
	];
	for (const name of invalidNames) {
		session.setTarget(target('', name));
		assert.equal(await session.preview(session.draft(), session.currentTarget()), 'invalid', JSON.stringify(name));
	}
	assert.equal(vault.createCalls.length, 0);
});

test('PA-05：非法目录表示与受保护位置返回 invalid', async () => {
	const vault = new FakeVault();
	vault.addFolder('资料');
	vault.addFolder('.hidden');
	vault.addFolder('.obsidian/plugins');
	const session = newCore(vault).openSession();
	fillWork(session);
	const invalidFolders = ['/', '/资料', '资料/', '资料//子', '资料\\子', '资料/../子', '.hidden', '资料/.hidden', '.obsidian', '.obsidian/plugins'];
	for (const folder of invalidFolders) {
		session.setTarget(target(folder));
		assert.equal(await session.preview(session.draft(), session.currentTarget()), 'invalid', folder);
	}
});

test('PA-05：宿主查询异常或目录不存在返回 unavailable，不生成 token', async () => {
	const vault = new FakeVault();
	const session = newCore(vault).openSession();
	fillWork(session);
	session.setTarget(target('不存在'));
	assert.equal(await session.preview(session.draft(), session.currentTarget()), 'unavailable');

	vault.addFolder('资料');
	session.setTarget(target('资料'));
	vault.interceptNextGetItem((p) => p === '资料', () => {
		throw new Error('index not ready');
	});
	assert.equal(await session.preview(session.draft(), session.currentTarget()), 'unavailable');
	assert.equal(vault.createCalls.length, 0);
});

test('同一实例最多一个活动会话，重复打开返回同一会话；卸载后不再可打开', () => {
	const vault = new FakeVault();
	const core = newCore(vault);
	const session = core.openSession();
	assert.equal(core.openSession(), session);
	core.dispose();
	assert.equal(session.isActive(), false);
	assert.throws(() => core.openSession());
});

test('确认前复检期间再次确认返回 busy，首次确认未受影响', async () => {
	const vault = new FakeVault();
	const core = newCore(vault);
	const session = core.openSession();
	fillWork(session);
	const snap = expectSnapshot(await session.preview(session.draft(), session.currentTarget()));

	let release!: () => void;
	const hold = new Promise<void>((resolve) => {
		release = resolve;
	});
	vault.interceptNextGetItem((p) => p === '个人 Profile.md' || p === '', () => hold);
	const first = session.confirm(snap.token);
	await flush();
	assert.deepEqual(await session.confirm(snap.token), { kind: 'blocked', issue: 'busy' });
	assert.equal(core.saveState().kind, 'checking');
	release();
	assert.deepEqual(await first, { kind: 'created', path: '个人 Profile.md' });
	assert.equal(vault.createCalls.length, 1);
});
