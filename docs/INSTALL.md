# 个人 Profile 生成器 · 候选构建与本地安装说明

本说明面向开发与隔离桌面验收，不是发布说明。当前为**本地候选构建**：未在桌面 Obsidian 中实际加载，不可用于真实资料，也不代表任何宿主版本已通过。

## 1. 构建与本地检查

```sh
npm ci                # 按锁文件安装锁定依赖（不入库）
npm run typecheck     # tsc --noEmit
npm run build         # 类型检查后 esbuild 生产构建，输出根目录 main.js（不入库）
npm test              # 单元、接线与跨模块独立测试，全部使用虚构资料与替身 Vault
```

可安装的三个文件是根目录的 `main.js`、`manifest.json` 与 `styles.css`。`main.js` 为构建产物，不提交仓库。

## 2. 版本兼容（暂定）

- `manifest.json` 的 `minAppVersion` 为 `0.13.31`，`isDesktopOnly` 为 `true`。
- 依据是官方更新日志：0.13.31 为「Major engine upgrade from Electron 16 to 17」，而 Core 使用的 `crypto.randomUUID()` 需要较新的 Chromium。这一判断仍待实际加载验证。
- 本机已安装的 Obsidian 为 1.15.1（Electron 43.8.9，Chromium 150）。它只是拟验收的目标版本，不能证明 0.13.31 可用。低于 0.13.31 的版本未评估，不作承诺。

## 3. 手工加载（仅限新建的隔离测试 Vault）

不要使用现有 Obsidian 窗口或任何真实 Vault、账号与私人资料。

1. 新建一个空白目录作为测试 Vault（例如 `虚构验收Vault`），不要选择已有 Vault。
2. 在该测试 Vault 下新建 `.obsidian/plugins/personal-profile-generator/`。目录名必须与 `manifest.json` 中的 `id` 一致。
3. 将 `main.js`、`manifest.json`、`styles.css` 三个文件复制到该目录。
4. 用 `shasum -a 256 -c SHA256SUMS.txt` 核对候选包的校验值。
5. 打开测试 Vault 前，确认 Obsidian 能只针对该目录启动。这一点**尚未验证**。详见第 4 节。
6. 在 Obsidian 中关闭受限模式（设置 → 社区插件，人工操作）。在部分 macOS 版本上可能无法关闭，需人工确认。
7. 启用「个人 Profile 生成器」，在命令面板搜索「生成个人 Profile」，只输入虚构资料。

## 4. 未知与阻塞

- **隔离启动方式未确定。** 尚未验证独立配置目录能否与现有 Obsidian 并存。Electron 的 `--user-data-dir` 对此应用是否生效未经确认；第二个实例也可能转交给正在运行的窗口。在验证前，应先退出已运行的 Obsidian，或改用独立 macOS 用户账户执行。
- **受限模式**需人工操作，且有已知的 macOS 反馈，本次未检查 1.15.1 上的表现。
- **中文输入法 Esc、文件系统大小写与规范化、同步盘、符号链接、外部 Agent 读取**均未执行，须按 `docs/ACCEPTANCE.md` 在隔离桌面中验证。
- **独立代码审查尚未开始或完成**，不得视为通过。

## 5. 校验

候选包的校验值记录在输出目录的 `SHA256SUMS.txt` 中。复制或传输后请重新核对。

## 6. 试装状态与登记（T-019）

- 试装包版本为 `0.1.0`，是首个试装候选。ZIP 内仅含 `personal-profile-generator/` 文件夹及 `main.js`、`manifest.json`、`styles.css` 三个文件。
- 独立审查 T-018 针对候选 `a618084` 的发现：F1（迟到预览挂接确认权）、F2（返回修改后仍发起预览或残留 loading）、F3（复检中重开显示「正在保存」）、F4（SCAFFOLD 与现实现不一致）。T-019 已针对 F1、F2、F3、F4 作修复并附回归测试。修复的复审结论尚未取得，不得视为通过。
- 任务 T-010（UI 提交 `764a8b0` 的任务编号）仍未在本分支登记，待总控补录。
- 未执行：真实桌面 Obsidian 加载、受限模式、中文输入法、文件系统与路径行为、外部 Agent 读取、独立代码审查对修复的复核。这些须由后续验证完成，本试装包不代表它们已通过。
