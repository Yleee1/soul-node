// 目标位置校验、根定位与占用检查（唯一所有者：Core）。依据 docs/CONSTRAINTS.md「目标位置」「创建语义」。
import { PROFILE_FILE_EXTENSION, type Target } from '../types';
import { isValidBasename, siblingKey } from './names';
import type { VaultFolder, VaultPort } from './port';

/** 通过形状校验后的目标：folderPath 为 "" 表示根目录；path 为相对 Vault 根的完整候选路径。 */
export interface TargetPath {
	readonly folderPath: string;
	readonly filename: string;
	readonly path: string;
}

/** 占用与可用性检查的结果。issue 非空时 folder 为 null。 */
export type Placement =
	| { readonly folder: VaultFolder; readonly issue: null }
	| { readonly folder: null; readonly issue: 'unavailable' | 'occupied' };

const fold = (segment: string): string => siblingKey(segment);

/**
 * 形状校验（同步，不查询宿主）。拒绝：非法文件名、绝对路径（含 "/" 代替根）、反斜杠、空段、
 * "." 与 ".." 段、隐藏段、位于 configDir 子树内的目录，以及 normalizePath 会改变的完整候选路径。
 * 返回 null 即 invalid。
 */
export function resolveTargetPath(target: Target, port: VaultPort): TargetPath | null {
	const { folderPath, basename } = target;
	if (typeof folderPath !== 'string' || !isValidBasename(basename)) return null;

	if (folderPath !== '') {
		if (folderPath.startsWith('/') || folderPath.includes('\\')) return null;
		const segments = folderPath.split('/');
		for (const segment of segments) {
			if (segment === '' || segment === '.' || segment === '..') return null;
			if (segment.startsWith('.')) return null;
		}
		const configSegments = port.configDir.split('/').filter((s) => s !== '').map(fold);
		if (configSegments.length > 0) {
			const head = segments.slice(0, configSegments.length).map(fold);
			if (head.length === configSegments.length && head.every((s, i) => s === configSegments[i])) {
				return null;
			}
		}
	}

	const filename = `${basename}${PROFILE_FILE_EXTENSION}`;
	const path = folderPath === '' ? filename : `${folderPath}/${filename}`;
	if (port.normalizePath(path) !== path) return null;
	return { folderPath, filename, path };
}

/**
 * 查询父目录对象。根返回 vault 的根对象；其他目录必须是存在的文件夹且路径未变。
 * 宿主查询异常由调用方捕获。
 */
export async function lookupFolder(port: VaultPort, folderPath: string): Promise<VaultFolder | null> {
	if (folderPath === '') return await port.getRoot();
	const item = await port.getItem(folderPath);
	if (item === null || !port.isFolder(item) || item.path !== folderPath) return null;
	return item;
}

/**
 * 检查父目录同一性、同级等价项与精确路径占用。任何查询异常、父目录缺失或对象被替换均为 unavailable。
 * 同级比较覆盖文件与文件夹，使用 NFC 与 ASCII 大小写折叠。路径查询只能看见宿主可见项，检查与写入之间仍有竞态。
 */
export async function inspectPlacement(port: VaultPort, tp: TargetPath): Promise<Placement> {
	try {
		const first = await lookupFolder(port, tp.folderPath);
		if (first === null) return { folder: null, issue: 'unavailable' };
		const existing = await port.getItem(tp.path);
		const second = await lookupFolder(port, tp.folderPath);
		if (second !== first) return { folder: null, issue: 'unavailable' };

		const key = siblingKey(tp.filename);
		for (const child of second.children) {
			if (siblingKey(child.name) === key) return { folder: null, issue: 'occupied' };
		}
		if (existing !== null) return { folder: null, issue: 'occupied' };
		return { folder: second, issue: null };
	} catch {
		return { folder: null, issue: 'unavailable' };
	}
}
