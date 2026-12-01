// 中文输入法（IME）组字期间的 Esc 保护器（对应 PA-03 / UI_PROPOSAL.md）。
// 规则：
// - 组字期间按 Esc 只交给输入法处理，不关闭 Modal、不丢失草稿；
// - 结束组字后再次按 Esc 正常关闭 Modal 并丢弃草稿；
// - 点击关闭/取消按钮或插件卸载始终直接关闭，不受组字状态拦截。

export interface KeyboardEventLike {
	readonly key: string;
	readonly isComposing?: boolean;
	readonly keyCode?: number;
	stopPropagation(): void;
}

export class ImeCompositionGuard {
	private composing = false;
	private suppressCloseInCurrentTurn = false;
	private bypassNextClose = false;

	/** 当前是否处于输入法组字中。 */
	get isComposing(): boolean {
		return this.composing;
	}

	/** compositionstart 时调用。 */
	onCompositionStart(): void {
		this.composing = true;
	}

	/** compositionend 时调用。 */
	onCompositionEnd(): void {
		this.composing = false;
	}

	/**
	 * 在窗口 keydown 回调中调用。
	 * 若当前事件为组字期间的 Esc（或 Process / keyCode 229），拦截其冒泡到 Obsidian Modal，
	 * 保持 preventDefault 未调用以便输入法自行取消候选词，并标记本事件轮次禁止关闭。
	 * @returns true 表示本次 Esc 已被输入法保护拦截（不应关闭窗口）。
	 */
	handleKeyDown(evt: KeyboardEventLike): boolean {
		const isEscape = evt.key === 'Escape' || evt.key === 'Esc';
		const eventComposing = evt.isComposing === true || evt.keyCode === 229 || evt.key === 'Process';

		if (isEscape && (this.composing || eventComposing)) {
			evt.stopPropagation();
			this.suppressCloseInCurrentTurn = true;
			queueMicrotask(() => {
				this.suppressCloseInCurrentTurn = false;
			});
			return true;
		}

		// 某些宿主下 IME 取消组字可能以 key === 'Process' / keyCode === 229 上报
		if (eventComposing && (evt.keyCode === 229 || evt.key === 'Process')) {
			this.suppressCloseInCurrentTurn = true;
			queueMicrotask(() => {
				this.suppressCloseInCurrentTurn = false;
			});
			return true;
		}

		return false;
	}

	/** 标记紧随其后的一次 close() 为显式关闭（按钮、遮罩点击或卸载），允许放行。 */
	allowExplicitClose(): void {
		this.bypassNextClose = true;
	}

	/**
	 * 供 Modal.close() 覆写调用，判断是否应拦截本次关闭。
	 * 仅在“非显式关闭且处于组字或刚处理完组字 Esc 的同一轮次”时返回 true。
	 */
	shouldSuppressClose(): boolean {
		if (this.bypassNextClose) {
			this.bypassNextClose = false;
			return false;
		}
		return this.composing || this.suppressCloseInCurrentTurn;
	}

	/** 关闭或销毁时重置状态。 */
	reset(): void {
		this.composing = false;
		this.suppressCloseInCurrentTurn = false;
		this.bypassNextClose = false;
	}
}
