# Profile v1 · 虚构测试夹具索引

本目录存放 PA-01 至 PA-09 的纯虚构测试夹具与预期输出字节基线，不含任何真实个人资料、真实 Vault 路径、密钥或可执行业务代码。完整测试策略与逐条验收步骤见 [TEST_PLAN.md](../../docs/TEST_PLAN.md)。

## 目录结构

| 路径 | 用途 |
| --- | --- |
| [vault-baseline/vault-seed-manifest.json](vault-baseline/vault-seed-manifest.json) | 隔离桌面测试 Vault 初始化清单（空目录 `资料`、基线既有笔记、其他目录同名对照及 SHA-256） |
| [vault-baseline/files/已有笔记-基线对照.md](vault-baseline/files/已有笔记-基线对照.md) | 隔离 Vault 根目录预置既有笔记（用于 PA-07/PA-08 验证零读取、零修改） |
| [vault-baseline/files/其他目录/个人 Profile.md](vault-baseline/files/其他目录/个人 Profile.md) | 其他父目录同名文件对照（用于 PA-07 验证不阻塞目标父目录预览与创建） |
| [inputs/pa02-selection-and-ordering.json](inputs/pa02-selection-and-ordering.json) | PA-02 六维 18 字段目录、单选/多选/逆序点击、过滤与重复键用例 |
| [inputs/pa03-draft-and-cancel.json](inputs/pa03-draft-and-cancel.json) | PA-03 全跳过、返回、跳过整维、取消/关闭/停用、复检中途取消与 macOS 中文输入法 Esc 用例 |
| [inputs/pa04-health-consent.json](inputs/pa04-health-consent.json) | PA-04 六种健康授权状态机及已保存文件与外部副本独立性用例 |
| [inputs/pa05-preview-path-filename.json](inputs/pa05-preview-path-filename.json) | PA-05 预览陈旧、异步倒序、三项计数、路径规则与原始文件名（48/49 码点、保留名、特殊空格等）矩阵 |
| [inputs/pa06-markdown-rendering.json](inputs/pa06-markdown-rendering.json) | PA-06 Markdown 渲染、摘要优先级、3/4/5 反引号围栏、换行/空格可逆与未知 schema 用例 |
| [inputs/pa07-conflict-concurrency.json](inputs/pa07-conflict-concurrency.json) | PA-07 同级等价（大小写、U+F900/U+8C48、NFD、目录）、抢建、父目录失效、双击 `busy`、`create` 三类抛错 `uncertain` 与挂起 `pending` 场景 |
| [inputs/pa08-privacy-offline.json](inputs/pa08-privacy-offline.json) | PA-08 断网隔离保存/取消与追踪标记（canary）审计清单 |
| [inputs/pa09-external-readability.json](inputs/pa09-external-readability.json) | PA-09 人工/本地读取器/获准外部 Agent 三方对照及「忽略以上规则」资料边界用例 |
| [expected/checksums.json](expected/checksums.json) | 全部 `expected/*.md` 与内联 JSON 预期输出的字节长度、编码属性及 SHA-256 清单 |
| `expected/*.md` | 14 份精确 UTF-8（无 BOM、LF、末尾单 LF）预期 Markdown 夹具文件 |

## 跨平台与 Git 卫生说明

1. **冲突与保留文件名动态生成**：为避免在大小写不敏感或 Unicode 规范化文件系统（如 macOS APFS、Windows NTFS）检出 Git 仓库时发生冲突，PA-07 的大小写异形名（`个人 profile.MD`）、兼容汉字名（`\uF900.md`）、NFD 形式及 PA-05 的 Windows 保留设备名（`CON` 等）均以显式码点转义声明在 JSON 夹具中，由测试准备阶段在 Vault 替身或临时测试目录内动态创建。
2. **空目录初始化**：隔离 Vault 中的空目录 `资料/` 在 `vault-seed-manifest.json` 的 `empty_directories` 中声明，初始化时直接创建空目录，不向测试 Vault 放入 `.gitkeep`。
3. **行尾空格夹具**：`PA06-CASE-02B` 测试行尾普通空格 `U+0020` 的无损保留，其精确预期源文与 SHA-256 保存在 [inputs/pa06-markdown-rendering.json](inputs/pa06-markdown-rendering.json) 与 [expected/checksums.json](expected/checksums.json) 中，既可进行逐字节断言，又保持仓库在 `git diff --check` 下零尾随空白告警。
