# 任务登记

| 任务 ID | 负责人 | 基础提交 / 分支 | 依赖及门槛 | 状态 | 验收 ID | 交付物 |
| --- | --- | --- | --- | --- | --- | --- |
| T-001 | Bootstrap | `6102e5355c9f6403eb8f9e7512115ad16ce70748` / `chore/bootstrap` | 初始 README、PLAN 和协作规范 | 完成 | 无 | Bootstrap 管理文档已合入本地 main（`f8ec942`） |
| T-002 | Architect | `f8ec942` / `docs/spec-v1` | T-001 | 完成 | 历史候选 | 首稿 `ad2cdc5`，已被 Profile 方向替代 |
| T-003 | Claude | `ad2cdc5` / `docs/spec-v1` | T-002 | 取消 | 历史候选 | 登录失败，旧范围已被 T-004 替代 |
| T-004 | Architect | `ad2cdc5` / `docs/spec-v1` | CR-001 | 完成 | PA-01 至 PA-09 | Profile 需求表、规格和 UI 草图 `52743c8` |
| T-005 | Claude | `52743c8` / `docs/spec-v1` | T-004，UI 与保存规则获确认 | 完成 | PA-01 至 PA-09 | 独立审查，列出 13 项问题 |
| T-006 | Architect | `52743c8` / `docs/spec-v1` | T-005，修订方向获确认 | 完成 | PA-01 至 PA-09 | 修订规格 `9f7dde3` |
| T-007 | Claude | `9f7dde3` / `docs/spec-v1` | T-006 | 完成 | PA-01 至 PA-09 | 只读复审，无批准阻塞 |
| T-008 | Integration | `a27af37` / `integration/v1` | 规格已批准（`a27af37`）；骨架与共享契约，不含业务功能 | 完成（已合入 `integration/v1`，`f55d7d1`） | PA-01 至 PA-09（骨架阶段不覆盖业务判据） | 工程骨架、`src/types` 初始契约、`docs/SCAFFOLD.md` |
| T-009 | QA | `a27af37` / `test/acceptance-v1` | 规格已批准 | 完成（计划） | PA-01 至 PA-09 | 验收矩阵与虚构夹具 `745082b`；TEST_PLAN 状态为「已计划 / 未执行」 |
| T-011 | Core | `f55d7d1` / `feature/vault-generator` | T-008 | 完成（已合入，`062d69a`） | PA-02、PA-03、PA-05、PA-07 | Core 会话与 Vault 新建 `3da5e19` |
| T-012 | Template | `f55d7d1` / `feature/template-engine` | T-008 | 完成（已合入，`0247365`） | PA-06 | Markdown 纯函数渲染 `56da488` |
| T-013 | Integration | `f55d7d1` 起 / `integration/v1` | T-011、T-009 固定 | 完成 | 无 | 预集成合并 Core `3da5e19` 与 QA `745082b`，HEAD `87b4b9a` |
| T-014 | QA（独立测试） | `98abbde`（含 `56da488`）/ `test/acceptance-v1` | Core、Markdown 已合入 | 完成（已纳入 `integration/v1`，`fbbcca5`） | PA-01 至 PA-09 自动化范围 | 跨模块独立 Node 测试 `446419b` 的 cherry-pick |
| T-015 | Integration | `f55d7d1` 起 / `integration/v1` | T-012 固定 | 完成 | 无 | Markdown 合入 `0247365`；桌面路径勘验，未启动 Obsidian |
| T-016 | Integration | `764a8b0`（UI）/ `integration/v1` | UI 固定、T-013 | 完成（待审查） | PA-01、PA-02、PA-03、PA-05、PA-07（替身级） | UI 合入 `59b737e`；入口接线 `a618084` |
| T-017 | Integration | `a618084` / `integration/v1` | T-014、T-016 | 待审查 | PA-01 至 PA-09（替身与自动化；桌面未执行） | 合入 T-014 测试；manifest 最低版本收敛为 0.13.31；候选重建 |
| T-010 | 未登记 | — | — | 未登记，待总控补录 | — | UI 任务编号未在本分支登记；UI 提交为 `764a8b0` |
| T-018 | Claude（独立审查） | `a618084` / 只读 | T-016 | 完成（报告已交付） | PA-01 至 PA-09 | 审查报告列出 F1 至 F4；未发现阻断级缺陷，报告为只读，不构成实现批准 |
| T-019 | Integration | `9278fac` / `integration/v1` | T-018 | 待审查 | PA-02、PA-03、PA-05、PA-07（替身级回归） | 修复 F1 至 F4，重打 0.1.0 试装 ZIP；修复复审未取得 |

v1 规格审批见 [规格索引](../docs/README.md)。待用户指示启动实施后，以本地 `main` 上获批规格为基础安排开发与验收。开发和测试成果提交后进入集成、回归和代码审查。合并与发布须经用户批准。

任务状态可用待执行、执行中、阻塞、待审查、待验收、完成、取消。派发记录包含 `task_id`、`role`、`objective`、`base_commit`、`branch`、`model`、`reasoning_effort`、`required_context`、`allowed_paths`、`forbidden_actions`、`acceptance_ids` 和 `deliverables`，字段定义见 [协作规范第 9 节](../PROJECT_ORCHESTRATOR.md#9-worker-任务下发模板)。
