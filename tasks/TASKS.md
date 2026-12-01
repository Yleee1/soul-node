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
| T-008 | Integration | `a27af37` / `integration/v1` | 规格已批准（`a27af37`）；骨架与共享契约，不含业务功能 | 待审查 | PA-01 至 PA-09（骨架阶段不覆盖业务判据） | 工程骨架、`src/types` 初始契约、`docs/SCAFFOLD.md`，提交见 Worker 回传 |

v1 规格审批见 [规格索引](../docs/README.md)。待用户指示启动实施后，以本地 `main` 上获批规格为基础安排开发与验收。开发和测试成果提交后进入集成、回归和代码审查。合并与发布须经用户批准。

任务状态可用待执行、执行中、阻塞、待审查、待验收、完成、取消。派发记录包含 `task_id`、`role`、`objective`、`base_commit`、`branch`、`model`、`reasoning_effort`、`required_context`、`allowed_paths`、`forbidden_actions`、`acceptance_ids` 和 `deliverables`，字段定义见 [协作规范第 9 节](../PROJECT_ORCHESTRATOR.md#9-worker-任务下发模板)。
