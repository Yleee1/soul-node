# Profile v1 · 隐私、文件与兼容约束（候选）

**数据范围。** 用户可主动在插件内填写真实自述，包括健康信息。草稿、同意记录和预览仅在一次内存会话中保留。不得调用插件设置存储、localStorage、遥测、远程服务或日志保存输入、路径、摘要和生成正文。无需搜索既有笔记或读取其正文。健康字段仅在用户逐项确认后进入明文文件；自由文本可能含任意个人信息，用户可在完整源文中检查。保存后用户自行在 Obsidian 编辑健康内容或删除文件。撤回本次勾选和另存只影响本次输出，既有文件及已提供给外部读取方的副本独立存在。其他插件、同步及外部客户端的权限由用户决定。本插件不会代为授权、上传或注入记忆。

**目标位置。** 从当前 Vault 元数据选择已存在、可见的正常文件夹或根。排除任何隐藏路径段与当前 vault.configDir 子树。根目录内部以 `folderPath = ""` 表示，通过 vault.getRoot() 取得对象；根下路径为 basename + ".md"，其他目录用 folderPath + "/" + basename + ".md"。拒绝 "/" 替代根，以及绝对路径、空段、跳转段和反斜杠。预览保存选定的父目录对象及当时路径。

**原始文件名。** 先按 Unicode 码点计数（1 至 48，未含扩展名），逐码点只接受 Unicode Script=Han、ASCII 字母数字、普通空格 U+0020、下划线及连字符。首尾空格、忽略 ASCII 大小写后的 CON、PRN、AUX、NUL、COM1–9、LPT1–9 均拒绝。原始输入先校验，不修剪、不作 NFC 替换，不先调用 normalizePath；NBSP、窄不换行空格和反斜杠即使可被宿主转换也一律拒绝。追加固定 .md 后只用 normalizePath 检查完整候选路径，若其改变路径则重选。

**创建语义。** 预览和提交各枚举一次已选 TFolder.children，将目标完整文件名和每个同级项的 name（含扩展名）先 NFC，再把 ASCII A–Z 映射到 a–z，逐码点相等即 occupied。规则覆盖文件和目录，不依赖按路径精确查询来排除异形名称。确认前复查父文件夹仍是原选对象且路径未变。只调用一次 Vault.create(path, source)，不用可能覆盖的 adapter.write、modify 或其他回退。宿主类型声明注明目标已存在时 create 会抛错。路径查询只包含 Vault 可见项，检查至写入之间有竞态；权限错误、外部并发或写后抛错不足以证明文件未创建。调用前按[状态契约](INTERFACES.md)拒绝；create 已调用后的任何抛错均报告 uncertain，未结算保持 pending，禁止自动覆盖、删除或重试。[Vault 开发指南](https://docs.obsidian.md/Plugins/Vault) · [官方 API 类型声明](https://github.com/obsidianmd/obsidian-api/blob/master/obsidian.d.ts)

**支持范围。** 首版限本地普通桌面 Vault，manifest 必须写入 `isDesktopOnly: true` 及实测确定的 `minAppVersion`。官方类型标注 Vault.create 自 0.9.7 起提供；它只是单个 API 的版本依据。集成时在隔离库验证 manifest、命令与 Modal、目标路径、中文文件名和 UTF-8 字节。符号链接／重解析点、同步盘并发、不同文件系统的大小写行为均待实测，不能根据可见路径断言磁盘隔离；无法保证不覆盖的平台或位置须限制支持并交总控。最低 Obsidian 版本、桌面系统矩阵与长文本下的预览耗时阈值待实测确定。运行时无需外部依赖服务。[构建与隔离加载指南](https://docs.obsidian.md/Plugins/Getting%20started/Build%20a%20plugin) · [官方示例](https://github.com/obsidianmd/obsidian-sample-plugin)
