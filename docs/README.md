<a id="engineering-entry-point"></a>

# 工程接手入口

VoltAgent 是一个 TypeScript Agent 执行框架。应用提供模型、工具、记忆存储和可选的服务端；框架负责准备上下文、执行工具、管理会话与工作流状态，并输出遥测数据。

先阅读根目录的 [Agent 规则](../AGENTS.md) 和 [本轮交接](../HANDOFF.md)，再从[最小启动](QUICK-START.md)和[四张系统地图](ARCHITECTURE-MAP.md)开始。源码快照为 `72a46c76`（core `2.11.0`），接手路径于 2026 年 12 月 11 日重新核对。

<a id="choose-the-next-document"></a>

## 按任务选择文档

| 任务 | 阅读材料 | 实现入口 |
| --- | --- | --- |
| 继续本轮工作 | [交接文档](../HANDOFF.md) | 当前版本、关键决策、验证边界与第一项行动 |
| 启动最小示例并确认 Agent 已注册 | [最小启动](QUICK-START.md) | [with-tools 的装配入口](../examples/with-tools/src/index.ts) |
| 从请求追到状态与结果 | [四张地图](ARCHITECTURE-MAP.md) | 模块、调用、数据读写和工作流生命周期 |
| 查看本轮完整诊断与证据边界 | [六维诊断](AUDIT.md) | 仓库演进、工程配置、质量门禁、运行边界及后续建设 |
| 理解模块边界与各包职责 | [架构说明](ARCHITECTURE.md) | [VoltAgent 组装入口](../packages/core/src/voltagent.ts)、[包结构](structure.md) |
| 追踪请求、工具结果或已保存的会话 | [数据流](DATAFLOW.md) | [Agent](../packages/core/src/agent/agent.ts)、[缓冲区](../packages/core/src/agent/conversation-buffer.ts)、[持久化队列](../packages/core/src/agent/memory-persist-queue.ts) |
| 修改消息字段或存储行为 | [开发指南：消息与存储变更](DEVELOPMENT.md#message-and-storage-changes) | [消息转换](../packages/core/src/utils/message-converter.ts)、[记忆管理](../packages/core/src/memory/manager/memory-manager.ts)、[LibSQL](../packages/libsql/src/memory-core.ts) |
| 修改工具或子 Agent 的行为 | [开发指南：执行与协议变更](DEVELOPMENT.md#execution-and-protocol-changes) | [ToolManager](../packages/core/src/tool/manager/ToolManager.ts)、[SubAgentManager](../packages/core/src/agent/subagent/index.ts) |
| 修改 API 或鉴权行为 | [开发指南：协议边界](DEVELOPMENT.md#execution-and-protocol-changes) | [Hono 应用工厂](../packages/server-hono/src/app-factory.ts)、[server-core 处理器](../packages/server-core/src/handlers/agent.handlers.ts) |
| 处理工作流恢复 | [工作流状态流](DATAFLOW.md#workflow-state-is-a-separate-path) | [工作流执行](../packages/core/src/workflow/core.ts)、[andAgent](../packages/core/src/workflow/steps/and-agent.ts) |
| 决定下一步建设方向 | [建设建议](ROADMAP.md) | 每项建议均附有依据、影响路径和验收条件 |
| 复用之前的通过结果 | [验证记录](VERIFICATION.md) | 先检查[源码指纹](REPOSITORY_CONTEXT.json)和相关差异 |

<a id="before-implementing-a-task"></a>

## 开始实现前

1. 检查当前分支、HEAD 和工作区改动，将相关源码与 [REPOSITORY_CONTEXT.json](REPOSITORY_CONTEXT.json) 中的记录比较。HEAD 或未提交文件的变化可能使结论失效；仅修改文档本身不会使未变化的源码依据失效。
2. 沿着一个相关行为，从入口追踪到状态变化或副作用。将文档中的符号链接作为起点，阅读其当前实现和调用方。
3. 按[开发指南](DEVELOPMENT.md)和已有的[测试约定](testing.md)选择检查。历史通过结果保留其原日期；新实现需要实际重跑，才能获得新的通过结论。

<a id="where-knowledge-belongs"></a>

## 各类知识放在哪里

当前实现及其源码依据放在架构和数据流文档；环境与变更注意事项放在开发指南；建设建议在正式采纳前放在路线图；实际命令结果及其适用范围放在验证记录。行为变化时更新相关专题，根目录的 Agent 入口保持简短。

可编辑图源及由其生成的 SVG 预览位于 [diagrams/](diagrams/README.md)。新 Agent 可以直接使用这些项目内文档，无须依赖飞书账号、此前聊天或某台机器上的产物目录。

2026 年 12 月 6 日曾完成 9 个相关项目构建与选定测试，最终 281 通过、0 失败、1 跳过。具体范围和工具字段回放检查见[历史验证](VERIFICATION.md#rerun-20261206)。
