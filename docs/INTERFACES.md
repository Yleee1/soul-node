# Profile v1 · 候选数据契约

字段唯一键为[字段矩阵](DEVELOPMENT_REQUIREMENTS.md)的前缀、点和短名。中文标签用于显示。字段目录由 Core 发布，包含稳定键、标签、顺序和健康标志。不得从用户输入构造键或标题。

```ts
type Entry = Readonly<{ key: string; value: string }>
type FieldInput = {
  selected: boolean; value: string; include: boolean
  healthConsentRevision?: number; valueRevision: number
}
type Draft = {
  dimensions: ReadonlySet<string>; fields: ReadonlyMap<string, FieldInput>
}
type Target = { folderPath: string; basename: string }
type Snapshot = Readonly<{ token: string; path: string; source: string;
  count: number; healthCount: number }>
type Issue = 'empty' | 'invalid' | 'unavailable' | 'occupied' | 'busy' | 'stale'
type SaveResult = { kind: 'created'; path: string } |
  { kind: 'blocked'; issue: Issue } | { kind: 'uncertain'; path: string }

declare function project(draft: Draft): readonly Entry[]
declare function render(entries: readonly Entry[]): string
declare function preview(target: Target): Promise<Snapshot | Issue>
declare function confirm(token: string): Promise<SaveResult>
```

**project** 按目录顺序仅输出当前选中维度及字段、include 为真且非全空白的项。health 另需本会话逐项同意版本等于当前值版本。值变动递增版本，撤回同意或关闭写入即清除同意版本。界面只显示已选择的字段；退出时清理值和授权。渲染器只获得过滤后的列表，无权接触草稿。核心禁止重复键。

**render** 遵循[完整样例](DEVELOPMENT_REQUIREMENTS.md)。UTF-8 无 BOM，行尾 LF，文件末尾一个 LF。固定 frontmatter 只有整数 profile_schema，v1 为 1。一级标题固定「个人 Profile」。摘要按 basic.intro、work.role、study.goal 顺序取首个已纳入字段，逐字摘录整项并标注其键；三者均缺省时整个「摘要」节省略。「自述」节内各项标题为固定中文标签加全角括号内稳定键。字段只在自述节计数一次。按样例的节间空行与标题顺序生成。

每个值独立置于带 text 标记的反引号围栏中。围栏长度取 3 和「值中最长连续反引号数加 1」的较大者。值只将 CRLF、CR 规范为 LF，保留前后空格、换行及语义；写在起始围栏后换行，接完整值，再加一个结构性 LF 和闭合围栏。抽取时去掉这一个结构换行，保留原值末尾换行。HTML、标题、链接、冒号、三反引号等都是字面值。两个读者均应先识别围栏边界再解析标题。空值与未授权字段连键名一起省略，显式填写「没有」「不确定」仍是原文。不得生成推断、诊断或补全。格式变更若破坏提取规则则提升 schema 版本；读取方遇未知版本报告不支持，不套用 v1。

**preview / confirm** 属于当前 Vault 会话。preview 用同一版本草稿和选定目标生成快照，检查返回前会话仍有效，并让 UI 以纯文本显示 source。token 绑定该快照、当前 Vault、活动会话；任何编辑或更新预览使旧 token 失效。confirm 同步检查、消费并锁住 token，异步复查父目录、目标及会话有效性，然后将原快照 source 直接传给 create。宿主确认新建方返回 created；明确占用为 blocked，无法判断是否落盘为 uncertain。禁止 UI 通过 confirm 传入替换正文或路径。
