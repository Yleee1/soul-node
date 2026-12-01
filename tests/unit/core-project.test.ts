// 草稿投影纯函数测试。期望值抄自 docs/INTERFACES.md「project」与 docs/ACCEPTANCE.md PA-02、PA-04、PA-05。
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { countDraft, isBlankValue, project } from '../../src/core';
import type { DimensionId, Draft, FieldInput, FieldKey } from '../../src/types';

function draftOf(
	dimensions: DimensionId[],
	fields: Array<[FieldKey, Partial<FieldInput> & { value: string }]>,
	revision = 1,
): Draft {
	return {
		revision,
		dimensions: new Set(dimensions),
		fields: new Map(
			fields.map(([key, input]) => [
				key,
				{ selected: true, include: true, valueRevision: 1, ...input } as FieldInput,
			]),
		),
	};
}

test('投影按目录顺序输出，与 Map 插入顺序无关', () => {
	const draft = draftOf(
		['preferences', 'work'],
		[
			['preferences.routines', { value: '午后散步。' }],
			['work.role', { value: '我在纸舟工作室设计展板。' }],
		],
	);
	assert.deepEqual(project(draft), [
		{ key: 'work.role', value: '我在纸舟工作室设计展板。' },
		{ key: 'preferences.routines', value: '午后散步。' },
	]);
});

test('投影排除未选维度、未选字段、未勾写入与全空白值', () => {
	const draft = draftOf(
		['work'],
		[
			['work.role', { value: '有效' }],
			['work.field', { value: '未写入', include: false }],
			['work.project', { value: ' \t\n ' }],
			['interests.topics', { value: '未展开维度' }],
		],
	);
	assert.deepEqual(project(draft), [{ key: 'work.role', value: '有效' }]);
});

test('投影保留原文的前后空格与换行，不修剪', () => {
	const draft = draftOf(['basic'], [['basic.intro', { value: '  第一行\n第二行  ' }]]);
	assert.deepEqual(project(draft), [{ key: 'basic.intro', value: '  第一行\n第二行  ' }]);
});

test('健康字段仅当 healthConsentRevision 等于 valueRevision 时纳入', () => {
	const base = { value: '虚构限制', include: true, valueRevision: 3 };
	assert.deepEqual(project(draftOf(['health'], [['health.limits', base]])), []);
	assert.deepEqual(project(draftOf(['health'], [['health.limits', { ...base, healthConsentRevision: 2 }]])), []);
	assert.deepEqual(project(draftOf(['health'], [['health.limits', { ...base, healthConsentRevision: 3 }]])), [
		{ key: 'health.limits', value: '虚构限制' },
	]);
});

test('isBlankValue：空字符串与仅空白为空，含字符的值为非空', () => {
	assert.equal(isBlankValue(''), true);
	assert.equal(isBlankValue(' \t\r\n　'), true);
	assert.equal(isBlankValue(' a '), false);
});

test('countDraft：纳入、健康纳入与未纳入计数；纯空白不计入未纳入', () => {
	const draft = draftOf(
		['work', 'health'],
		[
			['work.role', { value: '有效' }],
			['work.field', { value: '未写入', include: false }],
			['work.project', { value: '   ' }],
			['health.limits', { value: '虚构限制', include: true, valueRevision: 2 }],
			['health.description', { value: '虚构描述', include: true, valueRevision: 4, healthConsentRevision: 4 }],
		],
	);
	assert.deepEqual(countDraft(draft), { count: 2, healthCount: 1, excludedCount: 2 });
});

test('countDraft：未展开维度中的字段不计入未纳入数', () => {
	const draft = draftOf(['work'], [['interests.topics', { value: '隐藏' }]]);
	assert.deepEqual(countDraft(draft), { count: 0, healthCount: 0, excludedCount: 0 });
});
