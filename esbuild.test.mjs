// 测试打包配置：tests/**/*.test.ts → build/tests/*.test.cjs，随后由 node --test 运行。
// 仅用于开发验证，不进入插件成品 main.js。
import esbuild from 'esbuild';
import { readdirSync, mkdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

const testDir = 'tests/unit';

// 测试中的 obsidian 运行时替身（tests/unit/plugin-support/obsidian.ts）。仅影响测试打包，不影响 main.js。
const obsidianStub = {
	name: 'obsidian-test-stub',
	setup(build) {
		build.onResolve({ filter: /^obsidian$/ }, () => ({ path: resolve('tests/unit/plugin-support/obsidian.ts') }));
	},
};
const outDir = 'build/tests';

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

const entries = readdirSync(testDir)
	.filter((name) => name.endsWith('.test.ts'))
	.map((name) => join(testDir, name));

if (entries.length === 0) {
	throw new Error(`No *.test.ts files found in ${testDir}`);
}

await esbuild.build({
	entryPoints: entries,
	bundle: true,
	platform: 'node',
	format: 'cjs',
	target: 'node22',
	outdir: outDir,
	outExtension: { '.js': '.cjs' },
	plugins: [obsidianStub],
	logLevel: 'warning',
});
