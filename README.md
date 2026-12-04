# Personal Profile Generator

**English** · [简体中文](README.zh-CN.md)

**Keep the personal context you want to share with AI in a portable Markdown file.**

Switching AI assistants often means introducing yourself again: what you work on, what matters to you, and how you like to receive answers. This Obsidian desktop plugin helps you keep that background in your local vault. You can make a separate profile for each use case and share only the file you choose.

[Download v0.1.0](https://github.com/Yleee1/obisidian-plugin/releases/download/v0.1.0/personal-profile-generator-0.1.0-248ff01.zip) · [User guide (Chinese)](docs/USAGE.md) · [Release history](https://github.com/Yleee1/obisidian-plugin/releases)

## What you can do

- **Give your AI assistant reusable context.** Include your work, learning goals, or communication preferences so you can spend less time repeating them.
- **Make a profile for each use case.** Give a work assistant your professional background and a study assistant your learning goals. Choose, preview, and save each profile separately.
- **Keep an editable copy.** The plugin creates a regular Markdown file in the vault folder you select. Open and edit it in Obsidian like any other note.

## Quick start

1. Download and unzip the release asset. Copy the entire `personal-profile-generator` folder into `.obsidian/plugins/` in your vault.
2. Open the vault in Obsidian desktop. In **Settings → Community plugins**, enable community plugins and switch on **个人 Profile 生成器**.
3. Run **生成个人 Profile** from the command palette. Select a category, fill in a field, and check **写入** (Include). Review the Markdown preview and destination, then select **确认新建文件** (Create file).

The v0.1.0 plugin interface is in Chinese. The ZIP was tried in Obsidian desktop and successfully generated a profile. The declared minimum Obsidian version, 0.13.31, has yet to be tested. [Detailed setup and troubleshooting (Chinese)](docs/USAGE.md)

## Example output

This is the Markdown produced by the current release using fictional work and routine details. The section labels are in Chinese, and the text you enter appears in your own words.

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

## Privacy and storage

All categories are optional: identity, health, education, work, interests, and preferences and routines. To include a field, select **写入**. Health fields also require separate confirmation for each entry. Review the full Markdown before saving. If a file already exists at the destination, choose a different name.

The plugin creates files locally and keeps drafts in memory for the current session. You decide which clients receive a copy. Sync and retention depend on the services you use and how you share the file.

## Development and feedback

Use Node.js 22 or later. From the repository root, run:

```sh
npm ci
npm run build
npm test
```

When reporting a problem, include your Obsidian version, operating system, steps to reproduce it, and a fictional example. [Report an issue](https://github.com/Yleee1/obisidian-plugin/issues)

[Build and test instructions (Chinese)](docs/INSTALL.md) · [Specification (Chinese)](docs/README.md)
