# 四张系统架构地图

基于上游源码 `72a46c76`，2026 年 12 月 11 日核对。用[最小启动](QUICK-START.md)里的 `with-tools` 定位服务装配，再用同一 Agent 的文本请求理解调用与数据流。第四张图转到会调用 Agent 的工作流，展示它独立的执行状态。

[四页可编辑 draw.io](diagrams/onboarding/system-map.drawio)

## 模块依赖

![VoltAgent 模块依赖图](diagrams/onboarding/modules.svg)

`examples/with-tools` 创建 Agent、LibSQL 记忆和 Hono 提供者。`VoltAgent` 把 Agent 放入注册表并向 HTTP 提供者传入依赖。Hono 接入请求，`server-core` 负责查找与调用，`core` 处理模型、工具、会话。数据库由 `StorageAdapter` 隔开，具体示例选择 LibSQL。虚线表示注册关系。工作流可通过 Agent 步骤调用运行时，但有自己的状态接口。

[应用装配](../examples/with-tools/src/index.ts#L16) · [框架与注册表](../packages/core/src/voltagent.ts#L134) · [存储接口](../packages/core/src/memory/types.ts) · [工作流 Agent 步骤](../packages/core/src/workflow/steps/and-agent.ts)

## 核心调用链

![VoltAgent 文本请求调用链](diagrams/onboarding/calls.svg)

在 `POST /agents/:id/text` 入口，处理器取出 Agent 和请求选项。`Agent.generateText` 组装模型消息及可用工具，再进入 AI SDK 的执行循环。若模型选择本例的 `checkCalendar`，循环调用以 schema 声明参数的本地工具，把结果交回模型。Agent 收拢步骤和最终结果，处理器返回 `data.text`、用量与工具相关字段。找不到 Agent 时在处理器返回失败，模型或执行异常进入错误响应。

[Hono 文本入口](../packages/server-hono/src/routes/index.ts#L98) · [处理器](../packages/server-core/src/handlers/agent.handlers.ts#L63) · [Agent 生成](../packages/core/src/agent/agent.ts#L1200) · [示例工具](../examples/with-tools/src/tools/calendar.ts#L53)

## 数据流

![工具结果写入与下一轮读取](diagrams/onboarding/data.svg)

步骤回调把 AI SDK 的响应消息加入会话缓冲。转换和合并使用 `toolCallId` 关联工具调用与结果，结果可保存在 assistant 的 `UIMessage.parts`。启用写入且上下文具备用户、会话 ID 时，由队列排队，经记忆管理器交给 `StorageAdapter`。示例的默认 LibSQL 库为 `.voltagent/memory.db`，按 `conversation_id + message_id` 写入消息片段。下一轮读取同一用户、同一会话的历史，再转成模型消息。

写入失败可以被记忆管理器捕获并记录。看到回复后，如果还要判断消息是否保存，应查看会话读回。步骤回调、用户输入保存、工具步骤记录分别存在各自路径。

[步骤回调](../packages/core/src/agent/agent.ts#L7422) · [消息转换](../packages/core/src/utils/message-converter.ts#L318) · [队列](../packages/core/src/agent/memory-persist-queue.ts#L88) · [记忆管理器](../packages/core/src/memory/manager/memory-manager.ts#L105) · [LibSQL 写入](../packages/libsql/src/memory-core.ts#L458) · [历史读取](../packages/core/src/memory/manager/memory-manager.ts#L564)

## 状态机

![工作流挂起、恢复与退出](diagrams/onboarding/states.svg)

工作流执行以 `executionId` 为键。一步请求挂起时，记忆后端接收 `suspended`、步骤位置、工作流状态及检查点。恢复入口按原执行和检查点构造 `resumeFrom`，继续相应步骤。正常、异常和取消分别进入 `completed`、`error`、`cancelled`。默认后端由工作流显式配置、全局配置或内存回退决定，单次运行还可以覆盖。跨进程恢复需要新进程能够读取原来的持久化状态。被中断但仍标记 `running` 的执行另有重启入口。

[记忆选择与挂起写入](../packages/core/src/workflow/core.ts#L933) · [恢复执行位置](../packages/core/src/workflow/core.ts#L1428) · [挂起检查点](../packages/core/src/workflow/core.ts#L2142) · [重启仍在运行的执行](../packages/core/src/workflow/core.ts#L2712) · [执行结果类型](../packages/core/src/workflow/types.ts#L141)
