# 个人 Profile 生成器 · 候选构建与本地安装说明（T-016）

本说明面向开发与隔离桌面验收，不是发布说明。当前为**候选构建**：尚未在桌面 Obsidian 中验证，不可用于真实资料。

## 1. 构建

```sh
npm ci                # 按锁文件安装锁定依赖
npm run typecheck     # tsc --noEmit
npm run build         # 类型检查后以 esbuild 生产模式输出根目录 main.js
npm test              # 当前全部单元与接线测试（替身 Vault，不访问真实 Vault）
```

安装所需的三个文件是根目录的 `main.js`、`manifest.json` 与 `styles.css`。`main.js` 由构建生成，不入库。

## 2. 安装到隔离测试 Vault（待人工执行）

仅使用新建的空白测试 Vault 与虚构资料。不要使用任何现有或真实的 Vault。

1. 在测试 Vault 中新建目录 `.obsidian/plugins/personal-profile-generator/`。
2. 将三个文件复制到该目录。目录名必须与 `manifest.json` 中的 `id` 一致。
3. 在 Obsidian 设置中开启社区插件。在部分 macOS 版本上，受限模式可能无法关闭，需人工确认。
4. 启用「个人 Profile 生成器」，在命令面板搜索「生成个人 Profile」。

## 3. 当前已验证与未验证

- 已验证（替身级）：命令注册、窗口复用、预览与确认经 Core 与 Template 生成单个 Markdown、唯一一次 create、卸载销毁，以及构建产物的烟测。
- 未验证：真实桌面宿主的加载与命令、中文输入法、文件系统与路径行为、最低宿主版本、同步盘与符号链接、外部 Agent 读取。这些须按 `docs/ACCEPTANCE.md` 在隔离桌面中执行。

## 4. 校验

发布候选的校验值记录在构建输出目录的 `SHA256SUMS.txt` 中。复制后请用 `shasum -a 256 -c SHA256SUMS.txt` 核对。
