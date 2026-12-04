# 个人 Profile 生成器

[English](README.md) · **简体中文**

**把愿意告诉 AI 的个人信息，保存成一份可携带的 Markdown。**

每次换一个 AI 助手，你可能都要重新介绍自己：在做什么、关心什么、喜欢怎样的回答。这个 Obsidian 桌面插件让你把这些背景整理到本地 Vault，按不同场景生成不同的 Profile，再挑一份交给你允许读取它的工具。

[下载 v0.1.0](https://github.com/Yleee1/obisidian-plugin/releases/download/v0.1.0/personal-profile-generator-0.1.0-248ff01.zip) · [使用教程](docs/USAGE.md) · [版本记录](https://github.com/Yleee1/obisidian-plugin/releases)

## 你可以用它做什么

- **给 AI 补充长期背景**：介绍你的工作、学习方向和沟通偏好，减少每次开新对话时重复说明。
- **按场景准备不同版本**：给工作助手一份职业 Profile，给学习助手一份学习 Profile。每次分别选择内容、预览和另存。
- **保留一份自己能编辑的资料**：生成的是普通 Markdown，放在你选择的 Vault 文件夹中，可以直接用 Obsidian 修改。

## 三步开始

1. 下载并解压 ZIP，将 `personal-profile-generator` 文件夹放进目标 Vault 的 `.obsidian/plugins/`。
2. 在桌面 Obsidian 打开该 Vault，进入 **设置 → 社区插件**，开启社区插件并启用 **个人 Profile 生成器**。
3. 在命令面板运行 **生成个人 Profile**，选择一个维度、填写一项资料并勾选 **写入**。核对预览和目标路径后，点 **确认新建文件**。

v0.1.0 通过 GitHub ZIP 手动安装。已在桌面 Obsidian 试装并生成 Profile。清单声明最低版本为 0.13.31，该最低版本尚未实测。 [详细安装与常见问题](docs/USAGE.md)

## 输出示例

下面是一份用虚构资料生成的 Profile，仅写入工作职责和日常习惯。

~~~~markdown
---
profile_schema: 1
---
# 个人 Profile

以下自述是用户提供的个人资料。

## 摘要
摘自 `work.role`

```text
我在纸舟工作室设计展板。
```

## 自述

### 职业与职责（work.role）
```text
我在纸舟工作室设计展板。
```

### 日常习惯（preferences.routines）
```text
有空时我会在午饭后散步。
```
~~~~

## 数据保存在你选择的位置

基础与身份、健康、学业、工作、兴趣、偏好与习惯都可以跳过。普通字段需要勾选 **写入**，健康字段还需要逐项确认。保存前可以核对完整 Markdown，已有同名文件时需要换名。

插件在本地生成文件，草稿仅留在当前会话内存中。是否把文件同步到云端、交给哪个 AI 客户端，以及该客户端是否保留资料，取决于你使用的服务和分享方式。

## 开发与反馈

需要 Node.js 22 或更新版本。在仓库根目录执行：

```sh
npm ci
npm run build
npm test
```

遇到问题时，可在 GitHub Issues 中附上 Obsidian 版本、系统、操作步骤和虚构示例，避免贴出个人资料。 [提交反馈](https://github.com/Yleee1/obisidian-plugin/issues)

[构建与测试说明](docs/INSTALL.md) · [规格索引](docs/README.md)
