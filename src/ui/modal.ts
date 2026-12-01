// Obsidian 原生 Modal 适配层与插件实例级启动器。
// Integration 在 src/main.ts 中仅需实例化 ProfileModalLauncher，在命令回调中调用 open()，
// 在 onunload() 中调用 dispose()。
import { Modal, type App } from 'obsidian';
import { ProfileUiCoordinator, type ProfileUiSessionController } from './controller';
import { UI_COPY } from './copy';
import { ImeCompositionGuard } from './ime';
import type { ProfileModalHandle, ProfileUiCoreOps } from './ports';
import { ProfileModalView } from './view';

export class ProfileModal extends Modal implements ProfileModalHandle {
	private readonly session: ProfileUiSessionController;
	private readonly imeGuard = new ImeCompositionGuard();
	private view: ProfileModalView | null = null;

	private readonly onCompositionStart = (): void => {
		this.imeGuard.onCompositionStart();
	};

	private readonly onCompositionEnd = (): void => {
		this.imeGuard.onCompositionEnd();
	};

	private readonly onKeyDownCapture = (evt: KeyboardEvent): void => {
		this.imeGuard.handleKeyDown(evt);
	};

	private readonly onContainerMouseDownCapture = (evt: MouseEvent): void => {
		const target = evt.target;
		if (
			target instanceof Element &&
			(target.closest('.modal-close-button') !== null || target.classList.contains('modal-bg'))
		) {
			this.imeGuard.allowExplicitClose();
		}
	};

	constructor(app: App, session: ProfileUiSessionController) {
		super(app);
		this.session = session;
		this.modalEl.classList.add('profile-generator-modal');
		this.contentEl.classList.add('profile-generator-content');
		this.titleEl.textContent = UI_COPY.modalTitle;
	}

	override onOpen(): void {
		this.imeGuard.reset();
		this.modalEl.addEventListener('compositionstart', this.onCompositionStart, true);
		this.modalEl.addEventListener('compositionend', this.onCompositionEnd, true);
		this.modalEl.addEventListener('keydown', this.onKeyDownCapture, true);
		this.containerEl.addEventListener('mousedown', this.onContainerMouseDownCapture, true);

		this.view = new ProfileModalView(this.contentEl, this.session);
	}

	override close(): void {
		if (this.imeGuard.shouldSuppressClose()) {
			return;
		}
		super.close();
	}

	forceClose(): void {
		this.imeGuard.allowExplicitClose();
		super.close();
	}

	focus(): void {
		this.modalEl.focus();
	}

	override onClose(): void {
		this.modalEl.removeEventListener('compositionstart', this.onCompositionStart, true);
		this.modalEl.removeEventListener('compositionend', this.onCompositionEnd, true);
		this.modalEl.removeEventListener('keydown', this.onKeyDownCapture, true);
		this.containerEl.removeEventListener('mousedown', this.onContainerMouseDownCapture, true);
		this.imeGuard.reset();

		if (this.view !== null) {
			this.view.destroy();
			this.view = null;
		}
		this.session.handleModalClosed();
		while (this.contentEl.firstChild !== null) {
			this.contentEl.removeChild(this.contentEl.firstChild);
		}
	}
}

/**
 * 供 Integration 在 src/main.ts 挂接的唯一 UI 入口：
 * - onload：创建一次 ProfileModalLauncher(this.app, coreOps)，并在命令回调调用 open()；
 * - onunload：调用 dispose() 关闭窗口、清空内存草稿并阻止迟到异步回调更新已销毁 DOM。
 */
export class ProfileModalLauncher {
	private readonly app: App;
	private readonly coordinator: ProfileUiCoordinator;

	constructor(app: App, core: ProfileUiCoreOps) {
		this.app = app;
		this.coordinator = new ProfileUiCoordinator(core);
	}

	open(): void {
		this.coordinator.open((session) => new ProfileModal(this.app, session));
	}

	isOpen(): boolean {
		return this.coordinator.isOpen();
	}

	hasPendingSave(): boolean {
		return this.coordinator.hasPendingSave();
	}

	dispose(): void {
		this.coordinator.dispose();
	}
}
