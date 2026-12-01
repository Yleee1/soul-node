// Core 公开入口（唯一所有者：Core）。
// 实例生命周期：Integration 在 onload 创建一个 ProfileCore 并持有；命令调用 openSession 取得会话；
// onunload 调用 dispose，清理未关闭的会话。已发出的 create 不可撤回，实例级提交锁随结算释放。
import type { RenderFn } from '../types';
import type { VaultPort } from '../vault/port';
import { SaveGate, type SaveState } from './gate';
import { ProfileSession } from './session';

export interface ProfileCoreDeps {
	/** 宿主 Vault 端口，例如 createObsidianVaultPort(app.vault)；测试使用替身。 */
	readonly vault: VaultPort;
	/** 由 Template 实现的纯渲染函数，Core 不写 Markdown。 */
	readonly render: RenderFn;
}

export class ProfileCore {
	private readonly gate = new SaveGate();
	private current: ProfileSession | null = null;
	private disposed = false;

	constructor(private readonly deps: ProfileCoreDeps) {}

	/** 取得活动会话；已有活动会话时返回同一个（同一实例最多一个）。 */
	openSession(): ProfileSession {
		if (this.disposed) throw new Error('ProfileCore has been disposed');
		if (this.current !== null) return this.current;
		const session = new ProfileSession({
			port: this.deps.vault,
			render: this.deps.render,
			gate: this.gate,
			onClosed: (closed) => {
				if (this.current === closed) this.current = null;
			},
		});
		this.current = session;
		return session;
	}

	/** 保存状态，供重开的命令只显示进行态（复检或 create 挂起）。 */
	saveState(): SaveState {
		return this.gate.snapshot();
	}

	/** onunload：关闭活动会话。不释放已发出 create 的锁，也不撤回已发出的创建。 */
	dispose(): void {
		this.disposed = true;
		const session = this.current;
		this.current = null;
		session?.close();
	}
}

export function createProfileCore(deps: ProfileCoreDeps): ProfileCore {
	return new ProfileCore(deps);
}

export { countDraft, isBlankValue, project } from './project';
export type { DraftCounts } from './project';
export { ProfileSession } from './session';
export type { SessionDeps } from './session';
export type { SaveState } from './gate';
