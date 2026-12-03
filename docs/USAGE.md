# 个人 Profile 生成器使用教程

## 1. 安装和启用

1. 从 [v0.1.0 Release](https://github.com/Yleee1/obisidian-plugin/releases/tag/v0.1.0) 下载名为 `personal-profile-generator-0.1.0-248ff01.zip` 的附件。
2. 解压，把得到的 `personal-profile-generator` 文件夹复制到要使用的 Vault 的 `.obsidian/plugins/`。如果系统隐藏了 `.obsidian`，先在文件管理器显示隐藏文件。如果没有 `plugins`，在 `.obsidian` 里创建它。确认最终目录只有一层插件同名文件夹：

   ```text
   你的 Vault/
   └── .obsidian/
       └── plugins/
           └── personal-profile-generator/
               ├── main.js
               ├── manifest.json
               └── styles.css
   ```

3. 在桌面 Obsidian 中打开该 Vault，进入 **设置 → 社区插件**。如果开启了受限模式，先按界面提示开启社区插件，再在已安装列表中启用 **个人 Profile 生成器**。如果列表没刷新，重新打开该 Vault 或重启 Obsidian。 [Obsidian 社区插件说明](https://github.com/obsidianmd/obsidian-help/blob/master/en/Extending%20Obsidian/Community%20plugins.md)

## 2. 生成第一份 Profile

以下用一份虚构工作资料示范。

1. 打开命令面板（macOS 默认 `⌘P`，Windows 和 Linux 默认 `Ctrl+P`），搜索并运行 **生成个人 Profile**。
2. 勾选 **工作职业**，点 **继续填写**。选择 **职业与职责**，输入「我在纸舟工作室设计展板。」并勾选旁边的 **写入**。你可以只填这一项。
3. 点 **选择保存位置并预览**，选择当前 Vault 的根目录或一个已有文件夹。在 **文件名** 中输入「个人 Profile」，扩展名 `.md` 会自动加上。
4. 核对 **将新建** 的路径、纳入的字段数量和完整 **Markdown 源文**。如果修改资料、授权、文件名或位置，点 **更新预览** 再核对一次。
5. 点 **确认新建文件**。界面出现 **已新建** 后，按提示的路径在文件列表中打开笔记。这个示例应只出现你填写的工作资料，原文可在 **自述** 里找到。

## 3. 选择分享哪些资料

基础与身份、健康、学业、工作、兴趣、偏好与习惯都可跳过。普通字段填好后勾选 **写入**。健康字段还要勾选 **我同意将上面这项原文放入本次 Profile**，修改原文后需要重新确认。

生成结果是普通 Markdown。分享给 Agent 前，建议打开文件核对正文，再由你选择在哪个客户端提供哪一份文件。插件不会自动把资料上传或写入任何 Agent 的记忆。若要移除已保存的内容，直接在 Obsidian 编辑或删除相应笔记。已分享的副本需要分别管理。

## 4. 常见问题

| 现象 | 处理 |
| --- | --- |
| 已安装列表找不到插件 | 确认你打开的是复制了插件的那个 Vault，且 `manifest.json` 直接位于 `.obsidian/plugins/personal-profile-generator/` 中。重启 Obsidian 后再看列表。 |
| 命令面板找不到「生成个人 Profile」 | 检查是否已启用插件和命令面板，并确认社区插件未处于受限模式。 |
| 提示没有可写入的字段 | 至少填写一个非空字段并勾选 **写入**。健康字段还要单独确认。 |
| 预览过期或出现同名提示 | 修改内容或位置后点击 **更新预览**。如果已有同名文件，换名或改选目录再预览。 |
| 保存尚未结算或结果无法确认 | 先到文件列表核对目标路径。尚未结算时无法再次保存。如果长时间未结算，核对后再重开 Obsidian；如确需另存，重填、换名并预览。 |
| 想再做一份或修改已有文件 | 再做一份时关闭窗口，重新运行命令并换个文件名。修改已有文件可以直接用 Obsidian 编辑。 |
