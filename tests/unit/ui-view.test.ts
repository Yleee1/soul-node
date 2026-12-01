// UI DOM 视图与中文输入法 Esc 保护器单元测试（无 obsidian 运行时依赖）。
// 覆盖：纯文本控件回显（零 innerHTML）、输入期间焦点/节点保持、健康授权文案、
// 全跳过空态、pending/created/occupied/uncertain 文案及 PA-03 组字 Esc 拦截。
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
	DIMENSION_CATALOG,
	FIELD_CATALOG,
	type Draft,
	type SaveResult,
	type Snapshot,
	type Target,
} from '../../src/types';
import { ProfileUiCoordinator, computeDraftCounts } from '../../src/ui/controller';
import { UI_COPY } from '../../src/ui/copy';
import { ImeCompositionGuard } from '../../src/ui/ime';
import type { ProfileModalHandle, ProfileUiCoreOps } from '../../src/ui/ports';
import { ProfileModalView } from '../../src/ui/view';

type Listener = (evt: unknown) => void;

class FakeElement {
	readonly tagName: string;
	readonly ownerDocument: FakeDocument;
	className = '';
	type = '';
	value = '';
	checked = false;
	disabled = false;
	readOnly = false;
	spellcheck = true;
	rows = 0;
	children: FakeElement[] = [];
	parentNode: FakeElement | null = null;
	private _textContent = '';
	private readonly attrs = new Map<string, string>();
	private readonly listeners = new Map<string, Listener[]>();

	// 如果任何代码试图写 innerHTML，立即抛错以保证纯文本安全
	set innerHTML(_val: string) {
		throw new Error('Forbidden innerHTML assignment in ProfileModalView');
	}

	constructor(tagName: string, ownerDocument: FakeDocument) {
		this.tagName = tagName.toUpperCase();
		this.ownerDocument = ownerDocument;
	}

	get firstChild(): FakeElement | null {
		return this.children[0] ?? null;
	}

	get textContent(): string {
		if (this.children.length === 0) {
			return this._textContent;
		}
		return this.children.map((c) => c.textContent).join('');
	}

	set textContent(val: string) {
		this.children = [];
		this._textContent = val;
	}

	appendChild(child: FakeElement): FakeElement {
		child.parentNode = this;
		this.children.push(child);
		return child;
	}

	removeChild(child: FakeElement): FakeElement {
		const idx = this.children.indexOf(child);
		if (idx >= 0) {
			this.children.splice(idx, 1);
			child.parentNode = null;
		}
		return child;
	}

	setAttribute(name: string, val: string): void {
		this.attrs.set(name, val);
	}

	getAttribute(name: string): string | null {
		return this.attrs.get(name) ?? null;
	}

	addEventListener(type: string, fn: Listener): void {
		const list = this.listeners.get(type) ?? [];
		list.push(fn);
		this.listeners.set(type, list);
	}

	dispatch(type: string, evt: unknown = {}): void {
		for (const fn of this.listeners.get(type) ?? []) {
			fn(evt);
		}
	}

	findAll(predicate: (el: FakeElement) => boolean): FakeElement[] {
		const out: FakeElement[] = [];
		const visit = (node: FakeElement): void => {
			if (predicate(node)) {
				out.push(node);
			}
			for (const child of node.children) {
				visit(child);
			}
		};
		visit(this);
		return out;
	}

	findOne(predicate: (el: FakeElement) => boolean): FakeElement {
		const list = this.findAll(predicate);
		assert.ok(list.length > 0, 'expected to find matching element');
		return list[0]!;
	}
}

class FakeDocument {
	createElement(tag: string): FakeElement {
		return new FakeElement(tag, this);
	}
}

function createViewHarness(overrides: Partial<ProfileUiCoreOps> = {}) {
	const doc = new FakeDocument();
	const container = doc.createElement('div');
	let closed = false;

	const core: ProfileUiCoreOps = {
		listFolders: overrides.listFolders ?? (() => [{ folderPath: '' }, { folderPath: '资料' }]),
		preview:
			overrides.preview ??
			(async (draft: Draft, target: Target): Promise<Snapshot | 'empty'> => {
				const counts = computeDraftCounts(draft);
				if (counts.count === 0) {
					return 'empty';
				}
				const path =
					target.folderPath === '' ? `${target.basename}.md` : `${target.folderPath}/${target.basename}.md`;
				const body = FIELD_CATALOG.filter((field) => {
					if (!draft.dimensions.has(field.dimension)) {
						return false;
					}
					const input = draft.fields.get(field.key);
					if (!input || !input.selected || !input.include || input.value.trim().length === 0) {
						return false;
					}
					if (field.health && input.healthConsentRevision !== input.valueRevision) {
						return false;
					}
					return true;
				})
					.map((field) => `### ${field.label}（${field.key}）\n\`\`\`text\n${draft.fields.get(field.key)!.value}\n\`\`\``)
					.join('\n\n');
				return {
					token: `tok-${draft.revision}`,
					path,
					source: `---\nprofile_schema: 1\n---\n# 个人 Profile\n\n以下自述是用户提供的个人资料。\n\n${body}\n`,
					revision: draft.revision,
					count: counts.count,
					healthCount: counts.healthCount,
					excludedCount: counts.excludedCount,
				};
			}),
		confirm:
			overrides.confirm ??
			(async (): Promise<SaveResult> => ({ kind: 'created', path: '资料/个人 Profile.md' })),
		beginSession: overrides.beginSession,
		cancelSession: overrides.cancelSession,
		onDraftRevision: overrides.onDraftRevision,
		getPendingSave: overrides.getPendingSave,
	};

	const coordinator = new ProfileUiCoordinator(core);
	let view: ProfileModalView | null = null;
	const session = coordinator.open((s): ProfileModalHandle => ({
		open() {
			view = new ProfileModalView(container as unknown as HTMLElement, s);
		},
		close() {
			this.forceClose();
		},
		forceClose() {
			if (closed) {
				return;
			}
			closed = true;
			view?.destroy();
			s.handleModalClosed();
		},
	}));
	assert.ok(session);
	return { doc, container, coordinator, session, isClosed: () => closed };
}

test('DOM 视图完整主流程：六维自选、原地输入保持节点、健康同意文案、纯文本只读源文与保存反馈', async () => {
	let resolveConfirm!: (res: SaveResult) => void;
	const { container, session } = createViewHarness({
		confirm: () =>
			new Promise<SaveResult>((res) => {
				resolveConfirm = res;
			}),
	});

	// 1. 步骤 1：展示全部 6 个维度且初始未选
	const dimBoxes = container.findAll((el) => el.getAttribute('data-profile-role') === 'dimension-checkbox');
	assert.equal(dimBoxes.length, DIMENSION_CATALOG.length);
	assert.deepEqual(
		dimBoxes.map((el) => el.getAttribute('data-dimension')),
		DIMENSION_CATALOG.map((d) => d.id),
	);
	assert.ok(dimBoxes.every((el) => el.checked === false));

	// 选择工作职业与健康状况
	const workBox = container.findOne(
		(el) => el.getAttribute('data-profile-role') === 'dimension-checkbox' && el.getAttribute('data-dimension') === 'work',
	);
	workBox.checked = true;
	workBox.dispatch('change');

	const healthBox = container.findOne(
		(el) => el.getAttribute('data-profile-role') === 'dimension-checkbox' && el.getAttribute('data-dimension') === 'health',
	);
	healthBox.checked = true;
	healthBox.dispatch('change');

	container.findOne((el) => el.getAttribute('data-action') === 'continue-to-edit').dispatch('click');

	// 2. 步骤 2：勾选字段后展开输入框，连续输入不重建 textarea 节点（保护 IME 组字焦点）
	const roleSelect = container.findOne(
		(el) => el.getAttribute('data-profile-role') === 'field-select' && el.getAttribute('data-field') === 'work.role',
	);
	roleSelect.checked = true;
	roleSelect.dispatch('change');

	const roleTextarea = container.findOne(
		(el) => el.getAttribute('data-profile-role') === 'field-input' && el.getAttribute('data-field') === 'work.role',
	);
	roleTextarea.value = '<b>测试</b> [[既有笔记]] [链接](https://example.invalid)\n```';
	roleTextarea.dispatch('input');

	// 验证同一 textarea DOM 节点未被重建
	const roleTextareaAfter = container.findOne(
		(el) => el.getAttribute('data-profile-role') === 'field-input' && el.getAttribute('data-field') === 'work.role',
	);
	assert.equal(roleTextareaAfter, roleTextarea);

	const roleInclude = container.findOne(
		(el) => el.getAttribute('data-profile-role') === 'field-include' && el.getAttribute('data-field') === 'work.role',
	);
	assert.equal(roleInclude.checked, false);
	roleInclude.checked = true;
	roleInclude.dispatch('change');

	// 健康字段：未填/未勾写入时同意框禁用；填写并勾写入后可勾选；展示独立副本提示
	const healthFieldSelect = container.findOne(
		(el) =>
			el.getAttribute('data-profile-role') === 'field-select' &&
			el.getAttribute('data-field') === 'health.accommodations',
	);
	healthFieldSelect.checked = true;
	healthFieldSelect.dispatch('change');

	const consentCheckbox = container.findOne(
		(el) =>
			el.getAttribute('data-profile-role') === 'health-consent' &&
			el.getAttribute('data-field') === 'health.accommodations',
	);
	assert.equal(consentCheckbox.disabled, true);
	assert.ok(container.textContent.includes(UI_COPY.healthConsentNotice));

	const healthTextarea = container.findOne(
		(el) =>
			el.getAttribute('data-profile-role') === 'field-input' &&
			el.getAttribute('data-field') === 'health.accommodations',
	);
	healthTextarea.value = '我希望会场有安静的休息区。';
	healthTextarea.dispatch('input');

	const healthInclude = container.findOne(
		(el) =>
			el.getAttribute('data-profile-role') === 'field-include' &&
			el.getAttribute('data-field') === 'health.accommodations',
	);
	healthInclude.checked = true;
	healthInclude.dispatch('change');
	assert.equal(consentCheckbox.disabled, false);
	assert.equal(consentCheckbox.checked, false);

	// 不勾选健康同意即预览：应显示纳入 1、健康 0、已填写但未纳入 1
	await session.goToPreview();

	// 3. 步骤 3：纯文本只读 textarea 完整回显特殊字符源文，无任何 HTML 解释
	const sourceEl = container.findOne((el) => el.getAttribute('data-profile-role') === 'preview-source');
	assert.equal(sourceEl.tagName, 'TEXTAREA');
	assert.equal(sourceEl.readOnly, true);
	assert.ok(sourceEl.value.includes('<b>测试</b> [[既有笔记]] [链接](https://example.invalid)'));
	assert.ok(!sourceEl.value.includes('安静的休息区'));
	assert.ok(container.textContent.includes('纳入 1 项，其中健康 0 项；已填写但未纳入 1 项'));
	assert.ok(container.textContent.includes(UI_COPY.resaveCopyNotice));

	// 修改文件名不重建 input 节点，且立即过期并禁用确认按钮
	const basenameInput = container.findOne((el) => el.getAttribute('data-profile-role') === 'basename-input');
	const folderSelect = container.findOne((el) => el.getAttribute('data-profile-role') === 'folder-select');
	folderSelect.value = '资料';
	folderSelect.dispatch('change');

	basenameInput.value = '个人 Profile';
	basenameInput.dispatch('input');
	assert.equal(
		container.findOne((el) => el.getAttribute('data-profile-role') === 'basename-input'),
		basenameInput,
	);
	assert.ok(container.textContent.includes(UI_COPY.previewStale));
	assert.equal(container.findOne((el) => el.getAttribute('data-action') === 'confirm-save').disabled, true);

	// 点击更新预览后可确认
	await session.requestPreview();
	const confirmBtn = container.findOne((el) => el.getAttribute('data-action') === 'confirm-save');
	assert.equal(confirmBtn.disabled, false);

	// 4. 点击确认立即进入 pending 态（显示路径、等待文案、保存按钮禁用）
	confirmBtn.dispatch('click');
	assert.ok(container.textContent.includes(UI_COPY.pendingHeading));
	assert.ok(container.textContent.includes('资料/个人 Profile.md'));
	assert.ok(container.textContent.includes(UI_COPY.pendingNotice));
	assert.equal(container.findOne((el) => el.getAttribute('data-action') === 'confirm-save').disabled, true);

	// 5. 结算为 created 后显示成功路径与旧文件/外部副本独立提示
	resolveConfirm({ kind: 'created', path: '资料/个人 Profile.md' });
	await new Promise((r) => setTimeout(r, 0));
	assert.ok(container.textContent.includes('已新建 资料/个人 Profile.md'));
	assert.ok(container.textContent.includes(UI_COPY.createdNotice));
});

test('DOM 视图异常态：全跳过空态、occupied 提示与 uncertain 提示文案准确', async () => {
	const hEmpty = createViewHarness();
	hEmpty.container.findOne((el) => el.getAttribute('data-action') === 'continue-to-edit').dispatch('click');
	assert.ok(hEmpty.container.textContent.includes(UI_COPY.emptyEligibleHeading));
	assert.equal(hEmpty.container.findAll((el) => el.getAttribute('data-action') === 'confirm-save').length, 0);

	const hOccupied = createViewHarness({
		preview: async () => 'occupied',
	});
	hOccupied.session.toggleDimension('work', true);
	hOccupied.session.continueToEdit();
	hOccupied.session.toggleField('work.role', true);
	hOccupied.session.setFieldValue('work.role', '展板');
	hOccupied.session.setFieldInclude('work.role', true);
	await hOccupied.session.goToPreview();
	assert.ok(hOccupied.container.textContent.includes('此位置已有同名项，请换名后重新预览'));
	assert.equal(hOccupied.container.findOne((el) => el.getAttribute('data-action') === 'confirm-save').disabled, true);

	const hUncertain = createViewHarness({
		confirm: async () => ({ kind: 'uncertain', path: '资料/我的介绍.md' }),
	});
	hUncertain.session.toggleDimension('work', true);
	hUncertain.session.continueToEdit();
	hUncertain.session.toggleField('work.role', true);
	hUncertain.session.setFieldValue('work.role', '展板');
	hUncertain.session.setFieldInclude('work.role', true);
	await hUncertain.session.goToPreview();
	await hUncertain.session.confirmSave();
	assert.ok(hUncertain.container.textContent.includes('资料/我的介绍.md'));
	assert.ok(hUncertain.container.textContent.includes(UI_COPY.uncertainNotice));
	assert.equal(
		hUncertain.container.findOne((el) => el.getAttribute('data-action') === 'confirm-save').disabled,
		true,
	);
});

test('PA-03: 中文输入法组字期间按 Esc 拦截关闭且保留草稿，结束组字后再按 Esc 正常关闭', async () => {
	const guard = new ImeCompositionGuard();
	let modalClosed = false;
	const tryClose = (): void => {
		if (guard.shouldSuppressClose()) {
			return;
		}
		modalClosed = true;
	};

	// 开始拼音组字
	guard.onCompositionStart();
	assert.equal(guard.isComposing, true);

	// 组字期间按 Esc：拦截冒泡、阻止关闭
	let stopped = false;
	const blocked = guard.handleKeyDown({
		key: 'Escape',
		isComposing: true,
		keyCode: 229,
		stopPropagation() {
			stopped = true;
		},
	});
	assert.equal(blocked, true);
	assert.equal(stopped, true);
	tryClose();
	assert.equal(modalClosed, false);

	// 即使宿主以 keyCode=229 但 isComposing=false 触发，仍拦截
	const blocked229 = guard.handleKeyDown({
		key: 'Escape',
		isComposing: false,
		keyCode: 229,
		stopPropagation() {},
	});
	assert.equal(blocked229, true);
	tryClose();
	assert.equal(modalClosed, false);

	// 结束组字后（等待当前微任务轮次清空）再按 Esc：放行关闭
	guard.onCompositionEnd();
	await Promise.resolve();

	let stoppedAfter = false;
	const blockedAfter = guard.handleKeyDown({
		key: 'Escape',
		isComposing: false,
		keyCode: 27,
		stopPropagation() {
			stoppedAfter = true;
		},
	});
	assert.equal(blockedAfter, false);
	assert.equal(stoppedAfter, false);
	tryClose();
	assert.equal(modalClosed, true);

	// 显式关闭按钮/卸载即使在组字中也始终放行
	guard.reset();
	modalClosed = false;
	guard.onCompositionStart();
	guard.allowExplicitClose();
	tryClose();
	assert.equal(modalClosed, true);
});
