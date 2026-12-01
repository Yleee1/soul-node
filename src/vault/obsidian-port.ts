// 宿主端口的生产实现（唯一所有者：Core）。仅在插件运行时引入，单元测试不导入本文件。
// 注入方式：Integration 在 onload 中调用 createObsidianVaultPort(this.app.vault)，再交给 createProfileCore。
import { TFolder, normalizePath, type Vault } from 'obsidian';
import type { VaultFolder, VaultItem, VaultPort } from './port';

export function createObsidianVaultPort(vault: Vault): VaultPort {
	return {
		get configDir(): string {
			return vault.configDir;
		},
		getRoot: () => vault.getRoot(),
		getItem: (path: string) => vault.getAbstractFileByPath(path),
		isFolder: (item: VaultItem): item is VaultFolder => item instanceof TFolder,
		normalizePath,
		create: (path: string, data: string) => vault.create(path, data),
	};
}
