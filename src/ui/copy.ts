// 已批准交互方案与验收判据要求的中文文案常量。
// 依据：docs/UI_PROPOSAL.md、docs/SPEC.md、docs/INTERFACES.md、docs/ACCEPTANCE.md。
import type { Issue } from '../types';
import type { FolderOption } from './ports';

export const UI_COPY = {
	modalTitle: '生成个人 Profile',

	// 步骤 1：选择维度
	selectDimensionsHeading: '选择维度',
	selectDimensionsHint: '可以只介绍一件事。',
	continueToEdit: '继续填写',

	// 步骤 2：填写字段
	editSectionPrefix: '填写 · ',
	healthDimensionHint: '健康状况（只有选择该维度才展开）',
	skipDimension: '跳过当前维度',
	skipDimensionEffect: '跳过整维会清除该维输入与授权',
	includeLabel: '写入',
	includeToggleHint: '单独关闭「写入」只从结果排除该值',
	healthConsentPrefix: '本次授权：',
	healthConsentLabel: '我同意将上面这项原文放入本次 Profile',
	healthConsentNotice:
		'授权仅用于本次文件。另存不会移除旧文件里的健康内容；可在 Obsidian 手动编辑或删除旧文件。已交给外部读取方的副本独立存在。',
	healthConsentExcludedHint: '未确认时此项从源文排除',
	healthConsentRequiresValueHint: '请先填写非空内容并勾选「写入」，再确认本次授权。',
	backToSelect: '返回选择',
	goToPreview: '选择保存位置并预览',

	// 全跳过 / 零合格项
	emptyEligibleHeading: '还没有可写入的字段',
	emptyEligibleHint: '请选择至少一个维度和字段、填写非空内容并勾选「写入」（健康字段须逐项同意）。',
	backToEdit: '返回修改',
	backToFill: '返回填写',
	exitButton: '退出',
	cancelButton: '取消',
	closeWindowButton: '关闭窗口',
	closeButton: '关闭',

	// 步骤 3：预览与保存
	previewHeading: '预览与保存',
	folderLabel: '文件夹',
	filenameLabel: '文件名',
	filenameHint: '不含扩展名（1–48 个字符），原样提交校验。',
	updatePreview: '更新预览',
	confirmCreate: '确认新建文件',
	previewLoading: '正在生成预览…',
	previewStale: '内容、授权或保存位置已变更，当前预览已过期，请点击「更新预览」。',
	previewSourceLabel: '完整 Markdown 源文（只读，可滚动，从格式版本到最后一行）',
	resaveCopyNotice: '另存会保留旧文件及外部读取方已有的副本。',

	// 等待态（pending）
	// 中性表述：该状态可能处于复检、写入中或已发出写入尚未回报，界面无法区分（F3）。
	pendingHeading: '上一次保存尚未结算',
	pendingNotice: '此次保存仍在进行中或尚未回报结果。可关闭窗口并到文件列表核对；结算前无法再次保存，长时间未结算请先核对文件，再重开 Obsidian 并填写。',

	// 成功反馈（created）
	createdPrefix: '已新建 ',
	createdNotice:
		'旧文件和已提供给外部读取方的副本独立存在。如需移除旧文件的健康内容，请在 Obsidian 手动编辑或删除。',
	createdFollowup: '另做一份时，请关闭后从命令面板新开并重新填写。',

	// 结果未知（uncertain）
	uncertainNotice: '请先在文件列表核对，再决定是否另存',
	uncertainDetail: '保存结果无法确认是否落盘，不会自动重试。确认需要另存时，请调整文件名后重新预览。',

	// 通用路径前缀
	willCreatePrefix: '将新建：',
	targetPathPrefix: '目标路径：',
	rootFolderLabel: '当前 Vault（根目录）',
	folderPrefix: '当前 Vault / ',
} as const;

export function formatFolderOptionLabel(option: FolderOption): string {
	if (option.label !== undefined && option.label.length > 0) {
		return option.label;
	}
	if (option.folderPath === '') {
		return UI_COPY.rootFolderLabel;
	}
	return `${UI_COPY.folderPrefix}${option.folderPath}`;
}

export function formatPreviewCounts(count: number, healthCount: number, excludedCount: number): string {
	return `纳入 ${count} 项，其中健康 ${healthCount} 项；已填写但未纳入 ${excludedCount} 项`;
}

export function formatExcludedNotice(excludedCount: number): string {
	return `已填写但未纳入 ${excludedCount} 项`;
}

export function describeIssue(issue: Issue, excludedCount = 0): string {
	switch (issue) {
		case 'empty':
			return excludedCount > 0
				? `${UI_COPY.emptyEligibleHeading}（${formatExcludedNotice(excludedCount)}）`
				: UI_COPY.emptyEligibleHeading;
		case 'invalid':
			return '目标路径或文件名不合规，请修改文件名或重新选择文件夹后重新预览。';
		case 'unavailable':
			return '所选文件夹不可用或已变更，请重新选择文件夹并重新预览。';
		case 'occupied':
			return '此位置已有同名项，请换名后重新预览';
		case 'busy':
			return '已有确认正在进行中，未结算前无法再次保存。';
		case 'stale':
			return '预览已过期，请重新预览后再确认。';
	}
}
