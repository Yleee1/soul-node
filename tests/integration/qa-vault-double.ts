// 独立 QA 可控 Vault 替身与夹具辅助（仅用于 tests/integration/**，不依赖生产宿主模块）。
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { VaultFolder, VaultItem, VaultPort } from '../../src/vault/port';

export interface Deferred<T> {
	readonly promise: Promise<T>;
	resolve(value: T): void;
	reject(reason?: unknown): void;
}

export function createDeferred<T>(): Deferred<T> {
	let resolveFn!: (value: T) => void;
	let rejectFn!: (reason?: unknown) => void;
	const promise = new Promise<T>((res, rej) => {
		resolveFn = res;
		rejectFn = rej;
	});
	return { promise, resolve: resolveFn, reject: rejectFn };
}

export function sha256Hex(input: Buffer | string): string {
	const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input;
	return createHash('sha256').update(buf).digest('hex');
}

export function readFixtureBytes(repoRelativePath: string): Buffer {
	return readFileSync(resolve(process.cwd(), repoRelativePath));
}

export function readFixtureJson<T>(repoRelativePath: string): T {
	return JSON.parse(readFileSync(resolve(process.cwd(), repoRelativePath), 'utf8')) as T;
}

export interface VaultSeedManifest {
	readonly empty_directories: readonly string[];
	readonly seed_files: ReadonlyArray<{
		readonly vault_relative_path: string;
		readonly fixture_source: string;
		readonly bytes: number;
		readonly sha256: string;
	}>;
}

interface MutableFileItem extends VaultItem {
	readonly kind: 'file';
	name: string;
	path: string;
	bytes: Buffer;
}

interface MutableFolderItem extends VaultFolder {
	readonly kind: 'folder';
	name: string;
	path: string;
	readonly entries: Array<MutableFileItem | MutableFolderItem>;
	throwOnChildren?: Error;
	readonly children: readonly VaultItem[];
}

export interface CreateCall {
	readonly path: string;
	readonly data: string;
	readonly utf8Bytes: Buffer;
}

export interface VaultSnapshotDiff {
	readonly added: readonly string[];
	readonly modified: readonly string[];
	readonly deleted: readonly string[];
}

/**
 * 独立可控 Vault 替身：
 * - 按 tests/fixtures/vault-baseline/vault-seed-manifest.json 初始化隔离虚构基线；
 * - 完整记录所有端口调用与写入字节，支持注入异步屏障、同级拼写、父目录失效与 create 异常/挂起。
 */
export class QaVaultDouble {
	public configDir: string;
	public readonly root: MutableFolderItem;
	public readonly calls: Array<{ readonly op: string; readonly arg?: string }> = [];
	public readonly createCalls: CreateCall[] = [];

	private readonly initialHashes = new Map<string, string>();
	public normalizePathHook: ((path: string) => string) | null = null;
	public beforeGetItemHook: ((path: string, callIndex: number) => Promise<void> | void) | null = null;
	public createHook: ((path: string, data: string, callIndex: number) => Promise<unknown> | unknown) | null = null;

	private getItemCount = 0;

	constructor(configDir = '.obsidian') {
		this.configDir = configDir;
		this.root = this.makeFolder('', '');
	}

	static fromBaseline(configDir = '.obsidian'): QaVaultDouble {
		const vault = new QaVaultDouble(configDir);
		const manifest = readFixtureJson<VaultSeedManifest>('tests/fixtures/vault-baseline/vault-seed-manifest.json');
		for (const dir of manifest.empty_directories) {
			vault.ensureFolder(dir);
		}
		for (const seed of manifest.seed_files) {
			const bytes = readFixtureBytes(seed.fixture_source);
			vault.seedFile(seed.vault_relative_path, bytes);
		}
		vault.captureBaselineSnapshot();
		return vault;
	}

	private makeFolder(name: string, path: string): MutableFolderItem {
		const entries: Array<MutableFileItem | MutableFolderItem> = [];
		const folder: MutableFolderItem = {
			kind: 'folder',
			name,
			path,
			entries,
			get children(): readonly VaultItem[] {
				if (folder.throwOnChildren !== undefined) {
					throw folder.throwOnChildren;
				}
				return entries;
			},
		};
		return folder;
	}

	ensureFolder(folderPath: string): MutableFolderItem {
		if (folderPath === '') return this.root;
		const segments = folderPath.split('/');
		let current = this.root;
		let acc = '';
		for (const seg of segments) {
			acc = acc === '' ? seg : `${acc}/${seg}`;
			const found = current.entries.find((e) => e.name === seg);
			if (found !== undefined) {
				if (found.kind !== 'folder') {
					throw new Error(`Path segment is a file, not folder: ${acc}`);
				}
				current = found;
			} else {
				const created = this.makeFolder(seg, acc);
				current.entries.push(created);
				current = created;
			}
		}
		return current;
	}

	seedFile(relativePath: string, content: Buffer | string): MutableFileItem {
		const idx = relativePath.lastIndexOf('/');
		const parentPath = idx === -1 ? '' : relativePath.slice(0, idx);
		const name = idx === -1 ? relativePath : relativePath.slice(idx + 1);
		const parent = this.ensureFolder(parentPath);
		const bytes = typeof content === 'string' ? Buffer.from(content, 'utf8') : Buffer.from(content);
		const file: MutableFileItem = { kind: 'file', name, path: relativePath, bytes };
		parent.entries.push(file);
		return file;
	}

	seedChildFolder(parentPath: string, childName: string): MutableFolderItem {
		const parent = this.ensureFolder(parentPath);
		const fullPath = parentPath === '' ? childName : `${parentPath}/${childName}`;
		const folder = this.makeFolder(childName, fullPath);
		parent.entries.push(folder);
		return folder;
	}

	removeEntry(relativePath: string): boolean {
		const idx = relativePath.lastIndexOf('/');
		const parentPath = idx === -1 ? '' : relativePath.slice(0, idx);
		const name = idx === -1 ? relativePath : relativePath.slice(idx + 1);
		const parent = this.findItem(parentPath);
		if (parent === null || parent.kind !== 'folder') return false;
		const pos = parent.entries.findIndex((e) => e.name === name);
		if (pos === -1) return false;
		parent.entries.splice(pos, 1);
		return true;
	}

	renameFolder(oldPath: string, newName: string): void {
		const item = this.findItem(oldPath);
		if (item === null || item.kind !== 'folder') {
			throw new Error(`Folder not found: ${oldPath}`);
		}
		const idx = oldPath.lastIndexOf('/');
		const parentPath = idx === -1 ? '' : oldPath.slice(0, idx);
		const newPath = parentPath === '' ? newName : `${parentPath}/${newName}`;
		item.name = newName;
		item.path = newPath;
		const updateDescendants = (folder: MutableFolderItem): void => {
			for (const child of folder.entries) {
				child.path = `${folder.path}/${child.name}`;
				if (child.kind === 'folder') updateDescendants(child);
			}
		};
		updateDescendants(item);
	}

	replaceFolderWithFreshInstance(folderPath: string): MutableFolderItem {
		const idx = folderPath.lastIndexOf('/');
		const parentPath = idx === -1 ? '' : folderPath.slice(0, idx);
		const name = idx === -1 ? folderPath : folderPath.slice(idx + 1);
		const parent = this.findItem(parentPath);
		if (parent === null || parent.kind !== 'folder') {
			throw new Error(`Parent folder not found: ${parentPath}`);
		}
		const pos = parent.entries.findIndex((e) => e.name === name && e.kind === 'folder');
		if (pos === -1) {
			throw new Error(`Target folder not found: ${folderPath}`);
		}
		const replacement = this.makeFolder(name, folderPath);
		parent.entries[pos] = replacement;
		return replacement;
	}

	setFolderChildrenError(folderPath: string, err: Error | undefined): void {
		const item = this.findItem(folderPath);
		if (item === null || item.kind !== 'folder') {
			throw new Error(`Folder not found: ${folderPath}`);
		}
		item.throwOnChildren = err;
	}

	findItem(relativePath: string): MutableFileItem | MutableFolderItem | null {
		if (relativePath === '') return this.root;
		const segments = relativePath.split('/');
		let current: MutableFileItem | MutableFolderItem = this.root;
		for (const seg of segments) {
			if (current.kind !== 'folder') return null;
			const next: MutableFileItem | MutableFolderItem | undefined = current.entries.find((e) => e.name === seg);
			if (next === undefined) return null;
			current = next;
		}
		return current;
	}

	readFileBytes(relativePath: string): Buffer | null {
		const item = this.findItem(relativePath);
		if (item === null || item.kind !== 'file') return null;
		return Buffer.from(item.bytes);
	}

	listAllFileHashes(): Map<string, string> {
		const out = new Map<string, string>();
		const walk = (folder: MutableFolderItem): void => {
			for (const child of folder.entries) {
				if (child.kind === 'file') {
					out.set(child.path, sha256Hex(child.bytes));
				} else {
					walk(child);
				}
			}
		};
		walk(this.root);
		return out;
	}

	captureBaselineSnapshot(): void {
		this.initialHashes.clear();
		for (const [k, v] of this.listAllFileHashes()) {
			this.initialHashes.set(k, v);
		}
	}

	diffFromBaseline(): VaultSnapshotDiff {
		const current = this.listAllFileHashes();
		const added: string[] = [];
		const modified: string[] = [];
		const deleted: string[] = [];
		for (const [path, hash] of current) {
			const prev = this.initialHashes.get(path);
			if (prev === undefined) added.push(path);
			else if (prev !== hash) modified.push(path);
		}
		for (const path of this.initialHashes.keys()) {
			if (!current.has(path)) deleted.push(path);
		}
		added.sort();
		modified.sort();
		deleted.sort();
		return { added, modified, deleted };
	}

	asPort(): VaultPort {
		const self = this;
		return {
			get configDir(): string {
				return self.configDir;
			},
			getRoot(): VaultFolder {
				self.calls.push({ op: 'getRoot' });
				return self.root;
			},
			async getItem(path: string): Promise<VaultItem | null> {
				const idx = ++self.getItemCount;
				self.calls.push({ op: 'getItem', arg: path });
				if (self.beforeGetItemHook !== null) {
					await self.beforeGetItemHook(path, idx);
				}
				return self.findItem(path);
			},
			isFolder(item: VaultItem): item is VaultFolder {
				self.calls.push({ op: 'isFolder', arg: item.path });
				return (item as MutableFileItem | MutableFolderItem).kind === 'folder';
			},
			normalizePath(path: string): string {
				self.calls.push({ op: 'normalizePath', arg: path });
				if (self.normalizePathHook !== null) {
					return self.normalizePathHook(path);
				}
				return path;
			},
			async create(path: string, data: string): Promise<unknown> {
				const utf8Bytes = Buffer.from(data, 'utf8');
				const callIndex = self.createCalls.length + 1;
				self.calls.push({ op: 'create', arg: path });
				self.createCalls.push({ path, data, utf8Bytes });
				if (self.createHook !== null) {
					return await self.createHook(path, data, callIndex);
				}
				if (self.findItem(path) !== null) {
					throw new Error(`File already exists: ${path}`);
				}
				return self.seedFile(path, utf8Bytes);
			},
		};
	}
}
