// 纯 DOM 视图渲染器（无 obsidian 运行时依赖，全部使用 textContent / value，零 innerHTML）。
// 负责呈现六维选择、字段填写与逐项健康同意、预览与保存、等待态、成功与错误反馈，
// 并在输入文本或文件名时原地更新状态以保持光标与中文输入法组字不中断。
import {
	DIMENSION_CATALOG,
	FIELD_CATALOG,
	PROFILE_FILE_EXTENSION,
	type DimensionId,
	type FieldDefinition,
	type FieldKey,
} from '../types';
import { isBlankValue, type ProfileUiSessionController } from './controller';
import {
	UI_COPY,
	describeIssue,
	formatExcludedNotice,
	formatFolderOptionLabel,
	formatPreviewCounts,
} from './copy';
import type { ProfileUiState } from './ports';

const FIELDS_BY_DIMENSION = new Map<DimensionId, readonly FieldDefinition[]>();
for (const field of FIELD_CATALOG) {
	const list = FIELDS_BY_DIMENSION.get(field.dimension) ?? [];
	FIELDS_BY_DIMENSION.set(field.dimension, [...list, field]);
}

interface EditFieldDomRefs {
	textarea: HTMLTextAreaElement;
	includeCheckbox: HTMLInputElement;
	consentCheckbox?: HTMLInputElement;
	consentStatusEl?: HTMLElement;
}

interface PreviewDomRefs {
	foldersSignature: string;
	folderSelect: HTMLSelectElement;
	basenameInput: HTMLInputElement;
	refreshButton: HTMLButtonElement;
	bodyEl: HTMLElement;
	footerEl: HTMLElement;
}

function clearElement(el: HTMLElement): void {
	while (el.firstChild !== null) {
		el.removeChild(el.firstChild);
	}
}

export class ProfileModalView {
	private readonly containerEl: HTMLElement;
	private readonly doc: Document;
	private readonly session: ProfileUiSessionController;
	private unsubscribe: (() => void) | null = null;
	private destroyed = false;

	private currentStructureKey = '';
	private editFieldRefs = new Map<FieldKey, EditFieldDomRefs>();
	private editCountsEl: HTMLElement | null = null;
	private previewRefs: PreviewDomRefs | null = null;

	constructor(containerEl: HTMLElement, session: ProfileUiSessionController) {
		this.containerEl = containerEl;
		this.doc = containerEl.ownerDocument;
		this.session = session;
		this.unsubscribe = this.session.subscribe((state) => this.render(state));
		this.render(this.session.getState());
	}

	destroy(): void {
		if (this.destroyed) {
			return;
		}
		this.destroyed = true;
		if (this.unsubscribe !== null) {
			this.unsubscribe();
			this.unsubscribe = null;
		}
		this.editFieldRefs.clear();
		this.editCountsEl = null;
		this.previewRefs = null;
		this.currentStructureKey = '';
		clearElement(this.containerEl);
	}

	private createEl<K extends keyof HTMLElementTagNameMap>(
		tag: K,
		className?: string,
		text?: string,
	): HTMLElementTagNameMap[K] {
		const el = this.doc.createElement(tag);
		if (className) {
			el.className = className;
		}
		if (text !== undefined) {
			el.textContent = text;
		}
		return el;
	}

	render(state: ProfileUiState): void {
		if (this.destroyed || state.closed) {
			return;
		}

		switch (state.step) {
			case 'select-dimensions':
				this.renderSelectDimensions(state);
				break;
			case 'edit-fields':
				this.renderEditFields(state);
				break;
			case 'preview':
				this.renderPreview(state);
				break;
			case 'pending':
				this.renderPending(state);
				break;
			case 'created':
				this.renderCreated(state);
				break;
		}
	}

	// ---- 步骤 1：选择维度 ----

	private renderSelectDimensions(state: ProfileUiState): void {
		this.resetIncrementalRefs();
		clearElement(this.containerEl);

		const root = this.createEl('div', 'pg-step pg-step-dimensions');
		root.setAttribute('data-profile-step', 'select-dimensions');

		const heading = this.createEl('h3', 'pg-heading', UI_COPY.selectDimensionsHeading);
		root.appendChild(heading);

		const grid = this.createEl('div', 'pg-dimension-grid');
		for (const dim of DIMENSION_CATALOG) {
			const label = this.createEl('label', 'pg-dimension-option');
			label.setAttribute('data-dimension', dim.id);

			const checkbox = this.createEl('input', 'pg-checkbox');
			checkbox.type = 'checkbox';
			checkbox.checked = state.draft.dimensions.has(dim.id);
			checkbox.setAttribute('data-profile-role', 'dimension-checkbox');
			checkbox.setAttribute('data-dimension', dim.id);
			checkbox.addEventListener('change', () => {
				this.session.toggleDimension(dim.id, checkbox.checked);
			});

			const textSpan = this.createEl('span', 'pg-dimension-label', dim.label);
			label.appendChild(checkbox);
			label.appendChild(textSpan);
			grid.appendChild(label);
		}
		root.appendChild(grid);

		const hint = this.createEl('p', 'pg-hint', UI_COPY.selectDimensionsHint);
		root.appendChild(hint);

		const footer = this.createEl('div', 'pg-footer');
		const continueBtn = this.createEl('button', 'pg-btn pg-btn-primary mod-cta', UI_COPY.continueToEdit);
		continueBtn.type = 'button';
		continueBtn.setAttribute('data-action', 'continue-to-edit');
		continueBtn.addEventListener('click', () => {
			this.session.continueToEdit();
		});

		const cancelBtn = this.createEl('button', 'pg-btn', UI_COPY.cancelButton);
		cancelBtn.type = 'button';
		cancelBtn.setAttribute('data-action', 'cancel');
		cancelBtn.addEventListener('click', () => {
			this.session.requestClose();
		});

		footer.appendChild(continueBtn);
		footer.appendChild(cancelBtn);
		root.appendChild(footer);

		this.containerEl.appendChild(root);
	}

	// ---- 步骤 2：填写字段 ----

	private buildEditStructureKey(state: ProfileUiState): string {
		if (state.allSkipped || state.draft.dimensions.size === 0) {
			return 'edit-fields:all-skipped';
		}
		const dims = DIMENSION_CATALOG.filter((d) => state.draft.dimensions.has(d.id)).map((d) => d.id);
		const selectedFields = FIELD_CATALOG.filter(
			(f) => state.draft.dimensions.has(f.dimension) && state.draft.fields.get(f.key)?.selected === true,
		).map((f) => f.key);
		return `edit-fields:${dims.join(',')}|${selectedFields.join(',')}`;
	}

	private renderEditFields(state: ProfileUiState): void {
		const structureKey = this.buildEditStructureKey(state);
		if (structureKey === 'edit-fields:all-skipped') {
			this.renderAllSkipped();
			return;
		}

		if (this.currentStructureKey === structureKey && this.editFieldRefs.size >= 0 && this.editCountsEl !== null) {
			this.patchEditFieldsInPlace(state);
			return;
		}

		this.resetIncrementalRefs();
		this.currentStructureKey = structureKey;
		clearElement(this.containerEl);

		const root = this.createEl('div', 'pg-step pg-step-edit');
		root.setAttribute('data-profile-step', 'edit-fields');

		const countsEl = this.createEl(
			'div',
			'pg-counts-bar',
			formatPreviewCounts(state.counts.count, state.counts.healthCount, state.counts.excludedCount),
		);
		countsEl.setAttribute('data-profile-role', 'draft-counts');
		this.editCountsEl = countsEl;
		root.appendChild(countsEl);

		root.appendChild(this.createEl('p', 'pg-hint', UI_COPY.includeToggleHint));

		for (const dim of DIMENSION_CATALOG) {
			if (!state.draft.dimensions.has(dim.id)) {
				continue;
			}
			const section = this.createEl('section', 'pg-dimension-section');
			section.setAttribute('data-dimension-section', dim.id);

			const sectionHeader = this.createEl('div', 'pg-section-header');
			const titleText =
				dim.id === 'health' ? UI_COPY.healthDimensionHint : `${UI_COPY.editSectionPrefix}${dim.label}`;
			const titleEl = this.createEl('h4', 'pg-section-title', titleText);
			sectionHeader.appendChild(titleEl);

			const skipWrap = this.createEl('div', 'pg-skip-wrap');
			const skipBtn = this.createEl('button', 'pg-btn pg-btn-subtle', UI_COPY.skipDimension);
			skipBtn.type = 'button';
			skipBtn.setAttribute('data-action', 'skip-dimension');
			skipBtn.setAttribute('data-dimension', dim.id);
			skipBtn.addEventListener('click', () => {
				this.session.skipDimension(dim.id);
			});
			const skipNote = this.createEl('span', 'pg-skip-note', UI_COPY.skipDimensionEffect);
			skipWrap.appendChild(skipBtn);
			skipWrap.appendChild(skipNote);
			sectionHeader.appendChild(skipWrap);
			section.appendChild(sectionHeader);

			const dimFields = FIELDS_BY_DIMENSION.get(dim.id) ?? [];
			const fieldList = this.createEl('div', 'pg-field-list');
			for (const field of dimFields) {
				const input = state.draft.fields.get(field.key);
				const isSelected = input?.selected === true;

				const card = this.createEl('div', isSelected ? 'pg-field-card is-selected' : 'pg-field-card');
				card.setAttribute('data-field-card', field.key);

				const topRow = this.createEl('div', 'pg-field-top');
				const selectLabel = this.createEl('label', 'pg-field-select-label');
				const selectCheckbox = this.createEl('input', 'pg-checkbox');
				selectCheckbox.type = 'checkbox';
				selectCheckbox.checked = isSelected;
				selectCheckbox.setAttribute('data-profile-role', 'field-select');
				selectCheckbox.setAttribute('data-field', field.key);
				selectCheckbox.addEventListener('change', () => {
					this.session.toggleField(field.key, selectCheckbox.checked);
				});
				selectLabel.appendChild(selectCheckbox);
				selectLabel.appendChild(this.createEl('span', 'pg-field-label', field.label));
				topRow.appendChild(selectLabel);
				card.appendChild(topRow);

				if (isSelected && input !== undefined) {
					const body = this.createEl('div', 'pg-field-body');

					const inputRow = this.createEl('div', 'pg-field-input-row');
					const textarea = this.createEl('textarea', 'pg-textarea');
					textarea.rows = 2;
					textarea.value = input.value;
					textarea.setAttribute('aria-label', field.label);
					textarea.setAttribute('data-profile-role', 'field-input');
					textarea.setAttribute('data-field', field.key);
					textarea.addEventListener('input', () => {
						this.session.setFieldValue(field.key, textarea.value);
					});
					inputRow.appendChild(textarea);

					const includeLabel = this.createEl('label', 'pg-include-label');
					const includeCheckbox = this.createEl('input', 'pg-checkbox');
					includeCheckbox.type = 'checkbox';
					includeCheckbox.checked = input.include;
					includeCheckbox.setAttribute('data-profile-role', 'field-include');
					includeCheckbox.setAttribute('data-field', field.key);
					includeCheckbox.addEventListener('change', () => {
						this.session.setFieldInclude(field.key, includeCheckbox.checked);
					});
					includeLabel.appendChild(includeCheckbox);
					includeLabel.appendChild(this.createEl('span', '', UI_COPY.includeLabel));
					inputRow.appendChild(includeLabel);

					body.appendChild(inputRow);

					const refs: EditFieldDomRefs = {
						textarea,
						includeCheckbox,
					};

					if (field.health) {
						const consentBox = this.createEl('div', 'pg-health-consent-box');
						consentBox.setAttribute('data-profile-role', 'health-consent-box');
						consentBox.setAttribute('data-field', field.key);

						const consentLabel = this.createEl('label', 'pg-health-consent-label');
						consentLabel.appendChild(this.createEl('span', 'pg-health-consent-prefix', UI_COPY.healthConsentPrefix));

						const consentCheckbox = this.createEl('input', 'pg-checkbox');
						consentCheckbox.type = 'checkbox';
						consentCheckbox.setAttribute('data-profile-role', 'health-consent');
						consentCheckbox.setAttribute('data-field', field.key);
						const canConsent = input.include && !isBlankValue(input.value);
						const isConsented = canConsent && input.healthConsentRevision === input.valueRevision;
						consentCheckbox.disabled = !canConsent;
						consentCheckbox.checked = isConsented;
						consentCheckbox.addEventListener('change', () => {
							this.session.setHealthConsent(field.key, consentCheckbox.checked);
						});

						consentLabel.appendChild(consentCheckbox);
						consentLabel.appendChild(this.createEl('span', '', UI_COPY.healthConsentLabel));
						consentBox.appendChild(consentLabel);

						const statusEl = this.createEl(
							'div',
							'pg-health-consent-status',
							this.formatHealthConsentStatus(canConsent, isConsented),
						);
						statusEl.setAttribute('data-profile-role', 'health-consent-status');
						statusEl.setAttribute('data-field', field.key);
						consentBox.appendChild(statusEl);

						const noticeEl = this.createEl('p', 'pg-health-notice', UI_COPY.healthConsentNotice);
						consentBox.appendChild(noticeEl);

						body.appendChild(consentBox);
						refs.consentCheckbox = consentCheckbox;
						refs.consentStatusEl = statusEl;
					}

					this.editFieldRefs.set(field.key, refs);
					card.appendChild(body);
				}

				fieldList.appendChild(card);
			}
			section.appendChild(fieldList);
			root.appendChild(section);
		}

		const footer = this.createEl('div', 'pg-footer');
		const backBtn = this.createEl('button', 'pg-btn', UI_COPY.backToSelect);
		backBtn.type = 'button';
		backBtn.setAttribute('data-action', 'back-to-select');
		backBtn.addEventListener('click', () => {
			this.session.backToSelectDimensions();
		});

		const previewBtn = this.createEl('button', 'pg-btn pg-btn-primary mod-cta', UI_COPY.goToPreview);
		previewBtn.type = 'button';
		previewBtn.setAttribute('data-action', 'go-to-preview');
		previewBtn.addEventListener('click', () => {
			void this.session.goToPreview();
		});

		const cancelBtn = this.createEl('button', 'pg-btn', UI_COPY.cancelButton);
		cancelBtn.type = 'button';
		cancelBtn.setAttribute('data-action', 'cancel');
		cancelBtn.addEventListener('click', () => {
			this.session.requestClose();
		});

		footer.appendChild(backBtn);
		footer.appendChild(previewBtn);
		footer.appendChild(cancelBtn);
		root.appendChild(footer);

		this.containerEl.appendChild(root);
	}

	private patchEditFieldsInPlace(state: ProfileUiState): void {
		if (this.editCountsEl !== null) {
			this.editCountsEl.textContent = formatPreviewCounts(
				state.counts.count,
				state.counts.healthCount,
				state.counts.excludedCount,
			);
		}
		for (const [key, refs] of this.editFieldRefs.entries()) {
			const input = state.draft.fields.get(key);
			if (!input) {
				continue;
			}
			if (refs.textarea.value !== input.value) {
				refs.textarea.value = input.value;
			}
			refs.includeCheckbox.checked = input.include;
			if (refs.consentCheckbox !== undefined && refs.consentStatusEl !== undefined) {
				const canConsent = input.include && !isBlankValue(input.value);
				const isConsented = canConsent && input.healthConsentRevision === input.valueRevision;
				refs.consentCheckbox.disabled = !canConsent;
				refs.consentCheckbox.checked = isConsented;
				refs.consentStatusEl.textContent = this.formatHealthConsentStatus(canConsent, isConsented);
			}
		}
	}

	private formatHealthConsentStatus(canConsent: boolean, isConsented: boolean): string {
		if (isConsented) {
			return '已确认将当前原文纳入本次 Profile（修改内容或取消写入将自动撤销）';
		}
		if (!canConsent) {
			return `${UI_COPY.healthConsentExcludedHint} · ${UI_COPY.healthConsentRequiresValueHint}`;
		}
		return UI_COPY.healthConsentExcludedHint;
	}

	private renderAllSkipped(): void {
		this.resetIncrementalRefs();
		this.currentStructureKey = 'edit-fields:all-skipped';
		clearElement(this.containerEl);

		const root = this.createEl('div', 'pg-step pg-step-empty');
		root.setAttribute('data-profile-step', 'all-skipped');

		const notice = this.createEl('div', 'pg-callout pg-callout-warning');
		notice.appendChild(this.createEl('strong', 'pg-callout-title', UI_COPY.emptyEligibleHeading));
		notice.appendChild(this.createEl('p', 'pg-callout-text', UI_COPY.emptyEligibleHint));
		root.appendChild(notice);

		const footer = this.createEl('div', 'pg-footer');
		const backBtn = this.createEl('button', 'pg-btn pg-btn-primary mod-cta', UI_COPY.backToFill);
		backBtn.type = 'button';
		backBtn.setAttribute('data-action', 'back-to-select');
		backBtn.addEventListener('click', () => {
			this.session.backToSelectDimensions();
		});

		const exitBtn = this.createEl('button', 'pg-btn', UI_COPY.exitButton);
		exitBtn.type = 'button';
		exitBtn.setAttribute('data-action', 'exit');
		exitBtn.addEventListener('click', () => {
			this.session.requestClose();
		});

		footer.appendChild(backBtn);
		footer.appendChild(exitBtn);
		root.appendChild(footer);

		this.containerEl.appendChild(root);
	}

	// ---- 步骤 3：预览与保存 ----

	private renderPreview(state: ProfileUiState): void {
		const hasSelectedInFolders = state.folders.some(
			(f) => f.folderPath === state.target.folderPath,
		);
		const missingSelectedKey =
			state.foldersLoaded && !hasSelectedInFolders ? state.target.folderPath : '';
		const foldersSignature =
			state.folders.map((f) => `${f.folderPath}\0${f.label ?? ''}`).join('\n') +
			`\0missing:${missingSelectedKey}`;
		const reuseShell =
			this.currentStructureKey === 'preview' &&
			this.previewRefs !== null &&
			this.previewRefs.foldersSignature === foldersSignature;

		if (!reuseShell) {
			this.resetIncrementalRefs();
			this.currentStructureKey = 'preview';
			clearElement(this.containerEl);

			const root = this.createEl('div', 'pg-step pg-step-preview');
			root.setAttribute('data-profile-step', 'preview');

			root.appendChild(this.createEl('h3', 'pg-heading', UI_COPY.previewHeading));

			const targetBar = this.createEl('div', 'pg-target-bar');

			const folderGroup = this.createEl('label', 'pg-target-group');
			folderGroup.appendChild(this.createEl('span', 'pg-target-label', UI_COPY.folderLabel));
			const folderSelect = this.createEl('select', 'pg-select');
			folderSelect.setAttribute('data-profile-role', 'folder-select');

			const options =
				state.folders.length > 0 ? state.folders : [{ folderPath: '' }];
			for (const opt of options) {
				const optionEl = this.createEl('option', '', formatFolderOptionLabel(opt));
				optionEl.value = opt.folderPath;
				folderSelect.appendChild(optionEl);
			}
			if (missingSelectedKey !== '') {
				const missingOption = this.createEl(
					'option',
					'',
					`${UI_COPY.folderPrefix}${missingSelectedKey}（当前不可用，请重选）`,
				);
				missingOption.value = missingSelectedKey;
				missingOption.disabled = true;
				folderSelect.appendChild(missingOption);
			}
			folderSelect.value = state.target.folderPath;
			folderSelect.addEventListener('change', () => {
				this.session.setTargetFolder(folderSelect.value);
			});
			folderGroup.appendChild(folderSelect);
			targetBar.appendChild(folderGroup);

			const nameGroup = this.createEl('label', 'pg-target-group pg-target-name-group');
			nameGroup.appendChild(this.createEl('span', 'pg-target-label', UI_COPY.filenameLabel));
			const nameInputWrap = this.createEl('div', 'pg-filename-wrap');
			const basenameInput = this.createEl('input', 'pg-input');
			basenameInput.type = 'text';
			basenameInput.value = state.target.basename;
			basenameInput.setAttribute('data-profile-role', 'basename-input');
			basenameInput.addEventListener('input', () => {
				this.session.setTargetBasename(basenameInput.value);
			});
			nameInputWrap.appendChild(basenameInput);
			nameInputWrap.appendChild(this.createEl('span', 'pg-ext-suffix', PROFILE_FILE_EXTENSION));
			nameGroup.appendChild(nameInputWrap);
			targetBar.appendChild(nameGroup);

			const refreshButton = this.createEl('button', 'pg-btn', UI_COPY.updatePreview);
			refreshButton.type = 'button';
			refreshButton.setAttribute('data-action', 'update-preview');
			refreshButton.addEventListener('click', () => {
				void this.session.requestPreview();
			});
			targetBar.appendChild(refreshButton);

			root.appendChild(targetBar);
			root.appendChild(this.createEl('p', 'pg-hint pg-filename-hint', UI_COPY.filenameHint));

			const bodyEl = this.createEl('div', 'pg-preview-body');
			bodyEl.setAttribute('data-profile-role', 'preview-body');
			root.appendChild(bodyEl);

			const footerEl = this.createEl('div', 'pg-footer');
			root.appendChild(footerEl);

			this.containerEl.appendChild(root);
			this.previewRefs = {
				foldersSignature,
				folderSelect,
				basenameInput,
				refreshButton,
				bodyEl,
				footerEl,
			};
		}

		const refs = this.previewRefs;
		if (refs === null) {
			return;
		}

		if (refs.folderSelect.value !== state.target.folderPath) {
			refs.folderSelect.value = state.target.folderPath;
		}
		if (refs.basenameInput.value !== state.target.basename) {
			refs.basenameInput.value = state.target.basename;
		}
		refs.refreshButton.disabled = state.previewStatus === 'loading';

		this.renderPreviewBodyAndFooter(state, refs.bodyEl, refs.footerEl);
	}

	private renderPreviewBodyAndFooter(
		state: ProfileUiState,
		bodyEl: HTMLElement,
		footerEl: HTMLElement,
	): void {
		clearElement(bodyEl);
		clearElement(footerEl);

		if (state.uncertain !== null) {
			const callout = this.createEl('div', 'pg-callout pg-callout-error');
			callout.setAttribute('data-profile-role', 'uncertain-feedback');
			callout.appendChild(
				this.createEl('strong', 'pg-callout-title', UI_COPY.uncertainNotice),
			);
			callout.appendChild(
				this.createEl('p', 'pg-callout-path', `${UI_COPY.targetPathPrefix}${state.uncertain.path}`),
			);
			callout.appendChild(this.createEl('p', 'pg-callout-text', UI_COPY.uncertainDetail));
			bodyEl.appendChild(callout);
		}

		if (state.previewStatus === 'loading') {
			const loading = this.createEl('div', 'pg-callout pg-callout-info', UI_COPY.previewLoading);
			loading.setAttribute('data-profile-role', 'preview-loading');
			bodyEl.appendChild(loading);
		} else if (state.previewStatus === 'stale') {
			const stale = this.createEl('div', 'pg-callout pg-callout-warning', UI_COPY.previewStale);
			stale.setAttribute('data-profile-role', 'preview-stale');
			bodyEl.appendChild(stale);
		} else if (state.previewStatus === 'issue' && state.previewIssue !== null) {
			const issueBox = this.createEl('div', 'pg-callout pg-callout-error');
			issueBox.setAttribute('data-profile-role', 'preview-issue');
			issueBox.setAttribute('data-issue', state.previewIssue);
			issueBox.appendChild(
				this.createEl(
					'strong',
					'pg-callout-title',
					describeIssue(state.previewIssue, state.counts.excludedCount),
				),
			);
			if (state.previewIssue === 'empty' && state.counts.excludedCount > 0) {
				issueBox.appendChild(
					this.createEl('p', 'pg-callout-text', formatExcludedNotice(state.counts.excludedCount)),
				);
			}
			bodyEl.appendChild(issueBox);
		} else if (state.previewStatus === 'ready' && state.snapshot !== null) {
			const meta = this.createEl('div', 'pg-preview-meta');
			const pathEl = this.createEl(
				'div',
				'pg-preview-path',
				`${UI_COPY.willCreatePrefix}${state.snapshot.path}`,
			);
			pathEl.setAttribute('data-profile-role', 'preview-path');
			meta.appendChild(pathEl);

			const countsEl = this.createEl(
				'div',
				'pg-preview-counts',
				formatPreviewCounts(
					state.snapshot.count,
					state.snapshot.healthCount,
					state.snapshot.excludedCount,
				),
			);
			countsEl.setAttribute('data-profile-role', 'preview-counts');
			meta.appendChild(countsEl);
			bodyEl.appendChild(meta);

			const sourceLabel = this.createEl('label', 'pg-source-label', UI_COPY.previewSourceLabel);
			bodyEl.appendChild(sourceLabel);

			// 只读纯文本控件回显完整 Markdown 源文，避免特殊字符、HTML 或双链触发任何渲染/动作
			const sourceTextarea = this.createEl('textarea', 'pg-preview-source');
			sourceTextarea.readOnly = true;
			sourceTextarea.spellcheck = false;
			sourceTextarea.rows = 14;
			sourceTextarea.value = state.snapshot.source;
			sourceTextarea.setAttribute('aria-label', UI_COPY.previewSourceLabel);
			sourceTextarea.setAttribute('data-profile-role', 'preview-source');
			bodyEl.appendChild(sourceTextarea);

			const resaveNotice = this.createEl('p', 'pg-hint pg-resave-notice', UI_COPY.resaveCopyNotice);
			bodyEl.appendChild(resaveNotice);
		}

		const isEmptyIssue = state.previewStatus === 'issue' && state.previewIssue === 'empty';
		const backBtn = this.createEl(
			'button',
			'pg-btn',
			isEmptyIssue ? UI_COPY.backToFill : UI_COPY.backToEdit,
		);
		backBtn.type = 'button';
		backBtn.setAttribute('data-action', 'back-to-edit');
		backBtn.addEventListener('click', () => {
			this.session.backToEditFields();
		});

		const canConfirm =
			state.previewStatus === 'ready' &&
			state.snapshot !== null &&
			state.snapshot.revision === state.draft.revision;
		const confirmBtn = this.createEl('button', 'pg-btn pg-btn-primary mod-cta', UI_COPY.confirmCreate);
		confirmBtn.type = 'button';
		confirmBtn.disabled = !canConfirm;
		confirmBtn.setAttribute('data-action', 'confirm-save');
		confirmBtn.addEventListener('click', () => {
			void this.session.confirmSave();
		});

		const cancelBtn = this.createEl(
			'button',
			'pg-btn',
			isEmptyIssue ? UI_COPY.exitButton : UI_COPY.cancelButton,
		);
		cancelBtn.type = 'button';
		cancelBtn.setAttribute('data-action', isEmptyIssue ? 'exit' : 'cancel');
		cancelBtn.addEventListener('click', () => {
			this.session.requestClose();
		});

		footerEl.appendChild(backBtn);
		footerEl.appendChild(confirmBtn);
		footerEl.appendChild(cancelBtn);
	}

	// ---- 等待态（pending）及重开等待态结算结果 ----

	private renderPending(state: ProfileUiState): void {
		this.resetIncrementalRefs();
		clearElement(this.containerEl);

		const root = this.createEl('div', 'pg-step pg-step-pending');
		root.setAttribute('data-profile-step', 'pending');

		if (state.pendingSave !== null) {
			const callout = this.createEl('div', 'pg-callout pg-callout-info');
			callout.setAttribute('data-profile-role', 'pending-feedback');
			callout.appendChild(this.createEl('strong', 'pg-callout-title', UI_COPY.pendingHeading));
			callout.appendChild(
				this.createEl('p', 'pg-callout-path', `${UI_COPY.targetPathPrefix}${state.pendingSave.path}`),
			);
			callout.appendChild(this.createEl('p', 'pg-callout-text', UI_COPY.pendingNotice));
			root.appendChild(callout);
		} else if (state.uncertain !== null) {
			const callout = this.createEl('div', 'pg-callout pg-callout-error');
			callout.setAttribute('data-profile-role', 'uncertain-feedback');
			callout.appendChild(this.createEl('strong', 'pg-callout-title', UI_COPY.uncertainNotice));
			callout.appendChild(
				this.createEl('p', 'pg-callout-path', `${UI_COPY.targetPathPrefix}${state.uncertain.path}`),
			);
			callout.appendChild(this.createEl('p', 'pg-callout-text', UI_COPY.uncertainDetail));
			root.appendChild(callout);
		} else if (state.previewIssue !== null) {
			const callout = this.createEl('div', 'pg-callout pg-callout-error');
			callout.setAttribute('data-profile-role', 'preview-issue');
			callout.setAttribute('data-issue', state.previewIssue);
			callout.appendChild(
				this.createEl('strong', 'pg-callout-title', describeIssue(state.previewIssue)),
			);
			callout.appendChild(this.createEl('p', 'pg-callout-text', UI_COPY.createdFollowup));
			root.appendChild(callout);
		}

		const footer = this.createEl('div', 'pg-footer');
		const disabledConfirm = this.createEl('button', 'pg-btn pg-btn-primary', UI_COPY.confirmCreate);
		disabledConfirm.type = 'button';
		disabledConfirm.disabled = true;
		disabledConfirm.setAttribute('data-action', 'confirm-save');

		const closeBtn = this.createEl('button', 'pg-btn', UI_COPY.closeWindowButton);
		closeBtn.type = 'button';
		closeBtn.setAttribute('data-action', 'close');
		closeBtn.addEventListener('click', () => {
			this.session.requestClose();
		});

		footer.appendChild(disabledConfirm);
		footer.appendChild(closeBtn);
		root.appendChild(footer);

		this.containerEl.appendChild(root);
	}

	// ---- 保存成功反馈（created） ----

	private renderCreated(state: ProfileUiState): void {
		this.resetIncrementalRefs();
		clearElement(this.containerEl);

		const root = this.createEl('div', 'pg-step pg-step-created');
		root.setAttribute('data-profile-step', 'created');

		const callout = this.createEl('div', 'pg-callout pg-callout-success');
		callout.setAttribute('data-profile-role', 'created-feedback');
		const pathText = state.created?.path ?? '';
		callout.appendChild(
			this.createEl('strong', 'pg-callout-title', `${UI_COPY.createdPrefix}${pathText}`),
		);
		callout.appendChild(this.createEl('p', 'pg-callout-text', UI_COPY.createdNotice));
		callout.appendChild(this.createEl('p', 'pg-hint', UI_COPY.createdFollowup));
		root.appendChild(callout);

		const footer = this.createEl('div', 'pg-footer');
		const closeBtn = this.createEl('button', 'pg-btn pg-btn-primary mod-cta', UI_COPY.closeButton);
		closeBtn.type = 'button';
		closeBtn.setAttribute('data-action', 'close');
		closeBtn.addEventListener('click', () => {
			this.session.requestClose();
		});
		footer.appendChild(closeBtn);
		root.appendChild(footer);

		this.containerEl.appendChild(root);
	}

	private resetIncrementalRefs(): void {
		this.currentStructureKey = '';
		this.editFieldRefs.clear();
		this.editCountsEl = null;
		this.previewRefs = null;
	}
}
