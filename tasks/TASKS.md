# 任务登记

| 任务 ID | 负责人 | 基础提交 / 分支 | 依赖及门槛 | 状态 | 验收 ID | 交付物 |
| --- | --- | --- | --- | --- | --- | --- |
| T-001 | Bootstrap | `6102e5355c9f6403eb8f9e7512115ad16ce70748` / `chore/bootstrap` | 初始 README、PLAN 和协作规范 | 待审查 | 无 | Bootstrap 管理文档、单独提交和验证证据 |

后续阶段尚待总控调度。先由用户批准 Bootstrap 合并，再启动规格设计和独立审查。用户批准规格并合并至 `main` 后，以含批准规格的提交为基础安排验收测试与开发。开发和测试成果提交后进入集成、回归和代码审查。合并与发布须经用户批准。

任务状态可用待执行、执行中、阻塞、待审查、待验收、完成。派发记录包含 `task_id`、`role`、`objective`、`base_commit`、`branch`、`model`、`reasoning_effort`、`required_context`、`allowed_paths`、`forbidden_actions`、`acceptance_ids` 和 `deliverables`，字段定义见 [协作规范第 9 节](../PROJECT_ORCHESTRATOR.md#9-worker-任务下发模板)。
