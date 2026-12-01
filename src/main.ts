// 插件入口（唯一所有者：Integration）。
// 唯一接线点：创建运行时（Core + Template 渲染 + 宿主 Vault 端口）与原生 Modal 启动器，
// 注册唯一命令「生成个人 Profile」，卸载时先关闭窗口再销毁运行时。
import { Plugin } from 'obsidian';
import { createProfileRuntime, type ProfileRuntime } from './integration/runtime';
import { createObsidianVaultPort } from './vault/obsidian-port';
import { ProfileModalLauncher } from './ui';

export const PROFILE_COMMAND_ID = 'generate-personal-profile';
export const PROFILE_COMMAND_NAME = '生成个人 Profile';

export default class PersonalProfileGeneratorPlugin extends Plugin {
	private runtime: ProfileRuntime | null = null;
	private launcher: ProfileModalLauncher | null = null;

	async onload(): Promise<void> {
		const runtime = createProfileRuntime(createObsidianVaultPort(this.app.vault));
		const launcher = new ProfileModalLauncher(this.app, runtime.ops);
		this.runtime = runtime;
		this.launcher = launcher;

		this.addCommand({
			id: PROFILE_COMMAND_ID,
			name: PROFILE_COMMAND_NAME,
			callback: () => {
				launcher.open();
			},
		});
	}

	onunload(): void {
		// 顺序：先关闭窗口并清空草稿（会通知 Core 取消未开始的会话），再销毁运行时。
		this.launcher?.dispose();
		this.launcher = null;
		this.runtime?.dispose();
		this.runtime = null;
	}
}
