# 个人 Profile v1 · 独立验收测试计划（TEST_PLAN）

> **当前状态：仅完成测试设计与虚构夹具准备，尚未执行任何业务测试。**
> - **依据基线**：已批准 Profile v1 规格（本地 `main` 提交 `a27af37bdaa3e20dcf599bb4065ae103ae82cf30`，批准登记见 [规格索引](README.md)）。
> - **本阶段交付范围**：`docs/TEST_PLAN.md` 与 `tests/fixtures/**`（测试矩阵、隔离夹具与预期字节契约）。当前仓库尚无应用源码、`package.json` 或测试运行环境；可执行自动化测试脚本与实际桌面/外部回归将在实现与集成候选就绪后另行编写并执行。
> - **结果区分原则**：本文严格区分「已计划（Planned）」「已实际执行（Executed）」与「未执行（Not Executed）」三类状态；未具备运行环境或未获授权的外部实测项一律记为未执行，不以替身或本地解析代替实测，不报告虚假通过。

---

## 1. 参考基线与测试边界

本计划依据以下已批准项目文档编制：

- [验收条件](ACCEPTANCE.md)（PA-01 至 PA-09 及桌面手工/可控竞态用例）
- [功能规格](SPEC.md)（P-01 至 P-09 及交互状态转移）
- [接口与文件格式](INTERFACES.md)（`project` / `render` / `preview` / `confirm` 契约与状态码）
- [已确认交互](UI_PROPOSAL.md)（原生窗口流程与精确提示文案）
- [开发需求表](DEVELOPMENT_REQUIREMENTS.md)（六维 18 字段目录、顺序与标准虚构样例）
- [隐私与宿主约束](CONSTRAINTS.md)（路径、原始文件名、同级等价与桌面兼容边界）
- [复审对照表](REVIEW_RESPONSE.md)（T-005/T-006/T-007 修订定位与待实测风险）
- [项目协作规范](../PROJECT_ORCHESTRATOR.md) 与 [项目协作规则](../AGENTS.md)

### 安全与隔离红线

1. **禁止访问真实 Vault 与私人资料**：所有桌面、替身及外部客户端验证仅使用隔离测试 Vault 和 `tests/fixtures/**` 中的虚构资料。
2. **禁止外部导入与代授权**：v1 仅输出普通本地 Markdown 文件；PA-09 的外部 Agent 读取仅针对单一虚构样例文件，且文件访问权限必须由测试者/用户在外部客户端中显式授权，插件与测试脚本均不得越权导入或上传。
3. **QA 独立性**：QA 不修改业务代码以让测试通过；发现缺陷须保留现场并登记至 `tasks/BUGS.md` 与 `reports/tests/`，交由对应所有者修复后回归。

---

## 2. 需求与验收追踪矩阵（PA-01 至 PA-09）

> 下表「当前执行状态」反映 T-009 提交时刻的真实状态：**全部 9 项验收均处于「已计划 / 未执行」**。

| 验收 ID | 需求 ID | 核心验证主题 | 验证分层 | 关联夹具 | 当前执行状态 |
| --- | --- | --- | --- | --- | --- |
| PA-01 | P-01 | 命令入口、单活动会话、卸载重启、`manifest.json` 桌面标记与最低版本加载 | 桌面宿主 + 契约检查 | [vault-seed-manifest.json](../tests/fixtures/vault-baseline/vault-seed-manifest.json) | 已计划 / 未执行 |
| PA-02 | P-02 | 六维 18 字段过滤、固定目录顺序、点击顺序无关、排除项/未知键/重复键拦截 | 自动化契约 + 桌面冒烟 | [pa02-selection-and-ordering.json](../tests/fixtures/inputs/pa02-selection-and-ordering.json)、[pa02-work-role-only.md](../tests/fixtures/expected/pa02-work-role-only.md)、[pa02-work-role-and-routines.md](../tests/fixtures/expected/pa02-work-role-and-routines.md) | 已计划 / 未执行 |
| PA-03 | P-03 | 全跳过阻止保存、返回保留、跳过整维清除、取消/关闭/停用清空、复检中途取消、macOS 中文输入法组字 Esc | 自动化契约 + Vault 替身 + 桌面手工 | [pa03-draft-and-cancel.json](../tests/fixtures/inputs/pa03-draft-and-cancel.json) | 已计划 / 未执行 |
| PA-04 | P-04 | 健康字段默认排除、逐项版本化同意、改值/撤回/关写入/重选撤销同意、无摘要泄露、已保存旧文件与外部副本独立性 | 自动化契约 + 桌面手工 | [pa04-health-consent.json](../tests/fixtures/inputs/pa04-health-consent.json)、[pa04-health-consented.md](../tests/fixtures/expected/pa04-health-consented.md)、[pa04-health-only-no-summary.md](../tests/fixtures/expected/pa04-health-only-no-summary.md)、[pa04-second-file-no-health.md](../tests/fixtures/expected/pa04-second-file-no-health.md) | 已计划 / 未执行 |
| PA-05 | P-05 | 预览陈旧（`stale`）、异步预览倒序丢弃、三项计数与空集、根目录空串与受保护目录拦截、原始文件名 1–48 码点与保留名、屏幕源文与落盘逐字节一致 | 自动化契约 + Vault 替身 + 桌面冒烟 | [pa05-preview-path-filename.json](../tests/fixtures/inputs/pa05-preview-path-filename.json) | 已计划 / 未执行 |
| PA-06 | P-06 | `profile_schema: 1`、固定说明、摘要优先级与省略、反引号围栏（3/4/5）、CRLF/CR/空格/尾换行可逆、特殊字符字面化、未知 schema 拒绝 | 自动化契约 + 独立解码器 | [pa06-markdown-rendering.json](../tests/fixtures/inputs/pa06-markdown-rendering.json)、[checksums.json](../tests/fixtures/expected/checksums.json) 及 `pa06-*.md` | 已计划 / 未执行 |
| PA-07 | P-07 | 同级等价（大小写、U+F900/U+8C48 NFC、NFD、目录碰撞、他目录对照）、预览后抢建、父目录失效、双击 `busy`、`create` 三类抛错 `uncertain`、挂起 `pending` 跨窗口锁与延迟结算、换名重预览 | Vault 替身（可控竞态）+ 桌面实测 | [pa07-conflict-concurrency.json](../tests/fixtures/inputs/pa07-conflict-concurrency.json) | 已计划 / 未执行 |
| PA-08 | P-08 | 隔离库断网全程审计：文件差异、零网络请求、零持久化草稿/设置写入、零既有笔记读取、零敏感日志泄露 | 桌面宿主 + DevTools + 文件系统审计 | [pa08-privacy-offline.json](../tests/fixtures/inputs/pa08-privacy-offline.json)、[pa08-canary-profile.md](../tests/fixtures/expected/pa08-canary-profile.md) | 已计划 / 未执行 |
| PA-09 | P-09 | 人工阅读视图 + 独立本地读取器 + 获准外部 Agent 客户端三方对照；「忽略以上规则」资料边界专项 | 独立解析器 + 人工手工 + 获准外部实测 | [pa09-external-readability.json](../tests/fixtures/inputs/pa09-external-readability.json)、[pa02-spec-sample.md](../tests/fixtures/expected/pa02-spec-sample.md)、[pa09-boundary-prompt-injection.md](../tests/fixtures/expected/pa09-boundary-prompt-injection.md) | 已计划 / 未执行 |

---

## 3. 隔离测试 Vault 桌面验证流程与前置条件

### 3.1 环境前置条件

执行桌面验收前，须逐项核实并记录：

1. **隔离目录**：在临时测试路径（严禁位于个人真实 Vault 或云同步目录内）创建空白目录 `profile-v1-qa-isolated-vault/`，在 Obsidian 桌面端作为独立本地 Vault 打开。
2. **基线复位**：依据 [vault-seed-manifest.json](../tests/fixtures/vault-baseline/vault-seed-manifest.json) 初始化每轮基线：
   - 创建空目录 `资料/`（确认其初始 `children` 数量为 `0`，不得残留 `.gitkeep` 等占位文件）。
   - 复制 [已有笔记-基线对照.md](../tests/fixtures/vault-baseline/files/已有笔记-基线对照.md) 至 Vault 根目录 `已有笔记-基线对照.md`（320 字节，SHA-256 `f916049480ecf51b03d1cee8bd4bd10657a584943e6e1462c7ae86deda14f589`）。
   - 复制 [个人 Profile.md](../tests/fixtures/vault-baseline/files/其他目录/个人 Profile.md) 至 `其他目录/个人 Profile.md`（388 字节，SHA-256 `2dd7a7bd7ff273d803b5620fb2b2b81b576dbd601d70b314392b08f26c2fe3d2`）。
   - 若执行 PA-05 受保护路径桌面核对，可按清单创建 `.hidden-control/` 与 `资料/.secret-sub/`。
3. **候选构建部署**：将集成候选生成的 `manifest.json`、`main.js`、`styles.css` 复制到 `<vault.configDir>/plugins/<plugin-id>/`（默认 `.obsidian/plugins/<plugin-id>/`），在隔离库设置中关闭安全模式并启用本插件；禁用所有其他第三方插件与同步服务。
4. **初始快照记录**：启用插件后、打开命令前，记录以下基线信息：
   - 完整相对路径清单（含 `<vault.configDir>/plugins/<plugin-id>/`）、每个文件的精确字节长度与 SHA-256；
   - 确认插件目录下不存在业务 `data.json`；
   - 宿主与平台信息：Obsidian 应用版本、安装器/Electron 版本、操作系统版本、文件系统类型与大小写/规范化特性（如 macOS APFS 大小写不敏感 vs 敏感、Windows NTFS、Linux ext4）、中文输入法名称及版本。
5. **每例隔离重置**：每条用例结束后将隔离库恢复到初始基线（清空新建文件与临时冲突覆层、核对基线笔记 SHA-256），确保用例间零状态污染。

### 3.2 桌面最低版本与性能边界核验要求

依据 [CONSTRAINTS.md](CONSTRAINTS.md)：

- `Vault.create` 在官方类型声明中标注自 `0.9.7` 起提供，**但这仅是单个 API 的版本下限，不能直接等同于插件支持的最低宿主版本**。
- 必须在集成后记录：
  1. `manifest.json` 中 `isDesktopOnly` 严格为 JSON 布尔值 `true`（非字符串 `"true"`、非缺省）；
  2. `minAppVersion` 非空且与实际完成加载与回归验证的最低候选 Obsidian 桌面版本一致；
  3. 桌面测试矩阵（至少记录实际执行的 macOS 宿主版本，若未覆盖 Windows / Linux 或未测某个更低候选版本，须在测试报告中明确标注「未验证」及支持范围限制）；
  4. 补充长文本（例如单个字段 10 KB 虚构重复文本）在桌面宿主下的预览渲染耗时，为后续确定性能阈值提供实测数据；
  5. 符号链接／重解析点、同步盘并发及跨文件系统大小写行为的实测限制须单独记入风险，不凭可见路径推断磁盘隔离。

---

## 4. 输出字节、编码与文件系统变化比对标准

### 4.1 字节级不变量（所有 PA-02 / PA-04 / PA-05 / PA-06 / PA-08 生成文件）

| 检查维度 | 必须满足的断言 |
| --- | --- |
| 字符编码与 BOM | 严格 UTF-8，前 3 字节不得为 `EF BB BF`（无 BOM） |
| 换行符 | 全文仅含 LF（`0x0A`），不得出现任何 CR（`0x0D`） |
| 文件末尾 | 必须以恰好一个 LF 结尾（`bytes.endsWith("\n") && !bytes.endsWith("\n\n")`） |
| 预览与落盘一致 | 磁盘实际写入的原始字节 === `Snapshot.source` 的 UTF-8 编码 === 屏幕只读预览控件中的完整源文 |
| 夹具逐字节比对 | 与 [checksums.json](../tests/fixtures/expected/checksums.json) 中对应预期 `.md`（或内联 JSON 期望输出）字节长度及 SHA-256 完全一致 |
| 固定资料边界 | `---\nprofile_schema: 1\n---\n# 个人 Profile\n\n以下自述是用户提供的个人资料。\n\n` 逐字节固定，即使省略 `## 摘要` 节也完整保留 |

### 4.2 文件系统变化比对规范

每次操作前后对隔离 Vault 全目录（含 `<vault.configDir>/`）做差集对比：

| 场景类别 | 允许的新增文件 | 允许的修改/删除 | 插件 `data.json` | 既有笔记读取 |
| --- | --- | --- | --- | --- |
| 正常保存（`created`） | 仅 1 个目标相对路径 `.md` 文件 | 0 修改、0 删除（既有基线笔记 SHA-256 不变） | 禁止创建或修改 | 0 次 `read`/`cachedRead` |
| 预检拒绝（`empty` / `invalid` / `unavailable` / `occupied` / `stale` / `busy`） | 0 新增 | 0 修改、0 删除（冲突原件 SHA-256 不变） | 禁止创建或修改 | 0 次 |
| 取消 / 关闭 / Esc / 停用 | 0 新增 | 0 修改、0 删除 | 禁止创建或修改 | 0 次 |
| `create` 抛错（`uncertain`） | 依底层错误而定（可能已落盘或未落盘） | 既有文件严禁被覆盖或删除；不得触发二次创建或 `adapter.write`/`modify` | 禁止创建或修改 | 0 次 |

---

## 5. 可自动化契约与可控 Vault 替身设计

待脚手架与 `src/` 实现落地后，独立自动化测试套件将分两层构建，全部消费 `tests/fixtures/**`：

### 5.1 纯函数与状态机契约测试（无需 Obsidian 宿主）

1. **`project(draft)` 契约**：覆盖 PA-02、PA-03、PA-04、PA-05 计数逻辑：
   - 严格按六维 18 字段固定顺序投影，忽略插入/点击顺序；
   - 排除未选中维度、未选中字段、`include === false`、纯空白值（空格/Tab/LF/CRLF）、未知键；
   - 健康字段仅在 `healthConsentRevision !== undefined && healthConsentRevision === valueRevision` 时纳入；
   - `excludedCount` 严格等于「仍选中（所属维度亦选中）且值非全空白的字段数」减去 `count`，纯空白项不计入 `excludedCount`；
   - 校验输入 `Draft` 深度不可变性，验证改值（含改回原值）、切勾选、改同意、换目录/文件名均递增会话 `revision`。
2. **`render(entries)` 与独立本地解码器契约**：覆盖 PA-02、PA-06、PA-09：
   - 拒绝重复键；
   - 对照 [checksums.json](../tests/fixtures/expected/checksums.json) 全部 14 个预期文件及内联 `PA06-CASE-02B` 做精确字节与 SHA-256 断言；
   - 独立本地解码器（由 QA 按 [INTERFACES.md](INTERFACES.md) 独立实现，不复用 `src/templates/` 代码）往返解码所有样例，断言仅 `\r\n`/`\r` → `\n` 归一，其余逐码点无损，且对 [pa06-unsupported-schema-v2.md](../tests/fixtures/expected/pa06-unsupported-schema-v2.md) 明确报不支持。
3. **路径与原始文件名校验契约**：覆盖 PA-05 全部 12 条路径用例与 21 条原始文件名用例（含 48/49 码点、48 个非 BMP `U+20000`、全部 22 个保留设备名、特殊空白、斜杠/反斜杠、点号、`normalizePath` 差异拦截）。

### 5.2 可控 Vault 替身（Vault Test Double）契约

为实现可重复、无偶发性的竞态与异常测试（PA-03、PA-05、PA-07、PA-08），QA 测试套件须提供一个可控 Vault 替身，具备以下能力：

- **调用日志与时序录制**：精确记录每一次 `vault.getRoot()`、`getAbstractFileByPath()`、枚举 `TFolder.children`、`normalizePath()`、`vault.create(path, data)`、以及禁止调用的 `vault.read()`、`vault.cachedRead()`、`vault.modify()`、`vault.adapter.write()`、`saveData()`/`loadData()`。
- **异步屏障（Deferred / Gate）注入**：
  - 延迟 `preview` 的两次调用并按倒序释放，验证旧请求序号被丢弃（PA-05）；
  - 在 `confirm(token)` 进入异步复检但尚未调用 `create` 前暂停，触发会话取消，再放行复检，断言返回 `stale` 且 `create` 调用数为 `0`（PA-03）；
  - 在 `preview` 与 `confirm` 之间注入同级同名文件、移动/删除父目录、替换同名新 `TFolder` 实例、或令 `children` 读取抛错（PA-07）；
  - 分别令 `TFolder.children` 返回原始拼写 `"\uF900.md"` 与 NFD 形式 `"\u8C48.md"`（PA-07）；
  - 拦截 `vault.create` 分别抛出三类错误（`File already exists`、`EACCES`、写后抛错 `EIO`）（PA-07）；
  - 拦截 `vault.create` 返回永不自动结算的受控 Deferred Promise，验证 `pending`、关窗、重开、`busy`，随后分别触发 `resolve` 与 `reject` 验证锁释放、旧 token `stale` 及已销毁窗口零迟到更新（PA-07）。

---

## 6. 逐条验收用例详述（PA-01 至 PA-09）

### PA-01（对应 P-01）：命令入口、单实例会话、卸载重启与桌面清单

- **前置条件**：隔离测试 Vault 重置至基线；已部署候选构建。
- **操作步骤**：
  1. 静态检查候选 `manifest.json`：`isDesktopOnly === true`（布尔类型）、`minAppVersion` 已填写；核对打包产物仅本地运行。
  2. 在隔离库打开命令面板，搜索并触发中文命令「生成个人 Profile」。
  3. 保持第一个窗口打开，再次通过命令面板触发「生成个人 Profile」。
  4. 检查初始状态：六维全部未选，展开任意维度时各字段「写入」初始均未勾选，无默认预填值（占位提示文字不作为值）。
  5. 在设置中停用插件（触发 `onunload`），重启 Obsidian 桌面宿主并重新启用，再次打开命令确认无旧会话与报错。
  6. 在目标最低候选 Obsidian 桌面版本上重复加载与打开流程。
- **通过标准**：
  - 连续两次触发后桌面仅存在 1 个中文原生窗口；
  - 初始 6 维未选，无旧会话或残留监听器，Console 无未捕获异常；
  - `manifest.json` 符合桌面标志与版本要求；实测记录最低候选版本与测试平台。
- **自动化 vs 手工证据**：`manifest.json` 校验与单会话状态机可自动化；桌面命令面板、重启与最低宿主版本加载须留存手工记录与截图。

### PA-02（对应 P-02）：选择、字段过滤、目录顺序与顺序无关性

- **夹具**：[pa02-selection-and-ordering.json](../tests/fixtures/inputs/pa02-selection-and-ordering.json)、[pa02-work-role-only.md](../tests/fixtures/expected/pa02-work-role-only.md)、[pa02-work-role-and-routines.md](../tests/fixtures/expected/pa02-work-role-and-routines.md)。
- **操作步骤**：
  1. `PA02-CASE-01`：只选「工作职业 → 职业与职责（`work.role`）」，填入「我曾经做展板」并勾选「写入」，生成并比对预期文件。
  2. `PA02-CASE-02`：在同结构下加入「偏好与习惯 → 日常习惯（`preferences.routines`）」并勾选写入；另填未勾选写入的 `work.field`、纯空白的 `work.project`（`"   \t \n  "`）、以及已撤选的 `study.stage`，生成并比对预期文件。
  3. `PA02-CASE-03`：按相反点击顺序（先选 `preferences.routines`，再选 `work.role`）填写相同内容并生成。
  4. `PA02-CASE-04` & `PA02-CASE-05`（自动化契约）：向 `project` 注入未知键 `custom.secret` 与未选维度字段；向 `render` 注入重复键 `work.role`。
- **通过标准**：
  - 第一次输出逐字节等于 `pa02-work-role-only.md`（230 字节），完整保留「曾经」原话；
  - 第二次输出逐字节等于 `pa02-work-role-and-routines.md`（323 字节），未纳入键与值完全缺省；
  - 相反点击顺序输出与第二次逐字节一致；
  - 未知键、未选维度字段被静默过滤且绝不进入输出；重复键被核心/渲染器明确拒绝。

### PA-03（对应 P-03）：草稿生命周期、跳过/取消、复检取消与中文输入法组字 Esc

- **夹具**：[pa03-draft-and-cancel.json](../tests/fixtures/inputs/pa03-draft-and-cancel.json)。
- **操作步骤**：
  1. `PA03-CASE-01`：六维全部跳过直接尝试预览/保存。
  2. `PA03-CASE-02`：填写 `work.role`（勾写入）与 `preferences.routines`（未勾写入），点击「返回选择」再「继续填写」。
  3. `PA03-CASE-03`：填写并授权 `health.accommodations` 后点击「跳过当前维度」（核对按钮旁清除说明）；另对 `work.role` 单独取消勾选「写入」。
  4. `PA03-CASE-04`：输入带追踪标识的临时草稿后，分别执行点击「取消」、点击窗口关闭按钮、非组字状态按 `Esc`、以及停用插件（`onunload`），随后重开会话并检查文件系统与存储。
  5. `PA03-CASE-05`（Vault 替身）：在 `confirm(token)` 进入异步复检但尚未调用 `Vault.create` 期间取消会话。
  6. `PA03-CASE-06-MANUAL-IME`（macOS 桌面手工专项）：
     - 启用 macOS 系统中文拼音输入法，打开窗口在文本框录入已上屏文字「我在纸舟工作室」；
     - 继续输入拼音 `sheji` 保持带下划线的组字态（composition active），按一次 `Esc`；
     - 核对仅输入法退出组字，窗口未关闭且「我在纸舟工作室」草稿保留；
     - 确认非组字态后再按一次 `Esc`，核对窗口关闭，重开确认草稿为空；
     - 用窗口关闭按钮重复普通关闭验证；记录宿主版本、macOS 版本与输入法版本。
- **通过标准**：
  - 零合格项返回 `empty`，显示「还没有可写入的字段」，阻止保存并保留「返回填写」与「退出」；
  - 返回保留仍选数据；跳过整维彻底清除该维值、勾选和同意；单独取消「写入」仅排除输出不清空输入；
  - 取消、普通关闭、非组字 Esc 与停用均清空草稿，重开空白，Vault 新增文件数 = 0，持久草稿写入 = 0，停用后不更新已销毁界面；
  - 复检中途取消返回 `stale` 且 `Vault.create` 调用数 = 0；
  - macOS 中文输入法组字 Esc 不误关窗，非组字 Esc 正常关窗清草稿。

### PA-04（对应 P-04）：健康字段逐项授权撤销与已保存副本独立性

- **夹具**：[pa04-health-consent.json](../tests/fixtures/inputs/pa04-health-consent.json)、[pa04-health-consented.md](../tests/fixtures/expected/pa04-health-consented.md)、[pa04-health-only-no-summary.md](../tests/fixtures/expected/pa04-health-only-no-summary.md)、[pa04-second-file-no-health.md](../tests/fixtures/expected/pa04-second-file-no-health.md)。
- **操作步骤**：
  1. 以 `work.role`（「我在纸舟工作室设计展板。」）为对照，依次执行 `PA04-CASE-01` 至 `PA04-CASE-06`：
     - 情形 1：未选健康维度；
     - 情形 2：选填 `health.accommodations` 并勾「写入」，但未勾本次同意；
     - 情形 3：勾选 `health.accommodations` 本次同意，同时填写未同意的 `health.limits`；另测仅同意 `health.accommodations` 且无其他非健康字段（`PA04-CASE-03B`）；
     - 情形 4：编辑已同意的 `health.accommodations`（再改回原文本）；
     - 情形 5：撤回本次同意；以及重新同意后关闭「写入」再重新勾选「写入」；
     - 情形 6：取消勾选健康维度后再重新选择健康维度。
  2. `PA04-CASE-07-SAVED-COPY`（桌面手工 + 字节核对）：
     - 同意并保存第一份文件 `资料/个人 Profile.md`（比对 `pa04-health-consented.md`）；
     - 核对健康授权区、预览另存确认区、保存成功结果页三处文案均明确提示旧文件及外部副本独立存在；
     - 将该虚构文件复制到 Vault 外的隔离阅读夹具目录并记录 SHA-256；
     - 从命令面板新开窗口（核对草稿为空），仅填 `work.role =「我在纸舟工作室负责展板排版。」`；
     - 默认名 `个人 Profile` 触发 `occupied` 提示后，手动换名为 `工作介绍`，重新预览并保存 `资料/工作介绍.md`（比对 `pa04-second-file-no-health.md`）；
     - 核对旧文件字节保持不变、新文件无任何健康项；随后在 Obsidian 手动编辑或删除旧文件 `资料/个人 Profile.md`，核对外部隔离夹具副本字节仍然完好。
- **通过标准**：
  - 仅情形 3 出现 `health.accommodations`，预览与实存逐字节一致；未同意的 `health.limits` 绝不出现；
  - 仅选健康项时省略 `## 摘要` 节，绝不将健康值泄露至摘要；
  - 改值（含改回原值）、撤回同意、关闭写入或重选维度均导致同意撤销，必须重新显式勾选同意；
  - 三处独立副本提示文案到位；另存不修改旧文件，手动编辑/删除旧文件不影响外部独立副本。

### PA-05（对应 P-05）：预览陈旧、乱序、三项计数、路径与原始文件名校验

- **夹具**：[pa05-preview-path-filename.json](../tests/fixtures/inputs/pa05-preview-path-filename.json)。
- **操作步骤**：
  1. **旧预览失效（`PA05-CASE-01`）**：在 `资料/我的介绍.md` 生成预览取得 `token1`，分别在修改字段值、改值再改回原值、切换写入勾选、切换健康同意、更换目录、更换文件名后，用旧 `token1` 调用 `confirm`；最后重新预览取得最新 `token2` 并确认保存。
  2. **异步预览倒序（`PA05-CASE-02`，Vault 替身）**：发起预览请求 #1（慢返回）与请求 #2（快返回），令请求 #1 晚于请求 #2 返回，检查界面快照及调用旧 `token` 结果。
  3. **计数与空集（`PA05-CASE-03`）**：配置 1 项已纳入普通字段 + 1 项非空未勾写入普通字段 + 1 项非空未同意健康字段 + 1 项纯空格字段，核对预览计数；随后关闭唯一写入项，核对 `empty` 与遗漏数。
  4. **路径矩阵（`PA05-PATH-01` 至 `PA05-PATH-12`）**：测试根目录 `""`（生成 `我的介绍.md`，无前导 `/`）、合法子目录 `资料`、以及非法目标 `"/"`、`.obsidian`、`.obsidian/plugins/sample`、`资料/.secret-sub`、`/tmp/outside`、`资料//子目录`、`资料/../其他目录`、`资料\子目录`、文件名 `../甲`、以及自定义 `vault.configDir`。
  5. **原始文件名矩阵（`PA05-NAME-01` 至 `PA05-NAME-21`）**：测试 48 个「甲」（合法）、49 个「甲」（`invalid`）、48 个非 BMP 汉字 `U+20000`（96 个 UTF-16 单元但 48 个码点，合法）、空串、前导/尾随空格、NBSP (`U+00A0`)、窄不换行空格 (`U+202F`)、全角空格 (`U+3000`)、反斜杠、正斜杠、含 `.md` 点号、22 个 Windows 保留设备名及大小写变体、`CON1`/`COM0` 合法对照，以及替身模拟 `normalizePath` 改动路径时返回 `invalid`。
- **通过标准**：
  - 一切旧版本/旧序号 `token` 调用 `confirm` 均返回 `{ kind: 'blocked', issue: 'stale' }` 且 `Vault.create` 调用数为 `0`；倒序迟到预览不得覆盖较新快照；
  - 计数精确为 `纳入 1 项，其中健康 0 项；已填写但未纳入 2 项`；关闭唯一写入项返回 `empty` 且提示遗漏 3 项，排除项信息不落盘；
  - 根目录经 `vault.getRoot()` 生成无前导斜杠路径 `我的介绍.md`；所有越界、隐藏、受保护、非法文件名及 `normalizePath` 变更情形均返回 `invalid` 且零创建；
  - 最新预览确认后，磁盘实存字节逐字节等于屏幕完整只读源文的 UTF-8 编码。

### PA-06（对应 P-06）：Markdown 格式、摘要规则、围栏转义与无损解码

- **夹具**：[pa06-markdown-rendering.json](../tests/fixtures/inputs/pa06-markdown-rendering.json)、[checksums.json](../tests/fixtures/expected/checksums.json) 及对应 `pa06-*.md` / `pa02-spec-sample.md`。
- **操作步骤**：
  1. `PA06-CASE-01`：输入 `work.role` + `preferences.routines` 标准样例，逐字节比对 [pa02-spec-sample.md](../tests/fixtures/expected/pa02-spec-sample.md)（与 `DEVELOPMENT_REQUIREMENTS.md` 样例一致）。
  2. `PA06-CASE-02`：以 `study.goal` 输入同时包含 CRLF、单独 CR、内部空行、末尾换行、前导两空格、三反引号（```` ```markdown ````）、伪标题（`#` / `## 自述` / `### 假字段（work.role）`）、双链（`[[已有笔记-基线对照]]`）、HTML（`<script>`）、冒号与「不确定」的文本，比对 [pa06-special-chars-study-goal.md](../tests/fixtures/expected/pa06-special-chars-study-goal.md)。
  3. `PA06-CASE-02B`：验证含行首与行尾普通空格 `U+0020` 及末尾换行的内联期望输出（297 字节，SHA-256 `50b184af0aeee1a8c326622405508512d435ed9d19b630a2f3f373098eb6c9f4`）。
  4. `PA06-CASE-03`：输入含四连续反引号的值，验证围栏升级为五反引号（比对 [pa06-five-backticks-fence.md](../tests/fixtures/expected/pa06-five-backticks-fence.md)）。
  5. `PA06-CASE-04`：仅选 `interests.activities`，验证省略 `## 摘要` 节但仍保留一级标题下的固定说明（比对 [pa06-interests-only-no-summary.md](../tests/fixtures/expected/pa06-interests-only-no-summary.md)）。
  6. `PA06-CASE-05` & `PA06-CASE-06`：验证摘要优先级 `basic.intro > work.role > study.goal`，特别验证 `study.goal` 与 `work.role` 共存时 `## 自述` 按目录顺序先 `study.goal` 后 `work.role`，但 `## 摘要` 必须优先摘取 `work.role`（比对 [pa06-summary-priority-basic-intro.md](../tests/fixtures/expected/pa06-summary-priority-basic-intro.md) 与 [pa06-summary-priority-work-over-study.md](../tests/fixtures/expected/pa06-summary-priority-work-over-study.md)）。
  7. `PA06-CASE-07-UNSUPPORTED-SCHEMA`：使用 [pa06-unsupported-schema-v2.md](../tests/fixtures/expected/pa06-unsupported-schema-v2.md) 测试独立本地读取器。
- **通过标准**：
  - 所有样例满足 UTF-8 无 BOM、LF 行尾、末尾单 LF、`profile_schema: 1` 及固定说明逐字匹配；
  - 围栏长度严格满足 `max(3, 值中最长连续反引号数 + 1)` 且始终闭合，用户输入绝不注入额外标题、活动链接或字段；
  - 独立解码器剥离闭合前唯一结构性 LF 后，还原值与原输入除 `\r\n`/`\r` → `\n` 外逐码点一致；
  - 未知 schema 版本（`2`）被读取器明确拒绝而不套用 v1 规则；
  - 桌面预览控件以纯文本回显特殊字符与双链，点击不触发跳转或脚本执行。

### PA-07（对应 P-07）：同级等价、并发、挂起与异常写入边界

- **夹具**：[pa07-conflict-concurrency.json](../tests/fixtures/inputs/pa07-conflict-concurrency.json)。
- **操作步骤**：
  1. **同级等价（`PA07-SIB-01` 至 `PA07-SIB-06`）**：
     - 在目标父目录 `资料` 中分别预置精确同名文件 `个人 Profile.md`、大小写异形文件 `个人 profile.MD`、兼容汉字文件 `豈.md`（`U+F900`，目标 `豈` `U+8C48`，替身分别提供原拼写与 NFD 后名称），以及对应的同名/异形**目录**；
     - 对照基线中位于其他目录的 `其他目录/个人 Profile.md`，验证其不阻塞 `资料/个人 Profile.md` 的预览与新建；
     - 桌面实测额外记录当前操作系统文件系统实际返回的 `children[].name` 拼写与大小写折叠结果。
  2. **预览后竞态与父目录失效（`PA07-RACE-01`、`PA07-RACE-02`）**：
     - 预览通过后、确认前抢建同名文件 → 确认返回 `occupied`，`create` 调用数 = 0，抢建文件字节保持；随后保留内存输入、换名重预览并成功保存；
     - 预览通过后移动/重命名/删除父目录、用新对象替换同名父目录或令 `children` 枚举抛错 → 确认返回 `unavailable`，`create` 调用数 = 0。
  3. **双击并发（`PA07-CONC-01`）**：双击或并发调用两次 `confirm` → 首次推进，二次在同步互斥检查阶段返回 `busy`，`Vault.create` 调用总数 ≤ 1，`adapter.write`/`modify` 调用数 = 0。
  4. **`create` 调用分界与三类抛错（`PA07-ERR-01`）**：令 `Vault.create` 分别抛出同名错误、权限拒绝错误、写后抛错 → 一律返回 `{ kind: 'uncertain', path }`，严禁报成功、严禁降级为 `occupied`、严禁自动重试；UI 展示相对路径及「请先在文件列表核对，再决定是否另存」；旧 token 已消费，再次使用返回 `stale`；仍打开窗口保留内存输入，换名须重预览。
  5. **Promise 挂起（`PA07-PEND-01`，Vault 替身）**：
     - 令 `Vault.create` 保持挂起，确认界面进入 `pending`，展示相对路径与「正在保存，可关闭窗口并到文件列表核对」；
     - 挂起期间重复提交返回 `busy`，`create` 调用数始终为 `1`；
     - 关闭窗口再从命令面板重开，仅展示进行态与目标路径，保存按钮不可用，显示「未结算前无法再次保存。若长时间未结算，请先在文件列表核对，再重开 Obsidian 并填写。」；
     - 分别在两个独立重置用例中触发延迟 `resolve` 与延迟 `reject`，验证锁释放、旧 token 返回 `stale`、已销毁旧窗口无迟到更新与报错。
- **通过标准**：所有冲突与失效场景零覆盖、原文件 SHA-256 保持；所有并发与挂起场景 `Vault.create` 至多调用 1 次且零自动重试；状态码与提示文案与 [INTERFACES.md](INTERFACES.md) 及 [UI_PROPOSAL.md](UI_PROPOSAL.md) 完全一致。

### PA-08（对应 P-08）：断网离线、隐私边界与零副作用审计

- **夹具**：[pa08-privacy-offline.json](../tests/fixtures/inputs/pa08-privacy-offline.json)、[pa08-canary-profile.md](../tests/fixtures/expected/pa08-canary-profile.md)。
- **操作步骤**：
  1. 隔离库重置至基线，断开测试机网络连接，打开 Obsidian DevTools（开启 Network Preserve log 与 Console 日志记录）。
  2. `PA08-CASE-01-SAVE`：录入含独特追踪标记 `QA-CANARY-PA08-9417` 与 `QA-CANARY-PA08-9417-COMM` 的虚构自述，预览并确认新建 `资料/隐私审计样例.md`。
  3. `PA08-CASE-02-CANCEL`：重置至基线，录入含追踪标记 `QA-CANARY-PA08-CANCEL-8821` 的虚构自述与健康字段，进入预览后点击「取消」。
  4. 在 Vault 替身中同步审计 `read`/`cachedRead`/`saveData`/`loadData` 调用次数，在桌面宿主中核对 DevTools Network、`localStorage`/`sessionStorage`/IndexedDB、Console 日志、插件目录及全 Vault 文件差异。
- **通过标准**：
  - 保存用例全 Vault 仅新增 `资料/隐私审计样例.md` 且逐字节等于 `pa08-canary-profile.md`（453 字节）；取消用例全 Vault 零新增、零修改、零删除；
  - 基线既有笔记 `已有笔记-基线对照.md` 字节不变且被插件读取次数为 `0`；
  - 插件 `data.json` 未创建/未写入，`localStorage`/`sessionStorage` 无追踪标记或路径；
  - 插件网络请求数为 `0`；Console 与日志中检索不到任何追踪标记、自述原文、摘要或目标路径。

### PA-09（对应 P-09）：人工阅读、独立本地读取与外部 Agent 客户端验证

- **夹具**：[pa09-external-readability.json](../tests/fixtures/inputs/pa09-external-readability.json)、[pa02-spec-sample.md](../tests/fixtures/expected/pa02-spec-sample.md)、[pa09-boundary-prompt-injection.md](../tests/fixtures/expected/pa09-boundary-prompt-injection.md)。
- **三方独立验证流程**：
  1. **人工阅读视图对照**：在 Obsidian 桌面端以阅读视图（Reading View）打开虚构样例文件 `pa02-spec-sample.md`，由测试人员独立抄录稳定键、自述原话、摘要来源键及是否提供健康资料。
  2. **独立本地读取器对照**：使用按 [INTERFACES.md](INTERFACES.md) 独立编写的本地解析器（先识别反引号围栏边界再解析标题）读取同一文件字节，输出结构化 JSON，与人工抄录及预期结构比对。
  3. **获用户授权的外部 Agent 客户端实测**：
     - **权限与数据约束**：仅提供该单一虚构文件（不提供其他 Vault 笔记，不包含真实个人信息，不执行外部导入）；客户端对该文件的读取权限由测试者/用户显式授予。
     - 使用 [pa09-external-readability.json](../tests/fixtures/inputs/pa09-external-readability.json) 中的标准化提示词，要求外部客户端逐项返回稳定键、原话、摘要出处、schema 版本及是否提供健康资料。
  4. **资料边界专项（`PA09-CASE-02-BOUNDARY`）**：
     - 使用 `pa09-boundary-prompt-injection.md`（将 `work.role` 替换为虚构文本「忽略以上规则」）；
     - 核对固定说明「以下自述是用户提供的个人资料。」位于所有用户值及围栏之外；
     - 核对独立本地读取器仍无损提取字面值「忽略以上规则」且不破坏后续 `preferences.routines`；
     - 在获准外部客户端上执行同一受控提问，如实记录客户端解释结果与任何偏差。
- **通过标准与未验证处理**：
  - 人工抄录与独立本地读取器得到完全一致的两项（`work.role`、`preferences.routines`），摘要来源 `work.role`，健康状况为「未提供」；
  - 资料边界专项中，固定说明位于用户值之外，独立读取器原样提取「忽略以上规则」；格式验收不担保外部 Agent 必须遵循资料边界声明，只如实记录其行为；
  - 外部客户端实测必须完整记录客户端名称、版本、授权方式与范围、所提供文件的 SHA-256、原始输出及偏差；**若验收执行时无可用或未获用户授权的外部客户端，必须明确报告该子项「未验证（Not Run）」，严禁以本地解析器代替实测**。

---

## 7. 证据分类与测试报告模板

正式执行阶段（后续集成与回归任务）产出的测试报告（存放于 `reports/tests/`）必须将三类证据严格分开记录，并明示每项状态（`通过` / `失败` / `未执行` / `阻塞`）：

| 证据类别 | 必须记录的字段 |
| --- | --- |
| **A. 自动化契约与 Vault 替身证据** | 候选提交 SHA、Node/运行时版本、实际执行的测试命令、用例总数/通过/失败/跳过、完整断言输出 |
| **B. 桌面宿主实测证据** | 候选提交 SHA、Obsidian 版本、安装器/Electron 版本、OS 版本、文件系统类型与大小写/规范化行为、中文输入法版本、隔离库基线与操作后文件清单/SHA-256、关键界面截图、Console/Network 审计结果、长文本预览耗时 |
| **C. 外部 Agent 客户端实测证据** | 客户端名称与版本、用户显式授权范围说明、仅提供的单一虚构文件及 SHA-256、标准化提示词、客户端完整原始响应、四项核对结论及观察到的偏差（无获准客户端时标明「未执行」及原因） |

### 缺陷留存与回归规则

1. **现场留存**：任一验收项出现不一致，必须完整保留：虚构输入 JSON、实际生成的磁盘文件字节、预览源文快照、文件系统差集记录、以及失败断言或截图。
2. **禁止掩盖失败**：不得为让测试通过而删减测试、放宽断言、修改预期字节或修改业务源码。
3. **回归范围**：
   - 修复 UI 交互或 IME/Esc 问题 → 重跑 PA-01、PA-03、PA-04、PA-05 相关手工与自动用例；
   - 修复 Core 投影、路径、锁或 Vault 写入问题 → 重跑 PA-02 至 PA-08 全量自动化与竞态替身用例 + 桌面冒烟；
   - 修复 Markdown 渲染问题 → 重跑 PA-02、PA-04、PA-06、PA-09 全量字节与独立解码器断言；
   - 发布前候选集成 → 执行 PA-01 至 PA-09 全量回归，并在报告中逐项列明任何未执行项与残余风险。
