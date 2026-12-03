# 个人 Profile 生成器

这是一个 Obsidian 桌面插件。你可以选填基础与身份、健康、学业、工作、兴趣或日常偏好，预览并生成一份个人资料 Markdown。生成的文件可以像其他笔记一样阅读、编辑，也可以由你交给获准读取它的 Agent。

[下载 v0.1.0 安装包](https://github.com/Yleee1/obisidian-plugin/releases/download/v0.1.0/personal-profile-generator-0.1.0-248ff01.zip) · [完整使用教程](docs/USAGE.md) · [发布记录](https://github.com/Yleee1/obisidian-plugin/releases)

## 快速开始

1. 下载并解压 ZIP，把整个 `personal-profile-generator` 文件夹放入 Vault（笔记库）的 `.obsidian/plugins/` 目录。
2. 打开这个 Vault，在 **设置 → 社区插件** 中启用社区插件，再启用 **个人 Profile 生成器**。
3. 在命令面板运行 **生成个人 Profile**。选一个维度，填写一项资料并勾选 **写入**，核对 Markdown 预览后选择 **确认新建文件**。

v0.1.0 通过 GitHub ZIP 手动安装，适用于桌面版。发布包已通过一次桌面试装和 Profile 生成验证，清单中声明的最低版本 0.13.31 尚未实测。

## 资料与文件

- 只有勾选 **写入** 的非空字段才会进入文件。健康字段还需要你逐项确认。
- 草稿仅保存在当前窗口的内存中。取消或关闭后，草稿会清空。
- 插件在当前 Vault 新建普通 Markdown，遇到同名文件需换名。插件本身不联网，是否同步或分享由你决定。

## 开发

需要 Node.js 22 或更新版本。运行 `npm ci`、`npm run build` 和 `npm test`。详见[构建与测试说明](docs/INSTALL.md)和[规格索引](docs/README.md)。
