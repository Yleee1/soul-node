// 实例级提交锁（唯一所有者：Core）。锁属于插件实例而非窗口：create 发出后直至 Promise 结算才释放，
// 窗口关闭不释放。复检阶段的锁由所属确认请求在结束时释放。
export type SaveState =
	| { readonly kind: 'idle' }
	| { readonly kind: 'checking' }
	| { readonly kind: 'creating'; readonly path: string };

export class SaveGate {
	private owner: object | null = null;
	private state: SaveState = { kind: 'idle' };

	/** 是否有确认占用锁（复检或等待 create 结算）。 */
	busy(): boolean {
		return this.owner !== null;
	}

	/** 同步取得复检锁；已被占用则返回 false 且不改变原持有者。 */
	acquire(owner: object): boolean {
		if (this.owner !== null) return false;
		this.owner = owner;
		this.state = { kind: 'checking' };
		return true;
	}

	/** 持有者进入 create 阶段。只有当前持有者可以调用。 */
	markCreating(owner: object, path: string): void {
		if (this.owner !== owner) throw new Error('save gate is not held by this request');
		this.state = { kind: 'creating', path };
	}

	/** 仅持有者可释放；其他请求的释放为空操作。 */
	release(owner: object): void {
		if (this.owner !== owner) return;
		this.owner = null;
		this.state = { kind: 'idle' };
	}

	snapshot(): SaveState {
		return this.state.kind === 'creating'
			? { kind: 'creating', path: this.state.path }
			: { kind: this.state.kind };
	}
}
