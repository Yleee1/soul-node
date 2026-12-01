# T-006 · Claude 复审对照表

审查对象为 T-004 提交 `52743c8b52ad3c9c70aa58613ecea9f623097690`。以下按 T-005 报告原编号列出修订。文件位置相对 docs/，行号对应本轮候选稿。「已修订」仅指规格和可执行判据已补齐，桌面结果待实现后验证。

| # | 处置 | 规格定位 | 复核方式 |
| --- | --- | --- | --- |
| 1 | 已修订。preview 显式接收不可变草稿和目标，revision、请求序号及 token 共同约束提交。 | INTERFACES.md:24、34 | ACCEPTANCE.md:23，调换预览返回顺序并改回原值。 |
| 2 | 已修订。保存前逐项同意；保存后用户手动编辑或删除，健康授权、另存和成功处说明副本独立。 | UI_PROPOSAL.md:26、33、41 | ACCEPTANCE.md:22，分别核对旧文件、新文件和外部夹具。 |
| 3 | 已修订。成功清空，新开命令重填，同名须手动改名并重新预览。 | SPEC.md:15、UI_PROPOSAL.md:41 | ACCEPTANCE.md:22，从默认重名走到第二个文件。 |
| 4 | 已修订。调用前拒绝、调用后抛错和挂起分开呈现；关窗可核对，pending 锁跨窗口保留。 | INTERFACES.md:38、48 | ACCEPTANCE.md:26，分别模拟挂起、成功、拒绝与迟到结果。 |
| 5 | 已修订。只比较所选父目录 children 的完整名称，统一 NFC 及 ASCII 大小写。 | CONSTRAINTS.md:9 | ACCEPTANCE.md:25，覆盖同级文件、目录、规范等价及其他目录对照。 |
| 6 | 已修订。原名先验字符集合与 1–48 个 Unicode 码点上限，再检完整路径。 | CONSTRAINTS.md:7 | ACCEPTANCE.md:24，验证边界、特殊空格和反斜杠。 |
| 7 | 已修订。组字 Esc 仅由输入法处理，普通关闭仍丢弃草稿。 | UI_PROPOSAL.md:37 | ACCEPTANCE.md:21，macOS 中文输入法手工复测待执行。 |
| 8 | 已修订。预览显示非空已填但未纳入数；正文不包含排除项。 | INTERFACES.md:36、UI_PROPOSAL.md:31 | ACCEPTANCE.md:23，核对三项计数及零纳入时的提示。 |
| 9 | 已修订。标题下新增一行固定资料说明，未发布格式沿用 schema 1；阅读端行为需分别实测。 | INTERFACES.md:30、DEVELOPMENT_REQUIREMENTS.md:42 | ACCEPTANCE.md:12、27，分别核对说明、原文和读取端的行为。 |
| 10 | 已修订。要求桌面标志为 true，区分 create 的 API 下限与待验证的最低宿主版本。 | CONSTRAINTS.md:11 | ACCEPTANCE.md:7，检查 manifest 并在候选最低版本加载。 |
| 11 | 已标注，登记待总控。根 README、PLAN 为历史提案；当前分支任务表仅列 T-001，变更表未登记本次范围变化，两表归总控维护。 | README.md:3、16 | 总控将 T-004 范围变更、T-005 审查与 T-006 修订及后续审批登记到项目记录。 |
| 12 | 已修订。为每个预检码、写入状态和终态规定条件；并发确认先判 busy，已消费 token 在结算后判 stale。 | INTERFACES.md:40 | ACCEPTANCE.md:11、23–26，使用不同夹具触发每种状态。 |
| 13 | 已修订。根传空串并取 getRoot()，根下文件路径不含前导斜杠；其他目录拼一次分隔符。 | CONSTRAINTS.md:5 | ACCEPTANCE.md:11、24，分别验证根、子目录和非法根表示。 |

T-007 已对 `9f7dde3` 复审，结论无批准阻塞。上表保留 T-006 当时的处置及定位。批准稿补齐保存未结算时的提示、无摘要时也适用的固定说明，并登记 [任务](../tasks/TASKS.md) 和 [变更](../tasks/CHANGE_REQUESTS.md)。中文输入法与宿主事件顺序、文件系统折叠和规范化、并发抢建与挂起、最低桌面版本、长文本耗时及外部 Agent 的实际响应均待实测。
