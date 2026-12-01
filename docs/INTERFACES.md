# v1 候选模块接口

以下为内部 TypeScript 契约草案。Path 是通过规范校验后的 Vault 根相对路径（没有前导斜杠）。插件实例持有宿主 Vault；UI 不传 Vault 句柄、任意 Markdown 或路径清单给写入器。

```ts
type Path = string
type Domain = 'body' | 'interest' | 'study' | 'language'
type Options = { root: string; domains: readonly Domain[] }
type Entry =
  | { kind: 'dir'; path: Path; purpose: string }
  | { kind: 'note'; path: Path; purpose: string; markdown: string; links: readonly Path[] }
type Plan = { version: 1; home: Path; entries: readonly Entry[] }
type Issue = { code: 'selection' | 'path' | 'duplicate' | 'occupied' |
  'parent' | 'stale' | 'io' | 'busy'; path?: Path }
type Preview = { token: string; plan: Plan; issues: readonly Issue[] }
type ItemResult = { path: Path; state: 'created' | 'blocked' | 'uncertain' |
  'unattempted'; issue?: Issue }
type Result = { state: 'complete' | 'stopped' | 'failed'; items: readonly ItemResult[] }
type Confirmation = { kind: 'result'; result: Result } |
  { kind: 'review'; preview: Preview } | { kind: 'rejected'; issue: Issue }

declare function buildPlan(input: Options): Plan | Issue
declare function inspect(plan: Plan): Promise<readonly Issue[]>
declare function preview(input: Options): Promise<Preview | Issue>
declare function confirm(token: string): Promise<Confirmation>
```

模板模块接收稳定领域 ID 与校验过的根路径，返回该领域两页的 Entry 数据。计划器决定首页和目录、统一链接与顺序，不读宿主状态。每条 links 存实际 .md 路径，用于核对 markdown 中的双链和预览。示例：选 language 时，Home 的唯一出链为 `个人知识库/语言/学习计划.md`；该入口的出链为 Home 和同目录的练习记录模板。完整路径只用于定址，显示名用领域名或页面标题。

preview 成功后会话保管深度只读的 Plan 及可见项的检查结果；token 只在当前 Vault、会话、版本和最后一次有效预览内有意义。预览数据是只读视图。改选、返回、关闭或抢先完成的新预览都会使旧 token 失效。confirm 在首个 await 之前验证并消费 token、取得锁；拒绝项不产生文件。复检有冲突时返回 review，刷新检查结果和 token；报告含 issues 时禁止确认，直到重新检查通过。输入错误无计划，I/O 检查异常也不可提交。

写入器逐条 await，只使用该计划的 path 和 markdown。正常 resolve 后记 created；明确占用或父级异常记 blocked；宿主创建抛错且无法判定是否落盘记 uncertain，提示用户核对。剩余项记 unattempted。结果与计划路径逐项一一对应。仅所有项均 created 时返回 complete，并将本次创建返回的首页 TFile 交给入口；打开失败独立提示。停止请求在两次创建之间生效。失败或停止后的重试回到编辑，禁止沿用旧 token。将来若改变目录、内容或错误语义，须修订契约版本、关联验收并重新审查；没有磁盘计划需要迁移。
