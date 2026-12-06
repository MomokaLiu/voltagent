<a id="request-and-state-data-flows"></a>

# 请求与状态数据流

源码基准：`72a46c76`；核对日期：2026-12-06。图依据源码绘制；哪些环节经过实际执行，见[验证记录](VERIFICATION.md)。

![请求、工具结果与记忆生命周期](diagrams/dataflow.svg)

[可编辑 draw.io 图源](diagrams/dataflow.drawio) · [架构说明](ARCHITECTURE.md) · [开发指南](DEVELOPMENT.md)

<a id="request--tool-result--next-conversation-turn"></a>

## 请求 → 工具结果 → 下一轮会话

| 阶段 | 输入与输出 | 实现 |
| --- | --- | --- |
| HTTP 入口 | 请求体与选项 → 查找并执行 Agent | [Hono 路由](../packages/server-hono/src/routes/index.ts)、[server-core 处理器](../packages/server-core/src/handlers/agent.handlers.ts) |
| 上下文准备 | 用户输入、身份、会话历史、指令与工具 → 模型消息和执行上下文 | [agent.ts](../packages/core/src/agent/agent.ts) 中的 `prepareExecution` 与记忆选项解析 |
| 模型 / 工具循环 | 模型发起工具调用 → 通过 schema 校验的工具执行 → 工具结果；由停止条件限制循环 | [Agent 执行](../packages/core/src/agent/agent.ts)、[ToolManager](../packages/core/src/tool/manager/ToolManager.ts) |
| 步骤回调 | AI SDK 响应消息 → 合并后的 `UIMessage` 片段 | [agent.ts](../packages/core/src/agent/agent.ts) 中的 `createStepHandler`、[ConversationBuffer](../packages/core/src/agent/conversation-buffer.ts) |
| 保存调度 | 缓冲区中已变化的消息 → 按会话串行执行的持久化任务 | [MemoryPersistQueue](../packages/core/src/agent/memory-persist-queue.ts) |
| 存储调用 | 确认会话存在 → 携带上下文与元数据保存消息 | [MemoryManager](../packages/core/src/memory/manager/memory-manager.ts)、[Memory](../packages/core/src/memory/index.ts) |
| 数据库写入 | 消息 ID 与会话 → 插入或更新序列化的片段和元数据；步骤记录使用独立表 | [LibSQL 记忆核心](../packages/libsql/src/memory-core.ts) |
| 后续轮次 | 读取已持久化历史 → 转换为下一轮模型上下文 | [MemoryManager 历史准备](../packages/core/src/memory/manager/memory-manager.ts)、[消息转换器](../packages/core/src/utils/message-converter.ts) |

普通工具结果通过 `toolCallId` 关联，并合并到 assistant 消息片段中。一条已持久化的 assistant 消息可能同时包含 `reasoning`、`tool-lookup` 之类的工具片段，以及最终 `text`。不能假定每个工具结果都会成为一条角色为 `tool` 的独立数据库记录。

本轮补充实验使用真实本地 LibSQL 和模拟模型，完成“实际工具执行 → 保存 → 关闭重开数据库 → 重建 Agent → 下一轮模型输入”的检查，断言工具结果中的嵌套中文字段和数值完整保留。该路径存储的工具输出带有 AI SDK 的 `json` 封装；验证比较封装内的完整业务对象，不能把裸对象与封装对象直接等同。它证明本次选定路径可回放这些字段，不能推广到所有工具分支、外部适配器或任意新字段。见[本轮验证](VERIFICATION.md#rerun-20261206)。

<a id="persistence-timing-and-the-failure-branch"></a>

## 持久化时机与失败分支

队列默认使用 200 ms 防抖。工具结果可能触发立即刷新，执行结束时还会进行最终刷新。`conversationPersistence.mode`、只读记忆选项、身份等配置会改变适用行为，应核对当前选项。

`ConversationBuffer.drainPendingMessages()` 在管理器完成存储调用前，已经清空待保存集合。`MemoryManager.saveMessage()` 会捕获写入异常、结束一个错误 span 并记录日志。现有测试明确预期：写入被拒绝时，对调用方仍正常结束而不抛错。

2026-12-06 的受控实验证实了这一边界：拒绝 assistant 写入后，仍可获得生成文本；独立 SQL 查询发现 assistant 记录为零。这不构成重试或恢复保证。见[实际验证结果](VERIFICATION.md#executed-results)和[可靠性建设建议](ROADMAP.md#proposed-work)。

用户消息的保存路径与 assistant 检查点写入也是分开的。共享会话 ID 并不代表二者处于同一个原子事务。

<a id="workflow-state-is-a-separate-path"></a>

## 工作流状态使用独立路径

1. [创建工作流](../packages/core/src/workflow/core.ts)时，依次解析显式工作流记忆、全局工作流记忆或内存回退实现。
2. 一次运行通过记忆状态 API 记录执行 ID、步骤进度、工作流状态、用量和检查点数据。
3. 挂起时记录恢复位置，以及后续恢复执行所需的检查点数据。Agent 步骤通过 [and-agent.ts](../packages/core/src/workflow/steps/and-agent.ts)进入 Agent 运行时。
4. 跨进程恢复还依赖持久化存储、当前 schema、应用组装方式和副作用处理。默认内存状态与进程内挂起 / 恢复测试不能证明重启后可以恢复。

修改 schema、清理、取消或重试行为时，应分别考虑消息记录、工具步骤记录和工作流检查点。

<a id="context-summarization"></a>

## 上下文摘要

启用摘要后，[apply-summarization.ts](../packages/core/src/agent/apply-summarization.ts)默认在估算达到 170,000 token 时触发，保留最近 6 条非 system 消息，并将摘要输出上限设为 800 token。估算使用基于字符的启发式方法，并截断部分内容，并非模型提供者的精确 token 计数。摘要失败时保留原始消息。更换模型或调整保留内容时，要检查上下文余量和摘要错误路径。

<a id="updating-this-description"></a>

## 何时更新本文

消息结构、工具合并行为、队列时机、记忆错误处理或工作流检查点字段变化时，需要重新检查相关流程和消费方。同步更新 draw.io 图源与预览，再在[验证记录](VERIFICATION.md)中记录新检查。[源码上下文清单](REPOSITORY_CONTEXT.json)列出了本版文档所核对的文件。
