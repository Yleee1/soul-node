// 虚构替身 Vault（仅内存，不访问任何真实 Vault）。
// 结构与宿主 Vault 的最小子集一致：getRoot、getAbstractFileByPath、create、configDir。
// 可控制 create 是否挂起、是否抛错，用于检查「唯一一次 create」与未结算状态。
import { TFile, TFolder } from './obsidian';

type Node = TFolder | TFile;

export interface CreateCall {
	readonly path: string;
	readonly data: string;
}

export class FakeVault {
	readonly configDir = '.obsidian';
	readonly createCalls: CreateCall[] = [];
	/** 为 true 时 create 返回挂起 Promise，直到 resolvePendingCreates() 被调用。 */
	holdCreates = false;
	/** 下一次 create 的行为：正常、抛错（写入不发生）。 */
	nextCreateFails = false;

	private readonly root: TFolder;
	private readonly items = new Map<string, Node>();
	private readonly held: Array<() => void> = [];

	constructor() {
		// 虚构目录：资料（含一个既有笔记）、其他目录（空）、隐藏目录与配置目录子树。
		const existing = new TFile('资料/已有笔记.md');
		const materials = new TFolder('资料', [existing]);
		const others = new TFolder('其他目录');
		const hidden = new TFolder('.hidden');
		const config = new TFolder('.obsidian', [new TFolder('.obsidian/plugins')]);
		this.root = new TFolder('', [materials, others, hidden, config]);
		for (const node of [materials, others, hidden, config, existing]) this.items.set(node.path, node);
		for (const node of config.children) this.items.set(node.path, node);
	}

	getRoot(): TFolder {
		return this.root;
	}

	getAbstractFileByPath(path: string): Node | null {
		return this.items.get(path) ?? null;
	}

	/** 测试用：在指定目录下放入一个既有文件（虚构内容）。 */
	seedFile(path: string): void {
		const file = new TFile(path);
		this.items.set(path, file);
		const parentPath = path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '';
		const parent = parentPath === '' ? this.root : (this.items.get(parentPath) as TFolder | undefined);
		parent?.children.push(file);
	}

	/** 测试用：列出当前全部文件路径（不含文件夹），用于核对无额外写入。 */
	listFilePaths(): string[] {
		return [...this.items.values()]
			.filter((node): node is TFile => !(node instanceof TFolder))
			.map((node) => node.path)
			.sort();
	}

	create(path: string, data: string): Promise<TFile> | never {
		this.createCalls.push({ path, data });
		if (this.nextCreateFails) {
			this.nextCreateFails = false;
			throw new Error('fake create failure after call');
		}
		if (this.items.has(path)) {
			throw new Error('File already exists.');
		}
		const finish = (): TFile => {
			const file = new TFile(path);
			this.items.set(path, file);
			const parentPath = path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '';
			const parent = parentPath === '' ? this.root : (this.items.get(parentPath) as TFolder | undefined);
			parent?.children.push(file);
			return file;
		};
		if (this.holdCreates) {
			return new Promise<TFile>((resolve) => {
				this.held.push(() => resolve(finish()));
			}) as unknown as Promise<TFile>;
		}
		return Promise.resolve(finish()) as unknown as Promise<TFile>;
	}

	/** 结算所有挂起的 create。 */
	resolvePendingCreates(): void {
		this.holdCreates = false;
		const resolvers = this.held.splice(0);
		for (const resolve of resolvers) resolve();
	}
}
