// 草稿投影与计数（唯一所有者：Core）。依据 docs/INTERFACES.md「project」与「preview」计数规则。
import { FIELD_CATALOG, type Draft, type Entry, type FieldDefinition, type FieldKey } from '../types';

const BLANK_VALUE = /^\s*$/;

/** 值是否全为空白（空格、制表、换行等 Unicode 空白）。 */
export function isBlankValue(value: string): boolean {
	return BLANK_VALUE.test(value);
}

const DEFINITIONS = new Map<FieldKey, FieldDefinition>(FIELD_CATALOG.map((f) => [f.key, f]));

/** 按稳定键查字段定义；未知键返回 undefined（不得进入输出）。 */
export function fieldDefinition(key: string): FieldDefinition | undefined {
	return DEFINITIONS.get(key as FieldKey);
}

/**
 * 按目录顺序输出纳入结果：维度与字段均选中、include 为真、值非全空白；
 * 健康字段另需 healthConsentRevision 等于当前 valueRevision。输出值保留原文。
 */
export function project(draft: Draft): readonly Entry[] {
	const out: Entry[] = [];
	for (const def of FIELD_CATALOG) {
		if (!draft.dimensions.has(def.dimension)) continue;
		const input = draft.fields.get(def.key);
		if (input === undefined || !input.selected || !input.include) continue;
		if (isBlankValue(input.value)) continue;
		if (def.health && input.healthConsentRevision !== input.valueRevision) continue;
		out.push({ key: def.key, value: input.value });
	}
	return out;
}

export interface DraftCounts {
	/** 纳入字段数。 */
	readonly count: number;
	/** 纳入项中的健康字段数。 */
	readonly healthCount: number;
	/** 仍选中且值非全空白、但未纳入的字段数。仅供计数，键与值不进入文件。 */
	readonly excludedCount: number;
}

/** 与 project 使用同一草稿副本计数，保证纳入数、健康数与预览源文一致。 */
export function countDraft(draft: Draft): DraftCounts {
	const entries = project(draft);
	let healthCount = 0;
	for (const entry of entries) {
		if (fieldDefinition(entry.key)?.health) healthCount += 1;
	}
	let eligible = 0;
	for (const def of FIELD_CATALOG) {
		if (!draft.dimensions.has(def.dimension)) continue;
		const input = draft.fields.get(def.key);
		if (input === undefined || !input.selected || isBlankValue(input.value)) continue;
		eligible += 1;
	}
	return { count: entries.length, healthCount, excludedCount: eligible - entries.length };
}
