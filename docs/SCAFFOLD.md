# 个人 Profile v1 · 骨架与共享契约附录（T-008）

> **历史快照（T-008，提交 `f55d7d1`）。** 本文记录骨架阶段的状态，其中「生产入口不注册命令、不创建界面」与 §7「onload/onunload 为空实现」已不再成立。当前接线见 `src/main.ts`（T-016 起注册命令并组合运行时）与 `src/integration/`；当前的安装与试装说明见 [INSTALL.md](INSTALL.md)。共享契约（§6）与模块路径（§5）仍有效。

本附录记录 Integration 在 T-008 交付的工程骨架、模块路径、共享契约归属、生命周期衔接与测试约定。它补充而不修改已批准规格：功能语义以 [功能规格](SPEC.md)、[接口与文件格式](INTERFACES.md) 和 [验收条件](ACCEPTANCE.md) 为准。

## 1. 范围与状态

- 本阶段仅提供可构建、可类型检查、可执行单元测试的骨架，以及共享类型契约。
- 生产入口 `src/main.ts` 不注册命令、不创建界面、不读写插件设置，不呈现任何未实现的行为。
- 未实现：窗口、会话、预览与保存、Markdown 渲染、Vault 写入。这些须由各自所有者在后续任务中完成。

## 2. 基线与分支

- 基础提交：`a27af37bdaa3e20dcf599bb4065ae103ae82cf30`（本地 `main`，已批准规格）。
- 分支：`integration/v1`。该名称由同基础提交上的新建 worktree 分支 `Yleee1/integration-v1` 非强制改名而来，改名前无提交。
- 未 push、未合并 `main`、未创建 PR。

## 3. 工具链（已实测）

| 项 | 版本 | 说明 |
| --- | --- | --- |
| Node | 本机 v26.13.1 | `package.json` 的 `engines.node` 为 `>=22` |
| npm | 11.20.0 | 锁文件 `lockfileVersion` 3 |
| obsidian（类型） | 1.14.4 | 官方 SDK 类型包，精确锁定 |
| typescript | 5.9.3 | 精确锁定；未采用 7.x 原生移植版 |
| esbuild | 0.28.2 | 精确锁定；构建与测试打包均使用 |
| @types/node | 22.15.17 | 与官方示例一致，供 `node:test` 类型使用 |

依赖均为开发依赖，插件成品 `main.js` 运行时不联网、不依赖外部服务。npm 对 esbuild 的 postinstall 给出未允许脚本警告；esbuild 已可正常构建，未改动 npm 的脚本策略。

## 4. 脚本

| 命令 | 作用 |
| --- | --- |
| `npm run typecheck` | `tsc --noEmit`，覆盖 `src/**` 与 `tests/**` |
| `npm run build` | 先类型检查，再以 esbuild 生产模式输出根目录 `main.js` |
| `npm run dev` | esbuild 监听模式，输出带内联 sourcemap 的 `main.js` |
| `npm test` | 将 `tests/unit/*.test.ts` 打包到 `build/tests/`，再以 `node --test` 运行 |

`main.js`、`build/`、`node_modules/` 与 sourcemap 均不入库。

## 5. 模块路径与唯一所有者

| 路径 | 唯一所有者 | 导入规则 |
| --- | --- | --- |
| `src/main.ts` | Integration | 仅作入口，负责接线与生命周期 |
| `src/ui/`、`styles.css` | Frontend | 通过 `src/types` 使用契约，不直接导入 `src/core` 内部文件 |
| `src/core/` | Core | 会话、预览、保存与 Vault 适配的实现 |
| `src/vault/` | Core | 宿主元数据与新建写入，由 Core 独占 |
| `src/templates/` | Template | 纯函数渲染，仅接收已过滤的 `Entry[]` |
| `src/types/**` | 本阶段由 Integration 创建，此后 Core 独占变更 | 所有模块可导入，只读引用 |
| `tests/unit/` | 本阶段 `contract.test.ts` 由 Integration 创建；其他单元测试按任务分配 | 使用 `node:test` |
| `tests/fixtures/**`、`docs/TEST_PLAN.md` | QA | Integration 不编辑 |

跨模块导入只允许经 `src/types`（入口为 `src/types/index.ts`）。任何模块需要修改 `src/types/**` 时，须报总控，由 Core 执行。

## 6. 共享契约（src/types）

| 文件 | 内容 | 依据 |
| --- | --- | --- |
| `catalog.ts` | `DIMENSION_CATALOG`、`FIELD_CATALOG`，以及由其派生的 `DimensionId`、`FieldKey` | DEVELOPMENT_REQUIREMENTS 字段表；输出顺序即数组顺序 |
| `format.ts` | 格式版本、一级标题、资料说明、摘要与自述标题、摘要来源顺序、默认文件名与扩展名 | INTERFACES `render`；DEVELOPMENT_REQUIREMENTS 完整样例 |
| `contracts.ts` | `Entry`、`FieldInput`、`Draft`、`Target`、`Snapshot`、`Issue`、`SaveResult`，以及四个函数的类型签名 | INTERFACES「数据契约」 |

类型收窄说明：`Entry.key` 与 `Draft.fields` 的键使用 `FieldKey`（字段目录的字面量联合），而非规格中的 `string`。线上格式不变，但目录之外的键在编译期被拒绝。已用负向类型检查验证：写入不存在的键会报 TS2322。

`pending` 不在 `Issue` 与 `SaveResult` 中。它是 Frontend 对尚未结算的 `confirm` 的界面状态，由 Frontend 自行表示。

### 函数签名

| 类型 | 实现者 | 说明 |
| --- | --- | --- |
| `ProjectFn` | Core | 过滤与有序化，不接触 UI |
| `RenderFn` | Template | 纯函数，输出确定文本 |
| `PreviewFn` | Core | 返回 `Snapshot` 或 `Issue` |
| `ConfirmFn` | Core | 返回 `SaveResult` |

本附录只定义类型。宿主 Vault 端口与 token 内部结构属于 Core 的实现细节，待 Core 任务中定义，不在本契约中预先固定。

## 7. 运行入口与生命周期衔接

- `src/main.ts` 导出默认类，继承官方 `Plugin`。
- `onload` 与 `onunload` 目前为空实现，`onload` 不读取或写入插件设置。
- 集成时，命令必须经 `this.addCommand` 注册，其他监听器与视图经 `this.register*` 注册，以便卸载时自动释放。
- 命令名「生成个人 Profile」在 Frontend 窗口接入时由 Integration 注册；会话状态由 Core 持有，`onunload` 负责清理，且不得撤回已发出的 `create`。
- 本地验证方式：以 stub `obsidian` 模块加载 `main.js`，已调用 `onload` 与 `onunload`，结果正常（T-008 中实测）。

## 8. 清单与最低宿主版本（暂定）

`manifest.json`：`id` 为 `personal-profile-generator`，`isDesktopOnly` 为 `true`，`minAppVersion` 为 `0.13.31`（T-017 由 0.11.11 上调）。

依据一（API 类型）：官方 SDK 类型中，`Vault.create`、`Vault.getRoot`、`TFolder` 与 `Plugin` 均为 `@since 0.9.7`；路径查询 `Vault.getAbstractFileByPath` 为 `@since 0.11.11`。这只说明 API 声明的下限，不说明运行环境。

依据二（运行环境，T-017）：`Core` 使用 `crypto.randomUUID()` 生成会话令牌（`src/core/session.ts`）。官方更新日志显示 0.12.3 的 Electron 为 12.0.6，0.13.31 为「Major engine upgrade from Electron 16 to 17」。因此将下限上调至 0.13.31，其 Electron 版本高于 Chromium 支持 `randomUUID` 所需的版本。Electron 12 的 Chromium 版本早于该 API，此判断依据 Chromium 版本知识，本次会话未从页面直接核实。低于 0.13.31 的版本未评估，不对其作兼容承诺。令牌实现未改动。

**待验证**：0.13.31 尚未实际加载；本机已安装的 Obsidian 为 1.15.1（Electron 43.8.9，Chromium 150），仅可作为桌面验收的目标版本，不能证明下限。`author` 字段暂留空，待用户提供后填写。

## 9. 未执行项与风险

- 未在真实 Obsidian 桌面端加载插件（需要隔离测试 Vault，并待实测最低版本）。
- 未运行 ESLint：本仓库未配置 Lint 工具，依 AGENTS.md 不引入未批准的工具链。
- 中文输入法、文件系统大小写与规范化、同步盘、符号链接等 ACCEPTANCE 中的实测项，均不在骨架范围内。
- 测试仅覆盖契约常量与目录，不覆盖任何业务行为。
