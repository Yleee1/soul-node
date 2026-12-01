// 组合根适配层（唯一所有者：Integration）。
// 把 Core 的 ProfileCore / ProfileSession 适配为 UI 所需的 ProfileUiCoreOps，且不改变任一模块的内部契约。
//
// 关键约束：Core 的 preview() 只接受其自身 draft() 发出的草稿（按对象身份识别），并以 Core 内部 revision 校验。
// UI 维护独立的草稿与 revision，因此每次预览前先把 Core 会话同步到 UI 草稿，再以 draft() 发出的副本预览，
// 最后把快照的 revision 映射回 UI 请求时的 revision。确认只接受预览返回的 token。
import type { ProfileCore, ProfileSession } from '../core';
import {
	DIMENSION_CATALOG,
	FIELD_CATALOG,
	type Draft,
	type Issue,
	type SaveResult,
	type Snapshot,
	type Target,
} from '../types';
import type { FolderOption, PendingSaveInfo, ProfileUiCoreOps } from '../ui/ports';
import type { VaultFolder, VaultPort } from '../vault/port';

function sameTarget(a: Target, b: Target): boolean {
	return a.folderPath === b.folderPath && a.basename === b.basename;
}

/** 路径含隐藏段，或位于宿主配置目录子树内，均不作为可选目标。 */
export function isExcludedFolderPath(path: string, configDir: string): boolean {
	if (path.split('/').some((segment) => segment.startsWith('.'))) return true;
	return path === configDir || path.startsWith(`${configDir}/`);
}

/**
 * 枚举当前 Vault 中可见的正常文件夹，并以 "" 表示根目录。
 * 仅使用宿主端口的 getRoot、children 与 isFolder，不访问文件内容。
 */
export async function listVisibleFolders(port: VaultPort): Promise<FolderOption[]> {
	const root = await port.getRoot();
	const out: FolderOption[] = [{ folderPath: '' }];
	const walk = async (folder: VaultFolder): Promise<void> => {
		for (const child of folder.children) {
			if (!port.isFolder(child)) continue;
			if (isExcludedFolderPath(child.path, port.configDir)) continue;
			out.push({ folderPath: child.path });
			await walk(child);
		}
	};
	await walk(root);
	return out;
}

/**
 * 把 Core 会话的编辑状态调整为与 UI 草稿一致，并同步目标位置。
 * 仅调用 Core 公开的会话方法；每一步都会递增 Core 的 revision。
 */
export function syncCoreSession(session: ProfileSession, draft: Draft, target: Target): void {
	const currentTarget = session.currentTarget();
	if (!sameTarget(currentTarget, target)) session.setTarget(target);

	for (const dimension of DIMENSION_CATALOG) {
		const wanted = draft.dimensions.has(dimension.id);
		if (session.draft().dimensions.has(dimension.id) !== wanted) {
			session.selectDimension(dimension.id, wanted);
		}
	}

	for (const def of FIELD_CATALOG) {
		const ui = draft.fields.get(def.key);
		const wanted = ui !== undefined && ui.selected && draft.dimensions.has(def.dimension);
		if (!wanted) {
			if (session.draft().fields.has(def.key)) session.selectField(def.key, false);
			continue;
		}
		if (!session.draft().fields.has(def.key)) session.selectField(def.key, true);
		if (ui === undefined) continue;

		const current = session.draft().fields.get(def.key);
		if (current !== undefined && current.value !== ui.value) session.setValue(def.key, ui.value);
		const afterValue = session.draft().fields.get(def.key);
		if (afterValue !== undefined && afterValue.include !== ui.include) {
			session.setInclude(def.key, ui.include);
		}

		// UI 的同意仅在 healthConsentRevision 与 valueRevision 相等时有效（见 src/ui/controller.ts）。
		const wantConsent =
			def.health &&
			ui.include &&
			ui.healthConsentRevision !== undefined &&
			ui.healthConsentRevision === ui.valueRevision;
		const afterInclude = session.draft().fields.get(def.key);
		const hasConsent = afterInclude?.healthConsentRevision !== undefined;
		if (wantConsent !== hasConsent) session.setHealthConsent(def.key, wantConsent);
	}
}

/** 同步后逐项核对 Core 状态与 UI 草稿；任何差异都拒绝预览，避免生成与屏幕不一致的源文。 */
export function isSyncedWith(session: ProfileSession, draft: Draft, target: Target): boolean {
	const core = session.draft();
	const currentTarget = session.currentTarget();
	if (!sameTarget(currentTarget, target)) return false;
	for (const dimension of DIMENSION_CATALOG) {
		if (core.dimensions.has(dimension.id) !== draft.dimensions.has(dimension.id)) return false;
	}
	for (const def of FIELD_CATALOG) {
		const ui = draft.fields.get(def.key);
		const wanted = ui !== undefined && ui.selected && draft.dimensions.has(def.dimension);
		const field = core.fields.get(def.key);
		if (!wanted) {
			if (field !== undefined) return false;
			continue;
		}
		if (field === undefined || ui === undefined) return false;
		if (field.value !== ui.value || field.include !== ui.include) return false;
		const wantConsent =
			def.health &&
			ui.include &&
			ui.healthConsentRevision !== undefined &&
			ui.healthConsentRevision === ui.valueRevision;
		if ((field.healthConsentRevision !== undefined) !== wantConsent) return false;
	}
	return true;
}

export interface CoreOpsDeps {
	readonly core: ProfileCore;
	readonly vault: VaultPort;
}

/**
 * 创建注入给 UI 的操作集合。会话由 beginSession 打开，由 cancelSession 关闭。
 * 确认的 token 只来自最近一次成功预览所属的会话。
 */
export function createProfileUiOps(deps: CoreOpsDeps): ProfileUiCoreOps {
	const { core, vault } = deps;
	let session: ProfileSession | null = null;
	let issuer: ProfileSession | null = null;
	// 代次：草稿变化、会话替换或关闭时递增；序号：每次预览递增。
	// 异步预览返回时，只有代次与序号仍是最新，才允许挂接确认权（F1）。
	let generation = 0;
	let previewSeq = 0;

	const ensureSession = (): ProfileSession => {
		if (session === null || !session.isActive()) {
			session = core.openSession();
		}
		return session;
	};

	return {
		listFolders: () => listVisibleFolders(vault),

		preview: async (draft: Draft, target: Target): Promise<Snapshot | Issue> => {
			const active = ensureSession();
			try {
				syncCoreSession(active, draft, target);
			} catch {
				return 'unavailable';
			}
			if (!isSyncedWith(active, draft, target)) return 'unavailable';

			const seq = ++previewSeq;
			const gen = generation;
			const issued = active.draft();
			const result = await active.preview(issued, target);
			if (typeof result === 'string') return result;
			// 迟到结果：期间草稿/目标已变化、会话已替换或关闭，或已有更新的预览，则不挂接确认权
			if (gen !== generation || seq !== previewSeq) return 'stale';
			issuer = active;
			// 快照 revision 映射回 UI 请求时的 revision，使 UI 的新鲜度判断与其自身计数一致。
			return { ...result, revision: draft.revision };
		},

		confirm: (token: string): Promise<SaveResult> => {
			if (issuer === null) return Promise.resolve({ kind: 'blocked', issue: 'stale' });
			return issuer.confirm(token);
		},

		// UI 草稿或目标每次变化都会调用。Core 只在下次预览或自身状态变化时使旧 token 失效，
		// 因此这里立即撤销确认权限：此后任何旧 token 都返回 stale，直到下一次预览。
		onDraftRevision: () => {
			generation += 1;
			issuer = null;
		},

		beginSession: () => {
			if (session !== null && session.isActive()) session.close();
			session = core.openSession();
			generation += 1;
			issuer = null;
		},

		cancelSession: () => {
			if (session !== null && session.isActive()) session.close();
			session = null;
			generation += 1;
			issuer = null;
		},

		getPendingSave: (): PendingSaveInfo | null => {
			const state = core.saveState();
			return state.kind === 'creating' ? { path: state.path } : null;
		},
	};
}
