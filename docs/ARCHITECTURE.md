<a id="architecture"></a>

# 架构说明

源码基准：`72a46c76`；核对日期：2026-12-06。代码变化后复用本文前，请先检查[验证范围](VERIFICATION.md)和[源码指纹](REPOSITORY_CONTEXT.json)。

本轮重新核对模块入口及相关源码指纹，并重跑构建和选定测试。完整诊断见[六维诊断](AUDIT.md)；架构关系、运行验证与部署前提分别记录。

![模块职责与主要依赖](diagrams/architecture.svg)

[可编辑 draw.io 图源](diagrams/architecture.drawio) · [图表维护说明](diagrams/README.md) · [执行数据流](DATAFLOW.md)

<a id="composition-and-boundaries"></a>

## 组装方式与模块边界

应用创建 Agent 和工具，选择 Memory 适配器，并将它们注册到 [VoltAgent](../packages/core/src/voltagent.ts)。服务端提供者接收注册表及其他依赖；请求处理器从注册表中找到 Agent，再调用其执行方法。应用也可以绕过 HTTP 层，直接调用 Agent。

| 模块 | 职责 | 核对源码 |
| --- | --- | --- |
| `core` 组装 | 注册 Agent / 工作流，组装共享依赖与服务端 | [voltagent.ts](../packages/core/src/voltagent.ts)、[AgentRegistry](../packages/core/src/registries/agent-registry.ts) |
| HTTP 边界 | 校验请求、注册路由、配置鉴权、适配响应 | [Hono 路由](../packages/server-hono/src/routes/index.ts)、[应用工厂](../packages/server-hono/src/app-factory.ts)、[处理器](../packages/server-core/src/handlers/agent.handlers.ts) |
| Agent 运行时 | 准备上下文、解析模型、绑定工具、运行 AI SDK 循环、记录步骤与用量 | [agent.ts](../packages/core/src/agent/agent.ts) |
| 工具与委派 | 参数 schema、执行包装、子 Agent 交接、共享上下文元数据 | [ToolManager](../packages/core/src/tool/manager/ToolManager.ts)、[SubAgentManager](../packages/core/src/agent/subagent/index.ts) |
| 工作流 | 类型化步骤、分支、挂起、检查点与恢复执行 | [workflow/core.ts](../packages/core/src/workflow/core.ts)、[chain.ts](../packages/core/src/workflow/chain.ts) |
| 会话状态 | 转换和合并消息片段、调度持久化、提供存储操作 | [缓冲区](../packages/core/src/agent/conversation-buffer.ts)、[队列](../packages/core/src/agent/memory-persist-queue.ts)、[MemoryManager](../packages/core/src/memory/manager/memory-manager.ts)、[Memory](../packages/core/src/memory/index.ts) |
| 存储适配器 | 序列化消息与步骤，实现会话和工作流状态操作 | [StorageAdapter 契约](../packages/core/src/memory/types.ts)、[LibSQL 核心](../packages/libsql/src/memory-core.ts) |
| 可观测性与评估 | 跟踪执行生命周期、本地评分、汇总数据集实验结果 | [追踪上下文](../packages/core/src/agent/open-telemetry/trace-context.ts)、[评估执行器](../packages/evals/src/experiment/run-experiment.ts) |

<a id="what-the-diagrams-relationships-mean"></a>

## 图中连线的含义

| 关系 | 组装或调用依据 |
| --- | --- |
| 应用 → HTTP 提供者 | `VoltAgent` 在构造时传入服务端依赖；见 [voltagent.ts](../packages/core/src/voltagent.ts) |
| HTTP 处理器 → Agent | `handleGenerateText` 从注册表查找 Agent 并调用 `generateText`；见 [agent.handlers.ts](../packages/server-core/src/handlers/agent.handlers.ts) |
| 工作流 → Agent | Agent 类型的工作流步骤调用已配置的 Agent；见 [and-agent.ts](../packages/core/src/workflow/steps/and-agent.ts) |
| Agent → 子 Agent | `SubAgentManager.handoffTask` 选择子 Agent，并调用其配置的执行方法；见 [subagent/index.ts](../packages/core/src/agent/subagent/index.ts) |
| Agent → 模型 / 工具 | `generateText` 将解析后的模型、包装后的工具及停止条件传给 AI SDK；见 [agent.ts](../packages/core/src/agent/agent.ts) |
| Agent → 追踪上下文 | 运行时 span 包裹模型、工具和记忆操作；见 [trace-context.ts](../packages/core/src/agent/open-telemetry/trace-context.ts) |
| Agent → 会话记忆 | 步骤回调先进入缓冲区，再经过队列和管理器；见[数据流](DATAFLOW.md) |
| 工作流 → 已配置的持久化存储（虚线） | 执行使用选定的 Memory 后端及其工作流状态 API；下文说明内存回退行为。见 [workflow/core.ts](../packages/core/src/workflow/core.ts) |
| Memory → 存储 | `Memory.addMessage` 将操作委托给配置的适配器；见 [memory/index.ts](../packages/core/src/memory/index.ts) |

图中选取了有源码依据的主要关系，不能据此认定已覆盖完整调用图、实际部署拓扑或外部服务的运行情况。

<a id="model-storage-and-deployment-boundaries"></a>

## 模型、存储与部署边界

- 模型推理由外部 AI SDK 提供者承接。仓库实现上下文组装、工具编排和状态处理；框架依赖模型这一事实，不能证明仓库内存在自行训练的网络或已测得的质量分数。
- 工具实现决定它执行本地工作、远程 I/O 还是其他副作用。提供者侧工具、客户端工具与普通本地 `execute` 函数的路径不同，判断其生命周期前先检查 [ToolManager](../packages/core/src/tool/manager/ToolManager.ts)。
- 记忆适配器、工作流检查点、语义检索向量和遥测记录具有不同契约。回复成功并不能证明这些存储都已更新。
- Hono 仅在配置 `authNext` 或旧版 `auth` 时安装鉴权中间件。判断路由暴露范围或租户隔离前，必须核对实际应用配置与部署。
- 持久化工作流恢复需要合适的记忆后端。[创建工作流](../packages/core/src/workflow/core.ts)时，若未提供显式或全局工作流记忆，会回退到 `InMemoryStorageAdapter`。

<a id="cross-package-changes"></a>

## 跨包变更

公共包的导入指向已构建的 `dist` 导出。仅建立 workspace 链接可能仍然缺少这些导出；跨包执行前，应先构建相关包及其依赖。通过当前的[包脚本](../package.json)和 [Nx 配置](../nx.json)确定构建与检查依赖图。

消息契约变化时，要追踪转换器、缓冲合并、管理器、适配器序列化、API 读取方，以及后续模型上下文读取方。静态导入关系无法覆盖数据库迁移、动态注册或外部消费方。[开发指南](DEVELOPMENT.md)列出了相应边界和检查入口。
