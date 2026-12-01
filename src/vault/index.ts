// Vault 适配层的纯逻辑导出（唯一所有者：Core）。不含宿主实现；宿主端口由 obsidian-port.ts 单独引入。
export type { MaybePromise, VaultFolder, VaultItem, VaultPort } from './port';
export { MAX_BASENAME_CODE_POINTS, isValidBasename, siblingKey } from './names';
export type { Placement, TargetPath } from './placement';
export { inspectPlacement, lookupFolder, resolveTargetPath } from './placement';
export type { CreateOutcome } from './create';
export { createOnce } from './create';
