// 编辑会话（唯一所有者：Core）。草稿仅在内存中；每次有效编辑递增 revision，使旧预览与 token 失效。
// 依据 docs/INTERFACES.md「preview」「confirm」与 docs/SPEC.md P-03 至 P-07。
import {
	DEFAULT_BASENAME,
	DIMENSION_CATALOG,
	FIELD_CATALOG,
	type DimensionId,
	type Draft,
	type FieldInput,
	type FieldKey,
	type Issue,
	type RenderFn,
	type SaveResult,
	type Snapshot,
	type Target,
} from '../types';
import { createOnce } from '../vault/create';
import { inspectPlacement, resolveTargetPath, type TargetPath } from '../vault/placement';
import type { VaultFolder, VaultPort } from '../vault/port';
import { type SaveGate } from './gate';
import { countDraft, fieldDefinition, project } from './project';

/** 会话内部可变的字段状态；发出草稿时逐项复制为 FieldInput。 */
interface MutableField {
	selected: boolean;
	value: string;
	include: boolean;
	healthConsentRevision?: number;
	valueRevision: number;
}

/** 为某次发出的草稿保存的私有副本，预览只使用此副本，不信任调用方持有的对象内容。 */
interface IssuedState {
	readonly revision: number;
	readonly dimensions: ReadonlySet<DimensionId>;
	readonly fields: ReadonlyMap<FieldKey, FieldInput>;
}

interface TokenRecord {
	readonly seq: number;
	readonly revision: number;
	readonly folder: VaultFolder;
	readonly tp: TargetPath;
	readonly source: string;
}

export interface SessionDeps {
	readonly port: VaultPort;
	readonly render: RenderFn;
	readonly gate: SaveGate;
	/** 会话结束（关闭或成功新建）时通知实例，由实例清除活动会话引用。 */
	readonly onClosed: (session: ProfileSession) => void;
}

const DIMENSION_IDS = new Set<string>(DIMENSION_CATALOG.map((d) => d.id));

function sameTarget(a: Target, b: Target): boolean {
	return a.folderPath === b.folderPath && a.basename === b.basename;
}

export class ProfileSession {
	private active = true;
	private revision = 0;
	private seq = 0;
	private valueSeq = 0;
	private dimensions = new Set<DimensionId>();
	private fields = new Map<FieldKey, MutableField>();
	private target: Target = { folderPath: '', basename: DEFAULT_BASENAME };
	private readonly issued = new WeakMap<Draft, IssuedState>();
	private readonly tokens = new Map<string, TokenRecord>();

	constructor(private readonly deps: SessionDeps) {}

	/** 会话是否仍可编辑与保存。 */
	isActive(): boolean {
		return this.active;
	}

	/** 当前目标位置副本。 */
	currentTarget(): Target {
		return { folderPath: this.target.folderPath, basename: this.target.basename };
	}

	/** 发出当前 revision 的草稿。返回对象仅供读取；预览以 Core 保存的私有副本为准。 */
	draft(): Draft {
		const stored = this.cloneState();
		const returned: Draft = Object.freeze(this.cloneState());
		this.issued.set(returned, stored);
		return returned;
	}

	/** 展开或收起维度。收起维度会清除该维所有字段、值、勾选与授权。 */
	selectDimension(id: DimensionId, selected: boolean): boolean {
		if (!this.active || !DIMENSION_IDS.has(id)) return false;
		if (selected) {
			this.dimensions.add(id);
		} else {
			this.dimensions.delete(id);
			for (const def of FIELD_CATALOG) {
				if (def.dimension === id) this.fields.delete(def.key);
			}
		}
		this.touch();
		return true;
	}

	/** 选择或跳过字段。跳过会清除该字段的值、勾选与同意。字段所在维度须已选中。 */
	selectField(key: FieldKey, selected: boolean): boolean {
		const def = fieldDefinition(key);
		if (!this.active || def === undefined || !this.dimensions.has(def.dimension)) return false;
		if (selected) {
			if (!this.fields.has(key)) {
				this.fields.set(key, { selected: true, value: '', include: false, valueRevision: this.nextValueRevision() });
			} else {
				const field = this.fields.get(key);
				if (field !== undefined) field.selected = true;
			}
		} else {
			this.fields.delete(key);
		}
		this.touch();
		return true;
	}

	/** 填写字段值。值变动递增 valueRevision 并撤销健康同意；与原值相同则不改版本。 */
	setValue(key: FieldKey, value: string): boolean {
		const field = this.editable(key);
		if (field === undefined) return false;
		if (field.value !== value) {
			field.value = value;
			field.valueRevision = this.nextValueRevision();
			delete field.healthConsentRevision;
		}
		this.touch();
		return true;
	}

	/** 决定是否写入。关闭写入会同时撤销该项的同意。 */
	setInclude(key: FieldKey, include: boolean): boolean {
		const field = this.editable(key);
		if (field === undefined) return false;
		field.include = include;
		if (!include) delete field.healthConsentRevision;
		this.touch();
		return true;
	}

	/**
	 * 健康字段的逐项肯定确认，绑定当前 valueRevision。仅健康字段、且已选中并勾选写入时可同意；
	 * 撤回同意总是允许。
	 */
	setHealthConsent(key: FieldKey, consent: boolean): boolean {
		const def = fieldDefinition(key);
		const field = this.editable(key);
		if (def === undefined || field === undefined || !def.health) return false;
		if (consent) {
			if (!field.include) return false;
			field.healthConsentRevision = field.valueRevision;
		} else {
			delete field.healthConsentRevision;
		}
		this.touch();
		return true;
	}

	/** 选择保存位置。位置变化递增 revision，旧预览与 token 失效。 */
	setTarget(target: Target): boolean {
		if (!this.active) return false;
		this.target = { folderPath: target.folderPath, basename: target.basename };
		this.touch();
		return true;
	}

	/**
	 * 预览。draft 须为本会话当前 revision 发出的草稿，target 须与当前位置一致；否则 stale。
	 * 同步互斥检查在首个 await 之前完成。返回的快照 token 绑定本次请求序号与 revision。
	 */
	async preview(draft: Draft, target: Target): Promise<Snapshot | Issue> {
		const issued = this.issued.get(draft);
		if (!this.active || issued === undefined || issued.revision !== this.revision) return 'stale';
		if (!sameTarget(target, this.target)) return 'stale';
		if (this.deps.gate.busy()) return 'busy';

		const seq = ++this.seq;
		this.tokens.clear();
		const revision = this.revision;

		const issuedDraft: Draft = { revision: issued.revision, dimensions: issued.dimensions, fields: issued.fields };
		const entries = project(issuedDraft);
		if (entries.length === 0) return 'empty';

		const tp = resolveTargetPath(target, this.deps.port);
		if (tp === null) return 'invalid';

		const source = this.deps.render(entries);
		const placed = await inspectPlacement(this.deps.port, tp);
		if (!this.isCurrent(seq, revision)) return 'stale';
		if (placed.issue !== null || placed.folder === null) return placed.issue ?? 'unavailable';

		const counts = countDraft(issuedDraft);
		const token = crypto.randomUUID();
		this.tokens.set(token, { seq, revision, folder: placed.folder, tp, source });
		return {
			token,
			path: tp.path,
			source,
			revision,
			count: counts.count,
			healthCount: counts.healthCount,
			excludedCount: counts.excludedCount,
		};
	}

	/**
	 * 确认保存。顺序：同步检查互斥锁 → 验证并消费 token → 取得复检锁（以上均在首个 await 之前）→
	 * 复检父目录同一性、同级与路径 → 再次核对会话版本 → 唯一一次 create。
	 * 任一检查失败均不调用 create。create 发出后锁由实例持有至结算。
	 */
	async confirm(token: string): Promise<SaveResult> {
		const gate = this.deps.gate;
		if (gate.busy()) return { kind: 'blocked', issue: 'busy' };

		const record = this.tokens.get(token);
		if (record === undefined || !this.isCurrent(record.seq, record.revision)) {
			this.tokens.delete(token);
			return { kind: 'blocked', issue: 'stale' };
		}
		this.tokens.delete(token);

		const owner = {};
		if (!gate.acquire(owner)) return { kind: 'blocked', issue: 'busy' };
		try {
			const placed = await inspectPlacement(this.deps.port, record.tp);
			if (!this.isCurrent(record.seq, record.revision)) return { kind: 'blocked', issue: 'stale' };
			if (placed.issue !== null) return { kind: 'blocked', issue: placed.issue };
			if (placed.folder !== record.folder) return { kind: 'blocked', issue: 'unavailable' };

			gate.markCreating(owner, record.tp.path);
			const outcome = await createOnce(this.deps.port, record.tp.path, record.source);
			if (outcome.kind === 'uncertain') return { kind: 'uncertain', path: record.tp.path };
			this.close();
			return { kind: 'created', path: record.tp.path };
		} finally {
			gate.release(owner);
		}
	}

	/** 结束会话：清空草稿、同意与所有 token，并使进行中的预览与确认失效。不影响已发出的创建。 */
	close(): void {
		if (!this.active) return;
		this.active = false;
		this.tokens.clear();
		this.fields.clear();
		this.dimensions.clear();
		this.touch();
		this.deps.onClosed(this);
	}

	private editable(key: FieldKey): MutableField | undefined {
		const def = fieldDefinition(key);
		if (!this.active || def === undefined || !this.dimensions.has(def.dimension)) return undefined;
		const field = this.fields.get(key);
		return field !== undefined && field.selected ? field : undefined;
	}

	private touch(): void {
		this.revision += 1;
	}

	private nextValueRevision(): number {
		this.valueSeq += 1;
		return this.valueSeq;
	}

	private isCurrent(seq: number, revision: number): boolean {
		return this.active && this.seq === seq && this.revision === revision;
	}

	private cloneState(): IssuedState {
		const fields = new Map<FieldKey, FieldInput>();
		for (const [key, field] of this.fields) {
			fields.set(key, { ...field });
		}
		return { revision: this.revision, dimensions: new Set(this.dimensions), fields };
	}
}
