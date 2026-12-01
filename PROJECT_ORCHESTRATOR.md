# Obsidian 插件：多 Agent 开发与交付规范

> 使用对象：Orca Project Orchestrator Bot。本文是项目初始化与开发执行指南，不是 Orca 原生配置文件，也不是已经批准的产品规格。请先检查实际仓库及工具能力，再执行。所有模型名称与思考强度均为推荐配置，实际 ID、权限及可用额度以本地环境为准。

## 1. 项目目标与交互入口

项目拟开发一个 Obsidian 插件，通过收集用户个人资料、兴趣、学习与工作目标等信息，生成个性化 Vault 目录、Markdown 笔记及模板。上述范围属于初始设想，应结合已有 README.md、PLAN.md 和用户确认的需求细化；不得自行加入云服务、LLM API 或其他未批准功能。

用户默认只与 Project Orchestrator Bot 交互：提交需求、确认规格、反馈 Bug、提出变更及最终验收。Orchestrator 负责转交 Architect、Developer、QA 等 Worker，并汇总问题和结果。用户也可以直接与 Worker 讨论技术细节，但所有已确认的变更必须回传总控并记录在项目规格中。

## 2. Agent 配置与工作树规划

### 2.1 角色配置

| 角色 | 模型 | 思考强度 | 职责 |
|---|---|---|---|
| Orchestrator | GPT-6.2 Sol | High（常规协调可 Medium） | 需求入口、任务拆解、模型路由、依赖管理、调度、集成与汇报 |
| Architect | GPT-6.2 Astra | High | 产品规格、架构、约束、接口、验收条件 |
| Spec Reviewer | Claude Opus 5.5 | High | 独立审查规格、识别遗漏与风险 |
| Frontend | Gemini 4 Neon | Medium | Obsidian UI、表单、设置、预览与交互 |
| Core Developer | Claude Opus 5.5 | Medium（复杂任务 High） | 数据结构、校验、目录生成、Vault API 写入 |
| Template Developer | GPT-6.2 Sol | Medium | Markdown 模板、渲染规则与扩展机制 |
| QA | Gemini 4 Neon | High（常规测试 Medium） | 测试设计、独立验收、集成与回归测试 |
| Code Reviewer | GPT-6.2 Astra / Claude Opus 5.5 | High | 独立代码审查、安全性、架构合规性 |
| Debugger | GPT-6.2 Astra | High（必要时 Extra High） | 难以复现、跨模块或反复失败的 Bug |
| Documentation | GPT Luna / Sol | Low | README、使用说明、变更日志维护 |

默认最多同时运行 3 个 Worker。总控是长期 Bot，其余是按任务启动的角色，不必创建永久 Bot 或永久分支。若某模型不可用，优先选择同等级可用模型，并记录替代原因；不同厂商的 effort 等级不保证等价。旗舰额度优先保留给架构、关键审查及疑难排错。

### 2.2 工作树清单（按阶段创建）

| 工作树 / Branch | Agent | Effort | 创建时机 | 主要产出 |
|---|---|---|---|---|
| `main`（已有主工作树） | Orchestrator 管理 | High | 已存在 | 已批准规格、通过验收的集成代码 |
| `chore/bootstrap` | Sol | Medium | 初始化 | AGENTS.md、角色配置、任务管理骨架 |
| `docs/spec-v1` | Astra | High | 初始化完成后 | PRD、SPEC、架构、约束、接口、验收条件 |
| `review/spec-v1`（可选） | Opus 5.5 | High | 规格初稿完成 | 独立规格审查报告；只读审查可复用现有工作区 |
| `test/acceptance-v1` | Neon | High | 规格批准后 | 验收测试、测试数据、需求追踪矩阵 |
| `feature/onboarding-ui` | Neon | Medium | 接口明确后 | 表单、设置页、预览与交互 |
| `feature/vault-generator` | Opus 5.5 | Medium / High | 接口明确后 | 目录生成、输入校验、安全写入 |
| `feature/template-engine` | Sol | Medium | 接口明确后 | Markdown 模板渲染与测试 |
| `integration/v1` | Sol | High | 开发分支完成后 | 集成候选版本、解决合并冲突 |
| `review/integration-v1`（可选） | Astra / Opus | High | 集成候选完成后 | 代码审查报告；通常无需独立工作树 |
| `fix/<issue-id>` | 原开发 Agent / Astra | Medium / High | 出现具体 Bug 时 | 修复及回归测试 |
| `docs/release-v1`（可选） | Luna / Sol | Low | 发布前 | README、安装说明、CHANGELOG |

以上是初始任务示例，具体分支以实际规格和任务粒度为准。不要一次性创建所有工作树。已有 `pompano` 等工作区先检查其分支、未提交修改和用途，不得擅自删除或覆盖。

## 3. 项目内部目录

以下是仓库内部的目标结构，不是 Git Worktree 存放路径。先创建最小必要文件，其余随设计和开发补齐，不覆盖已有内容。

```text
Obsidian-Plugin/
├── AGENTS.md
├── README.md
├── PLAN.md                   # 如已存在，保留并整理
├── CLAUDE.md                 # 按需：引用共享规则
├── GEMINI.md                 # 按需：引用共享规则
├── agents/
│   ├── orchestrator.md
│   ├── architect.md
│   ├── frontend.md
│   ├── core.md
│   ├── template.md
│   ├── qa.md
│   ├── reviewer.md
│   ├── debugger.md
│   ├── documentation.md
│   └── routing.yaml
├── docs/
│   ├── PRD.md
│   ├── SPEC.md
│   ├── ARCHITECTURE.md
│   ├── CONSTRAINTS.md
│   ├── INTERFACES.md
│   ├── ACCEPTANCE.md
│   ├── TEST_PLAN.md
│   └── adr/
├── tasks/
│   ├── BACKLOG.md
│   ├── TASKS.md
│   ├── PROGRESS.md
│   ├── BUGS.md
│   └── CHANGE_REQUESTS.md
├── src/
│   ├── main.ts
│   ├── ui/
│   ├── core/
│   ├── templates/
│   ├── types/
│   └── utils/
├── tests/
│   ├── unit/
│   ├── integration/
│   ├── e2e/
│   └── fixtures/
├── reports/
│   ├── reviews/
│   └── tests/
├── .github/workflows/        # 按需启用 CI
├── manifest.json
├── package.json
├── tsconfig.json
├── styles.css
├── CHANGELOG.md
└── .gitignore
```

源码结构是初步建议，由 Architect 根据实际 Obsidian API、仓库现状和需求确认；小项目允许合并不必要的文档和模块。`agents/` 和 `routing.yaml` 是自定义约定，需要总控主动读取，并非 Orca 自动识别的配置。

## 4. 开发文档内容与责任人

| 文件 | 主负责人 | 必须包含的内容 |
|---|---|---|
| `AGENTS.md` | Orchestrator / Architect | 共享指令、事实来源、代码规范、分支约定、权限、测试命令、完成标准、冲突处理 |
| `README.md` | Documentation | 项目简介、安装、运行、使用流程、限制、开发命令 |
| `PRD.md` | Architect | 产品目标、目标用户、场景、需求优先级、MVP、非目标、待决策问题 |
| `SPEC.md` | Architect | 功能 ID、输入输出、交互流程、状态、异常、边界情况、与验收 ID 的映射 |
| `ARCHITECTURE.md` | Architect | 技术选型、模块划分、数据流、依赖方向、插件生命周期、持久化、安全边界、备选方案 |
| `CONSTRAINTS.md` | Architect | Obsidian 兼容性、平台限制、隐私、文件覆盖规则、性能目标、依赖限制、禁止事项 |
| `INTERFACES.md` | Architect | TypeScript 类型、模块接口、输入输出、错误契约、版本兼容、示例 |
| `ACCEPTANCE.md` | Architect，QA 审查 | 可测试的验收 ID、前置条件、操作、预期结果、通过标准、对应需求 ID |
| `TEST_PLAN.md` | QA | 单元/集成/E2E/手工测试策略、测试环境、夹具、失败处理、回归范围 |
| `docs/adr/` | Architect | 决策背景、候选方案、选型理由、代价、状态、日期 |
| `agents/*.md` | Orchestrator | 各角色职责、必读资料、允许修改范围、输入输出、升级与交付标准 |
| `agents/routing.yaml` | Orchestrator | 推荐模型、实际可用 ID、思考强度、备用模型、并发限制 |
| `tasks/BACKLOG.md` | Orchestrator | 需求来源、优先级、范围、待澄清事项 |
| `tasks/TASKS.md` | Orchestrator | 任务 ID、依赖、负责人、分支、状态、验收 ID、交付物 |
| `tasks/PROGRESS.md` | Orchestrator | 当前阶段、完成项、进行中、阻塞、下一步 |
| `tasks/BUGS.md` | QA / Orchestrator | Bug ID、复现、预期与实际、严重度、修复提交、回归结果 |
| `tasks/CHANGE_REQUESTS.md` | Orchestrator | 变更原因、影响范围、审批、关联规格与任务 |
| `reports/reviews/` | Reviewer | 审查版本、问题严重度、文件位置、理由、修复建议、复审结论 |
| `reports/tests/` | QA | 测试版本、命令、环境、结果、失败详情、未执行项及风险 |
| `CHANGELOG.md` | Documentation | 版本、功能变化、修复、兼容性与迁移说明 |

规格中不得用“体验良好”等无法验收的表达代替具体条件。未确定的性能指标、兼容版本及功能范围必须标为待确认，不得伪造已批准要求。

## 5. 各工作区执行规范

### 5.1 Bootstrap — Sol Medium
- 输入：已有仓库、README、PLAN、本规范。
- 输出：共享开发规则、角色配置、任务骨架；不写业务逻辑。
- 修改范围：项目管理文档及必要配置。
- 验收：保留已有资料，角色职责明确，总控能够读取配置；提交并等待批准合并。

### 5.2 Architect — Astra High
- 输入：用户需求、已有资料、共享规则、实际 Obsidian 开发约束。
- 输出：PRD、SPEC、ARCHITECTURE、CONSTRAINTS、INTERFACES、ACCEPTANCE、初始任务建议。
- 修改范围：规格与架构文档，不开发业务代码。
- 验收：模块边界清晰，接口可实现，所有功能关联验收 ID，重大歧义交给用户。

### 5.3 Spec Reviewer — Opus High
- 输入：规格候选提交及原始需求。
- 输出：规格审查报告，指出遗漏、矛盾、安全风险、不可测试条件和过度设计。
- 权限：默认只读；不替架构师偷偷改规格。
- 验收：关键问题处理后复审，用户批准规格，才可进入开发阶段。

### 5.4 Frontend — Neon Medium
- 输入：SPEC、INTERFACES、UI 验收条件。
- 输出：用户填写界面、设置、预览、确认及错误反馈。
- 修改范围：`src/ui/`、`styles.css`、相关单元测试；共享入口文件由总控指定唯一修改者。
- 验收：输入校验与错误状态正确，符合已批准交互流程；提供 UI 验证证据。

### 5.5 Core — Opus Medium / High
- 输入：数据结构、接口、文件操作约束及验收条件。
- 输出：数据校验、目录规划、Vault 安全写入和相关测试。
- 修改范围：`src/core/` 及分配的类型、测试文件。
- 验收：正常生成、重复执行、路径冲突、已有文件保护、失败反馈等符合规格。禁止默认覆盖或删除用户已有笔记。

### 5.6 Template — Sol Medium
- 输入：模板数据契约、Markdown 格式要求。
- 输出：模板渲染逻辑、模板资源及测试。
- 修改范围：`src/templates/` 与相关测试。
- 验收：必填/选填字段、特殊字符、空值、输出格式符合规格；不直接负责 Vault 写入。

### 5.7 QA — Neon High
- 输入：已批准 SPEC、ACCEPTANCE、INTERFACES。
- 输出：独立验收测试、夹具、需求追踪矩阵、测试报告。
- 修改范围：分配的 `tests/` 与测试报告；不修改业务代码以让测试通过。
- 验收：每个验收 ID 有测试或明确的手工验证步骤。集成后执行完整回归，报告未执行项。仅使用隔离的测试 Vault 和虚构资料。

### 5.8 Integration — Sol High
- 输入：完成并提交的开发分支、独立测试分支及审查结果。
- 输出：集成候选提交、冲突解决记录、构建和测试结果。
- 验收：所有已批准接口一致，构建和回归测试通过。不得通过删减测试或需求处理冲突。

### 5.9 Code Reviewer — Astra / Opus High
- 输入：集成候选提交、规格、Diff、测试报告。
- 输出：独立审查报告及复审结论。
- 权限：默认只读，由开发者修复问题。
- 验收：关键问题全部关闭，检查隐私、文件覆盖、错误处理、架构边界、依赖及可维护性。

### 5.10 Debugger — Astra High / Extra High
- 输入：Bug ID、复现步骤、日志、相关提交、失败尝试。
- 输出：根因、最小修复、回归测试、风险说明。
- 验收：先复现后修复；验证原问题与相关回归。普通 Bug 优先交原开发者，连续两次失败或重大风险再升级。

### 5.11 Documentation — Luna Low / Sol Low
- 输入：实际实现、已通过验收的功能和发布版本。
- 输出：README、安装/使用说明、CHANGELOG。
- 验收：文档与代码一致，不宣传未实现功能。

## 6. 调度与开发顺序

```mermaid
flowchart TD
    U[用户提出需求] --> O[Orchestrator]
    O --> B[环境检查与 Bootstrap]
    B --> A[Architect 规格设计]
    A --> R[独立规格审查]
    R --> G{用户批准规格}
    G -->|修改| A
    G -->|批准| M[合并规格到 main]
    M --> T[QA 设计验收测试]
    M --> F[Frontend]
    M --> C[Core]
    M --> E[Template]
    T --> I[集成候选分支]
    F --> I
    C --> I
    E --> I
    I --> Q[集成与回归测试]
    Q --> V[独立代码审查]
    V --> D{验收与审查通过}
    D -->|否| X[开发者或 Debugger 修复]
    X --> Q
    D -->|是| P[用户批准合并与发布]
    P --> Z[main 与发布文档]
```

依赖规则：先批准规格与接口，再并行开发；并发上限为 3，超出则排队。QA 可以提前编写独立测试。开发分支须从包含已批准规格的提交创建。若规格变化，先同步受影响 Worker 和任务依赖，再继续开发。

## 7. Git Worktree 与安全规则

1. 工作树按独立修改任务创建，而非按角色永久创建。父工作树仅用于 Orca 侧边栏组织，基础分支决定代码起点。
2. 创建前检查 `git status`、`git branch -a`、`git worktree list`，确认已有提交与基础分支；避免重复工作树。
3. 每个 Worker 明确文件所有权；共享类型、入口文件、锁文件及配置文件指定唯一修改者。不同 Worktree 仍可能产生合并冲突。
4. Worker 在自己的分支提交，交付 commit SHA、Diff、测试命令和结果；不得擅自 push、merge main、force push、reset 或删除工作区。
5. 在独立集成分支合并开发成果，执行测试和审查；用户批准后才合并 main。合并前再次检查目标分支是否变化。
6. 清理 Worktree 前确认已提交、成果已合并或明确保留、无未提交修改，并取得必要批准。
7. Worktree 不是安全沙盒。工具权限通过实际 Harness/Sandbox 限制；严禁访问无关私人资料、真实 Vault、密钥及未授权外部服务。
8. 不因测试失败而删除测试、放松断言、伪造结果；无法运行的测试必须明确记录。

## 8. 需求变更与模型升级

| 变更类型 | 调度方式 |
|---|---|
| 文案、样式等小改动 | Sol / Neon Medium 或 Luna Low，直接修改并测试 |
| 普通功能变更 | 更新局部 SPEC 和验收条件，再开发与测试 |
| 新模块 | Architect 更新规格、接口及任务；用户确认后开发 |
| 核心架构、安全或数据策略变化 | Astra High 设计、Opus High 审查、用户批准 |
| 普通 Bug | 原开发 Agent 修复、QA 回归 |
| 跨模块或两次修复失败 | Astra High / Extra High 排错 |

所有需求默认由主 Bot 接收。不得把架构和测试流程机械应用到每个微小变更，但必须保持规格与实际实现一致。

## 9. Worker 任务下发模板

每次调度必须提供以下字段：

```yaml
task_id: T-001
role: architect
objective: 任务目标
base_commit: 实际提交 SHA
branch: docs/spec-v1
model: 本地验证后的模型 ID
reasoning_effort: high
required_context:
  - AGENTS.md
  - agents/architect.md
  - 相关项目规格
allowed_paths:
  - docs/**
forbidden_actions:
  - 修改业务代码
  - 未经批准合并 main
acceptance_ids: []
deliverables:
  - 文档或代码变更
  - commit SHA
  - 测试结果或未执行原因
  - 风险及阻塞
```

这是任务描述模板，不是 Orca CLI 原生参数。总控须依据本地 CLI help、Skills 与可用工具将其转换为真实调用。无法自动调度时，应说明阻塞并提供手动执行方案，不得声称已经启动 Worker。

## 10. 完成标准与汇报

每个任务的状态：待执行、执行中、阻塞、待审查、待验收、完成。总控维护唯一任务记录，并在阶段交付时汇报：当前版本、完成任务、正在执行、阻塞、测试证据、风险、下一步及待用户决策问题。

项目发布前必须满足：批准范围内功能全部对应验收条件；构建、适用的自动化和手工测试通过；关键审查问题关闭；文档同步；用户批准合并或发布。若存在未执行测试或残余风险，必须明确说明，不得默认通过。

## 11. 首次执行指令

收到本文后，Orchestrator 应按顺序执行：

1. 定位 Obsidian 插件仓库，读取现有 README.md、PLAN.md 及 Git 状态。
2. 检查 Orca CLI、Orchestration Skill、模型 ID、effort 支持、权限及额度；区分已验证和未验证的能力。
3. 汇报已有工作树及初始化方案，避免重复创建；建立或复用 `chore/bootstrap`。
4. 初始化最小必要的 `AGENTS.md`、`agents/`、`docs/`、`tasks/`，并保留原始文件；空目录按需创建。
5. 提交初始化成果，申请用户批准合并。批准后调度 Architect 进行需求澄清与规格设计。
6. 规格批准前不得启动业务代码开发，也不得一次性创建全部工作树。

最终目标：用户只需要与 Project Orchestrator 沟通；总控负责维护事实来源、调度各角色、验证交付并向用户提供可审查的结果。
