// 测试用 obsidian 替身（仅供 Node 单元测试经 esbuild.test.mjs 别名引入）。
// 不代表宿主行为：Modal.open 不调用 onOpen，因此不构造 DOM 视图；视图由 ui-view 测试覆盖。
// 桌面宿主的真实行为只能在隔离桌面 Vault 中验证，此处不作替代。

class FakeClassList {
	private readonly names = new Set<string>();
	add(...names: string[]): void {
		for (const name of names) this.names.add(name);
	}
	remove(...names: string[]): void {
		for (const name of names) this.names.delete(name);
	}
	contains(name: string): boolean {
		return this.names.has(name);
	}
}

class FakeElement {
	readonly classList = new FakeClassList();
	textContent: string | null = '';
	firstChild: unknown = null;
	addEventListener(): void {}
	removeEventListener(): void {}
	removeChild(): void {}
	focus(): void {}
	closest(): null {
		return null;
	}
}

export class Plugin {
	readonly app: unknown;
	readonly manifest: unknown;
	readonly commands: Array<{ id: string; name: string; callback?: () => unknown }> = [];

	constructor(app: unknown, manifest: unknown) {
		this.app = app;
		this.manifest = manifest;
	}

	addCommand(command: { id: string; name: string; callback?: () => unknown }): void {
		this.commands.push(command);
	}
}

export class TFolder {
	readonly isFolder = true;
	readonly name: string;
	readonly path: string;
	readonly children: Array<TFolder | TFile>;

	constructor(path: string, children: Array<TFolder | TFile> = []) {
		this.path = path;
		this.name = path.split('/').pop() ?? '';
		this.children = children;
	}
}

export class TFile {
	readonly isFolder = false;
	readonly name: string;
	readonly path: string;

	constructor(path: string) {
		this.path = path;
		this.name = path.split('/').pop() ?? '';
	}
}

export function normalizePath(path: string): string {
	return path.replace(/\\/g, '/').replace(/\/+/g, '/').replace(/^\/+|\/+$/g, '');
}

export class Modal {
	readonly app: unknown;
	readonly modalEl = new FakeElement();
	readonly contentEl = new FakeElement();
	readonly titleEl = new FakeElement();
	readonly containerEl = new FakeElement();
	isOpen = false;

	/** 测试可读取的全部已构造弹窗，按构造顺序排列。 */
	static readonly instances: Modal[] = [];

	constructor(app: unknown) {
		this.app = app;
		Modal.instances.push(this);
	}

	open(): void {
		this.isOpen = true;
	}

	close(): void {
		if (!this.isOpen) return;
		this.isOpen = false;
		this.onClose();
	}

	onOpen(): void {}

	onClose(): void {}
}
