// 插件运行时组合（唯一所有者：Integration）。不导入 obsidian，可在单元测试中用替身 Vault 运行。
import { createProfileCore, type ProfileCore } from '../core';
import { render } from '../templates';
import type { ProfileUiCoreOps } from '../ui/ports';
import type { VaultPort } from '../vault/port';
import { createProfileUiOps } from './core-ops';

export interface ProfileRuntime {
	readonly core: ProfileCore;
	readonly ops: ProfileUiCoreOps;
	/** 卸载：关闭 Core 活动会话。已发出的 create 不可撤回，结算后锁自然释放。 */
	dispose(): void;
}

export function createProfileRuntime(vault: VaultPort): ProfileRuntime {
	const core = createProfileCore({ vault, render });
	const ops = createProfileUiOps({ core, vault });
	return {
		core,
		ops,
		dispose: () => {
			core.dispose();
		},
	};
}
