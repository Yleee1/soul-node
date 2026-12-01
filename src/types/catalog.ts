// 字段目录（唯一所有者：Core）。
// 来源：docs/DEVELOPMENT_REQUIREMENTS.md「可以填什么」表，数组顺序即输出顺序。
// 稳定键 = 维度前缀 + "." + 短名。中文 label 仅用于显示。
// 本文件之外不得从用户输入构造键或标题；变更须经总控确认并由 Core 独占修改。

export const DIMENSION_CATALOG = [
	{ id: 'basic', label: '基础与身份' },
	{ id: 'health', label: '健康状况' },
	{ id: 'study', label: '学业' },
	{ id: 'work', label: '工作职业' },
	{ id: 'interests', label: '兴趣爱好' },
	{ id: 'preferences', label: '偏好与习惯' },
] as const;

export type DimensionId = (typeof DIMENSION_CATALOG)[number]['id'];

// health: true 的字段须逐项同意后才能进入输出（见 docs/INTERFACES.md 与 PA-04）。
export const FIELD_CATALOG = [
	{ key: 'basic.name', dimension: 'basic', label: '称呼', health: false },
	{ key: 'basic.intro', dimension: 'basic', label: '身份背景', health: false },
	{ key: 'basic.languages', dimension: 'basic', label: '常用语言', health: false },

	{ key: 'health.description', dimension: 'health', label: '身体状况自述', health: true },
	{ key: 'health.accommodations', dimension: 'health', label: '日常便利需求', health: true },
	{ key: 'health.limits', dimension: 'health', label: '希望留意的限制', health: true },

	{ key: 'study.stage', dimension: 'study', label: '学习阶段', health: false },
	{ key: 'study.topic', dimension: 'study', label: '研究或学习主题', health: false },
	{ key: 'study.goal', dimension: 'study', label: '当前目标', health: false },

	{ key: 'work.role', dimension: 'work', label: '职业与职责', health: false },
	{ key: 'work.field', dimension: 'work', label: '工作领域', health: false },
	{ key: 'work.project', dimension: 'work', label: '当前项目', health: false },

	{ key: 'interests.activities', dimension: 'interests', label: '喜欢的活动', health: false },
	{ key: 'interests.topics', dimension: 'interests', label: '关注的话题', health: false },
	{ key: 'interests.explore', dimension: 'interests', label: '想尝试的事', health: false },

	{ key: 'preferences.communication', dimension: 'preferences', label: '沟通偏好', health: false },
	{ key: 'preferences.routines', dimension: 'preferences', label: '日常习惯', health: false },
	{ key: 'preferences.avoid', dimension: 'preferences', label: '希望避免的事', health: false },
] as const;

export type FieldKey = (typeof FIELD_CATALOG)[number]['key'];
export type FieldDefinition = (typeof FIELD_CATALOG)[number];
