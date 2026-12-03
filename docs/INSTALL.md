# 构建与测试安装

如果你只想安装和使用插件，请读[使用教程](USAGE.md)。本页用于从源码构建并验证开发版本。

## 构建

使用 Node.js 22 或更新版本，在仓库根目录执行：

```sh
npm ci
npm run typecheck
npm run build
npm test
```

构建输出 `main.js`。安装文件为 `main.js`、`manifest.json` 和 `styles.css`，其中 `main.js` 由构建生成，仓库中不提交此产物。

## 加载开发版本

1. 新建一个空白测试 Vault。
2. 把三个安装文件复制到测试 Vault 的 `.obsidian/plugins/personal-profile-generator/`。
3. 按[启用步骤](USAGE.md#1-安装和启用)启用插件，运行 **生成个人 Profile**，使用虚构资料核对预览和保存结果。改动代码后重新构建、复制文件，并在 Obsidian 中重新加载插件。

## 发布验证范围

v0.1.0 发布包对应 `248ff01`，已通过 110 项自动测试。用户在桌面 Obsidian 中试装并确认可以生成 Profile。清单要求桌面版，声明最低版本为 0.13.31，该最低版本尚未实测。中文输入法 Esc、不同文件系统的同名行为和外部 Agent 读取等专项仍需按[测试计划](TEST_PLAN.md)验证。

[发布页](https://github.com/Yleee1/obisidian-plugin/releases/tag/v0.1.0)记录了发布 ZIP 的 SHA-256，可用 `shasum -a 256 <安装包文件>` 比对。
