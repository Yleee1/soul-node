// 插件入口（唯一所有者：Integration）。
// 骨架阶段：不注册命令、不创建界面、不读写插件设置，因此生产入口不呈现任何尚未实现的行为。
// 最终整合时由 Integration 接入：命令「生成个人 Profile」→ Frontend 窗口 → Core 会话与写入。
// 生命周期约定见 docs/SCAFFOLD.md。
import { Plugin } from 'obsidian';

export default class PersonalProfileGeneratorPlugin extends Plugin {
	async onload(): Promise<void> {
		// 骨架阶段无功能。后续接入的命令、事件与视图须经 this.addCommand / this.register* 注册，
		// 以便 onunload 统一释放。
	}

	onunload(): void {
		// 骨架阶段无需释放的资源。后续会话、监听器与未结算的写入状态在此清理，
		// 但已发出的 create 调用不可撤回（见 docs/SPEC.md P-07）。
	}
}
