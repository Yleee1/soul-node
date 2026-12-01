# v1 候选架构

## 模块与依赖

| 模块（建议位置） | 职责、输入与输出 | 所有权建议 |
| --- | --- | --- |
| 插件入口 src/main.ts | onload 注册 addCommand，按需创建 Modal，持有本实例唯一会话和提交锁；全部成功时将本次 TFile 交给 workspace.getLeaf().openFile。 | 集成负责人 |
| src/ui/setup-modal.ts | 接收领域勾选与目录名，用原生控件呈现编辑、预览和结果；仅触发会话操作。 | Frontend |
| src/templates/ | 提供静态中文字段和出链关系；按选项、最终目标路径渲染 Markdown。 | Template |
| src/generator/plan.ts | 校验输入，调用模板，产出完整不可变计划；校验路径唯一、父目录闭合、出链仅指向计划内文件。 | Core |
| src/vault/apply.ts | 接收会话绑定的计划，检查当前 Vault 的可见元数据，执行新建，返回逐项结果。 | Core |

UI → 会话 → 计划器 → 模板。会话把同一计划分别交给只读冲突检查、预览和写入器。只有入口、UI 和 Vault 层依赖宿主；模板及计划器可用虚构输入独立检验。共享类型由 Core 单独维护，UI 与模板按[接口](INTERFACES.md)消费。

## 生命周期和数据

启动只注册命令。打开向导后才构建计划，取消时释放计划及监听器。生成期间即使关闭 Modal，入口仍持锁直到当前调用结算。卸载时使会话失效、停止调度并清理界面。文件以外的状态只驻留内存，重新启用后从编辑状态开始。打开失败独立于写入结果，不重新提交。

采用 TypeScript、npm、esbuild，manifest 声明兼容范围，产物为 main.js，按需附 styles.css。批准后的脚手架任务负责锁定具体版本与构建配置。开发宿主采用独立测试 Vault。[官方示例](https://github.com/obsidianmd/obsidian-sample-plugin) · [官方构建指南](https://docs.obsidian.md/Plugins/Getting%20started/Build%20a%20plugin)

## 设计取舍

逐项创建可以准确报告成功边界，代价是遇错可能留下半成品。自动清理可能删除期间由其他进程改写的内容，因此恢复由用户另选目录。按确认计划直接写入可避免二次渲染漂移。项目级事务、临时目录改名、通用模板语言及自定义持久化均无首版依赖。
