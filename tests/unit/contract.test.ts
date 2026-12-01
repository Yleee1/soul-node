// 共享契约的单元测试。期望值逐项抄自 docs/DEVELOPMENT_REQUIREMENTS.md 字段表与 docs/INTERFACES.md，
// 而非从 src/types 反推，以免目录与自身同时出错仍能通过。
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
	DIMENSION_CATALOG,
	FIELD_CATALOG,
	PROFILE_SCHEMA_VERSION,
	PROFILE_TITLE,
	PROFILE_SOURCE_NOTICE,
	SUMMARY_SOURCE_ORDER,
	DEFAULT_BASENAME,
	PROFILE_FILE_EXTENSION,
	type Draft,
	type FieldKey,
	type SaveResult,
	type Issue,
} from '../../src/types';

const EXPECTED_DIMENSIONS = [
	['basic', '基础与身份'],
	['health', '健康状况'],
	['study', '学业'],
	['work', '工作职业'],
	['interests', '兴趣爱好'],
	['preferences', '偏好与习惯'],
] as const;

const EXPECTED_FIELDS = [
	['basic.name', 'basic', '称呼', false],
	['basic.intro', 'basic', '身份背景', false],
	['basic.languages', 'basic', '常用语言', false],
	['health.description', 'health', '身体状况自述', true],
	['health.accommodations', 'health', '日常便利需求', true],
	['health.limits', 'health', '希望留意的限制', true],
	['study.stage', 'study', '学习阶段', false],
	['study.topic', 'study', '研究或学习主题', false],
	['study.goal', 'study', '当前目标', false],
	['work.role', 'work', '职业与职责', false],
	['work.field', 'work', '工作领域', false],
	['work.project', 'work', '当前项目', false],
	['interests.activities', 'interests', '喜欢的活动', false],
	['interests.topics', 'interests', '关注的话题', false],
	['interests.explore', 'interests', '想尝试的事', false],
	['preferences.communication', 'preferences', '沟通偏好', false],
	['preferences.routines', 'preferences', '日常习惯', false],
	['preferences.avoid', 'preferences', '希望避免的事', false],
] as const;

test('维度目录与输出顺序与规格一致', () => {
	assert.deepEqual(
		DIMENSION_CATALOG.map((d) => [d.id, d.label]),
		EXPECTED_DIMENSIONS.map((d) => [d[0], d[1]]),
	);
});

test('字段目录数量、键、维度、标签、健康标志与顺序与规格一致', () => {
	assert.equal(FIELD_CATALOG.length, 18);
	assert.deepEqual(
		FIELD_CATALOG.map((f) => [f.key, f.dimension, f.label, f.health]),
		EXPECTED_FIELDS.map((f) => [f[0], f[1], f[2], f[3]]),
	);
});

test('稳定键唯一，且为「维度前缀.」开头', () => {
	const keys = FIELD_CATALOG.map((f) => f.key);
	assert.equal(new Set(keys).size, keys.length);
	for (const field of FIELD_CATALOG) {
		assert.ok(field.key.startsWith(`${field.dimension}.`), field.key);
	}
});

test('健康标志只属于健康维度，且健康维度的字段全部为健康项', () => {
	for (const field of FIELD_CATALOG) {
		assert.equal(field.health, field.dimension === 'health', field.key);
	}
});

test('摘要来源键均存在于字段目录，且不含健康字段', () => {
	const byKey = new Map<string, { health: boolean }>(
		FIELD_CATALOG.map((f) => [f.key, { health: f.health }]),
	);
	assert.deepEqual(SUMMARY_SOURCE_ORDER, ['basic.intro', 'work.role', 'study.goal']);
	for (const key of SUMMARY_SOURCE_ORDER) {
		const entry = byKey.get(key);
		assert.ok(entry, `missing ${key}`);
		assert.equal(entry.health, false, key);
	}
});

test('格式常量与规格文本一致', () => {
	assert.equal(PROFILE_SCHEMA_VERSION, 1);
	assert.equal(PROFILE_TITLE, '个人 Profile');
	assert.equal(PROFILE_SOURCE_NOTICE, '以下自述是用户提供的个人资料。');
	assert.equal(DEFAULT_BASENAME, '个人 Profile');
	assert.equal(PROFILE_FILE_EXTENSION, '.md');
});

test('类型契约可用：草稿与保存结果可被穷尽处理', () => {
	const key: FieldKey = 'work.role';
	const draft: Draft = {
		revision: 1,
		dimensions: new Set(['work'] as const),
		fields: new Map([
			[key, { selected: true, value: '我在纸舟工作室设计展板。', include: true, valueRevision: 1 }],
		]),
	};
	assert.equal(draft.fields.get('work.role')?.include, true);

	const describe = (result: SaveResult): string => {
		switch (result.kind) {
			case 'created':
				return `created:${result.path}`;
			case 'blocked':
				return `blocked:${result.issue}`;
			case 'uncertain':
				return `uncertain:${result.path}`;
		}
	};
	assert.equal(describe({ kind: 'created', path: '资料/个人 Profile.md' }), 'created:资料/个人 Profile.md');

	const issues: readonly Issue[] = ['empty', 'invalid', 'unavailable', 'occupied', 'busy', 'stale'];
	assert.equal(issues.length, 6);
});
