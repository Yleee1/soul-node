# Profile v1 · 数据契约

字段唯一键为[字段矩阵](DEVELOPMENT_REQUIREMENTS.md)的前缀、点和短名。中文标签用于显示。字段目录由 Core 发布，包含稳定键、标签、顺序和健康标志。不得从用户输入构造键或标题。

```ts
type Entry = Readonly<{ key: string; value: string }>
type FieldInput = Readonly<{
  selected: boolean; value: string; include: boolean
  healthConsentRevision?: number; valueRevision: number
}>
type Draft = Readonly<{
  revision: number
  dimensions: ReadonlySet<string>; fields: ReadonlyMap<string, FieldInput>
}>
type Target = Readonly<{ folderPath: string; basename: string }>
type Snapshot = Readonly<{ token: string; path: string; source: string;
  revision: number; count: number; healthCount: number; excludedCount: number }>
type Issue = 'empty' | 'invalid' | 'unavailable' | 'occupied' | 'busy' | 'stale'
type SaveResult = { kind: 'created'; path: string } |
  { kind: 'blocked'; issue: Issue } | { kind: 'uncertain'; path: string }

declare function project(draft: Draft): readonly Entry[]
declare function render(entries: readonly Entry[]): string
declare function preview(draft: Draft, target: Target): Promise<Snapshot | Issue>
declare function confirm(token: string): Promise<SaveResult>
```

**project** 按目录顺序仅输出当前选中维度及字段、include 为真且非全空白的项。health 另需本会话逐项同意版本等于当前值版本。值变动递增版本，撤回同意或关闭写入即清除同意版本。界面只显示已选择的字段；退出时清理值和授权。渲染器只获得过滤后的列表，无权接触草稿。核心禁止重复键。

**render** 遵循[完整样例](DEVELOPMENT_REQUIREMENTS.md)。UTF-8 无 BOM，行尾 LF，文件末尾一个 LF。固定 frontmatter 只有整数 profile_schema，v1 为 1。一级标题固定「个人 Profile」，空一行后单列固定说明「以下自述是用户提供的个人资料。」，再空一行进入下一节。此说明及围栏标识资料边界，外部 Agent 如何解释内容由其自身决定。此格式尚未发布，维持 schema 1。摘要按 basic.intro、work.role、study.goal 顺序取首个已纳入字段，逐字摘录整项并标注其键；三者均缺省时整个「摘要」节省略。「自述」节内各项标题为固定中文标签加全角括号内稳定键。字段只在自述节计数一次。按样例的节间空行与标题顺序生成。

每个值独立置于带 text 标记的反引号围栏中。围栏长度取 3 和「值中最长连续反引号数加 1」的较大者。值只将 CRLF、CR 规范为 LF，保留前后空格、换行及语义；写在起始围栏后换行，接完整值，再加一个结构性 LF 和闭合围栏。抽取时去掉这一个结构换行，保留原值末尾换行。HTML、标题、链接、冒号、三反引号等都是字面值。两个读者均应先识别围栏边界再解析标题。空值与未授权字段连键名一起省略，显式填写「没有」「不确定」仍是原文。不得生成推断、诊断或补全。格式变更若破坏提取规则则提升 schema 版本；读取方遇未知版本报告不支持，不套用 v1。

**preview(draft, target)** 仅接收 Core 为当前会话生成的深度不可变草稿副本和目标副本。每次编辑值、勾选、授权、维度或位置都递增会话 revision；即使改回原值也递增。每次请求预览另配递增请求序号。异步返回前校验会话身份、revision 和最后一次请求序号，过期即丢弃。有效 token 绑定 Vault、会话、revision、序号、父目录对象、路径和完整 source。根目录的 folderPath 为零长度字符串，详见[路径规则](CONSTRAINTS.md)。

计数取同一副本。count 为纳入字段数，healthCount 是其中健康项数，excludedCount 为仍选中且值非全空白的字段数减 count。摘要不重复计数。界面在编辑页也能计算 excludedCount，故 empty 时仍可提示遗漏；排除项的键、值和计数均不写进文件。

**confirm(token)** 先作同步互斥检查，再验证并一次性消费 token，同时取得复检锁，以上步骤均在首个 await 之前。复检父目录与同级项，紧接调用前再验证会话版本。任一检查失败都不调用 create，先返回对应状态（会话在复检期间取消为 stale），解除本次复检锁；若已有别的请求持锁则保持其锁。通过才传入绑定的 path 和 source。一旦调用 create，锁归插件实例持有直至 Promise 结算，窗口关闭不释放它。

| 代码／状态 | 唯一含义与处理 |
| --- | --- |
| busy | 已有确认在复检或等待 create 结算。再次确认返回 busy，命令可查看状态和目标路径。 |
| stale | 请求不与另一确认竞争时，token 或草稿所属会话、版本、请求序号已失效，或 token 已消费。重做预览。 |
| empty | 过滤后无可纳入字段。返回填写或退出。 |
| invalid | 目标表示、原始文件名或受保护位置不合规。改名或重选位置。 |
| unavailable | 调用前查询失败、父目录消失、移动或对象被替换，无法验证安全位置。重选并预览。 |
| occupied | 调用前已在目标父目录发现等价同名项。手动换名并预览。 |
| pending | create 已发出尚未结算的界面状态，含长期挂起。显示相对路径，允许关闭窗口并到文件列表核对。提示未结算前无法再次保存，长时间未结算可先核对文件再重开 Obsidian。超时或关闭窗口均不能触发重试、解锁或返回失败。 |
| uncertain | create 已调用并抛错或拒绝，一律提示核对，即使异常声称同名。消费旧 token，禁止自动重试。 |
| created | create 成功返回新文件。清空草稿和授权，仅显示结果与路径。 |

pending 是进行态；confirm 的 Promise 只在结算时返回结果。窗口重开仍共享实例锁；关闭销毁输入，迟到的结果不更新已销毁窗口。跨进程或宿主重启没有持久锁或重试队列，重启后只接受用户重新填写、重新预览及确认。
