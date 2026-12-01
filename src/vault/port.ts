// 宿主 Vault 端口（唯一所有者：Core）。Core 只依赖此接口；生产实现见 obsidian-port.ts，测试使用替身。
// 宿主方法可能同步返回，也可能返回 Promise；Core 统一 await，因此替身可以制造异步交错。

export type MaybePromise<T> = T | Promise<T>;

/** 宿主中的一个可见项。name 含扩展名；path 为相对 Vault 根、无前导斜杠的路径。 */
export interface VaultItem {
	readonly name: string;
	readonly path: string;
}

/** 文件夹项；children 为直接子项（文件与文件夹）。 */
export interface VaultFolder extends VaultItem {
	readonly children: readonly VaultItem[];
}

export interface VaultPort {
	/** 宿主配置目录，例如 ".obsidian"。 */
	readonly configDir: string;
	/** 根目录对象（宿主的 vault.getRoot()）。 */
	getRoot(): MaybePromise<VaultFolder>;
	/** 按路径查询可见项（宿主的 vault.getAbstractFileByPath()）；不存在返回 null。 */
	getItem(path: string): MaybePromise<VaultItem | null>;
	/** 判断项是否为文件夹（宿主实现为 instanceof TFolder）。 */
	isFolder(item: VaultItem): item is VaultFolder;
	/** 宿主的路径规范化（宿主实现为 normalizePath）。 */
	normalizePath(path: string): string;
	/** 唯一的新建入口（宿主实现为 vault.create）；调用方保证只调用一次。 */
	create(path: string, data: string): MaybePromise<unknown>;
}
