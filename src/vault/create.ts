// 单次新建（唯一所有者：Core）。依据 docs/CONSTRAINTS.md「创建语义」与 docs/INTERFACES.md「confirm」。
import type { VaultPort } from './port';

/** create 已调用后的结果：成功即 created；任何抛错或拒绝一律 uncertain，不自动重试、覆盖或删除。 */
export type CreateOutcome = { readonly kind: 'created' } | { readonly kind: 'uncertain' };

/**
 * 只调用一次 port.create(path, source)。调用方须保证此前已完成复检，并在调用前已设置提交锁。
 * 不使用 adapter.write、modify 或其他回退路径。
 */
export async function createOnce(port: VaultPort, path: string, source: string): Promise<CreateOutcome> {
	try {
		await port.create(path, source);
		return { kind: 'created' };
	} catch {
		return { kind: 'uncertain' };
	}
}
