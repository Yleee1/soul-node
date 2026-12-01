# 桌面插件 · v1 架构与任务顺序

用户操作 → 原生 Modal → 内存草稿与逐项同意 → 有序自述 → Markdown 源文 → 精确预览 → Vault 新建。用户日后自行选择的外部阅读客户端位于这条写入流程之外。

| 边界／唯一所有者 | 建议文件 | 输入输出与限制 |
| --- | --- | --- |
| 插件入口与构建／Integration | src/main.ts、manifest.json、package.json、锁文件与打包配置 | onload 注册命令、连接 UI 与 Core，onunload 释放会话及监听器。npm 管理工具，TypeScript 校验契约，esbuild 输出 main.js。manifest 声明 isDesktopOnly: true。 |
| 原生输入与预览／Frontend | src/ui/、styles.css | 维护窗口导航，呈现字段及逐项同意，调用核心编辑或确认操作，用纯文本控件展示快照。 |
| 本地核心与共享契约／Core | src/core/、src/types/ | 管理字段目录、会话版本和实例级提交锁（create 挂起时跨窗口保留）；剔除空白与未授权字段，拥有路径及格式契约的共享类型。 |
| Markdown／Template | src/templates/ | 纯函数接收获准键值，输出确定文本；摘要引用和围栏由同一渲染器产生。 |
| Vault 适配／Core | src/vault/ | 从宿主取得当前库和文件夹元数据，校验已选位置、处理新建及错误。 |
| 独立验证／QA | tests/fixtures/、分配的测试与报告 | 模拟竞争和保存异常，独立提取虚构 Profile，对照宿主和外部阅读结果。 |

原生窗口与插件同进程，核心、渲染器不依赖网络、服务端或厂商 SDK。相较直接编辑笔记，内存草稿允许在确认前丢弃全部个人资料。对外仅以生成文件和[版本化格式](INTERFACES.md)交换数据。

**派发顺序**：总控收集对[交互方案](UI_PROPOSAL.md)和规格的意见，独立审查、必要修订、用户批准并合入后才派发实现。第一批由 Integration 验证桌面加载，Core 建立契约，QA 建立隔离夹具。随后 Frontend 对模拟契约实现窗口、Core 实现会话与写入、Template 实现渲染；三者各自持有上表唯一路径，接口变动报总控。集成负责人串接各模块，QA 执行回归和跨阅读端验证，独立审查后报批。同期最多三名 Worker。
