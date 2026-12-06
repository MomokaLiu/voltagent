<a id="development-guide-for-cross-package-changes"></a>

# 跨包变更开发指南

遵循 [AGENTS.md](../AGENTS.md) 及已有的[工具](tooling.md)、[测试](testing.md)和[静态检查](linting.md)约定。本文补充导航与已观察到的注意事项，基于源码 `72a46c76`，已有项目规则继续适用。

<a id="prepare-a-reproducible-checkout"></a>

## 准备可复现的检出环境

- 根目录 [package.json](../package.json) 固定使用 `pnpm@8.10.5`，提交的锁文件使用格式 6。2026-12-06 的本地核验中，pnpm 11 安装尝试拒绝了该格式。应选用固定版本的包管理器，避免为了搭建分析环境而重写锁文件。
- 导入包的公共导出前，先构建 workspace 依赖。相关包清单导出 `dist`，而 workspace 链接指向本地包。
- 一次性验证使用 `vitest run`。调用包级 `test` 命令前检查当前脚本，避免意外进入交互或 watch 模式。
- Core 测试可能与实现放在同一目录。根目录没有 `tests/` 并不代表没有测试：当前快照包含 204 个包级 `*.spec.ts` 文件，此外还有类型测试。
- 上述 204 个文件按 Git 跟踪的 `packages/` 口径统计，包含被 [workspace 清单](../pnpm-workspace.yaml)排除的 `vercel-ai-exporter` 中 1 个文件。比较 CI 包级矩阵时要区分 Git 目录、实际 workspace 与条件化 E2E 的范围。

下列示例在准备好依赖后，从仓库根目录运行。这些命令用于导航和选择检查，覆盖范围需结合实际影响包判断。

```sh
pnpm exec lerna run build --scope @voltagent/libsql --scope @voltagent/server-hono --include-dependencies --concurrency 2
pnpm --dir packages/core exec vitest run src/agent/conversation-buffer.spec.ts src/agent/memory-persist-queue.spec.ts
pnpm --dir packages/server-hono exec vitest run
pnpm --dir packages/e2e exec vitest run src/message-persistence.libsql.e2e.spec.ts
```

最后一条命令直接选择本地 LibSQL 测试。`e2e` 包的聚合测试脚本还会通过 Docker 启动 PostgreSQL，应选择与任务匹配的后端和环境。见 [packages/e2e/package.json](../packages/e2e/package.json)。

<a id="message-and-storage-changes"></a>

## 消息与存储变更

| 契约或行为 | 优先阅读 | 重要消费方与检查 |
| --- | --- | --- |
| 工具输入 / 输出片段 | [message-converter.ts](../packages/core/src/utils/message-converter.ts)、[conversation-buffer.ts](../packages/core/src/agent/conversation-buffer.ts) | `toolCallId`、输入 / 输出 / 状态合并、后续模型消息转换、转换器与缓冲区测试 |
| 检查点时机 / 错误处理 | [memory-persist-queue.ts](../packages/core/src/agent/memory-persist-queue.ts)、[memory-manager.ts](../packages/core/src/memory/manager/memory-manager.ts) | 工具结果立即刷新、最终刷新、只读 / 身份分支、待保存消息的归属、队列与步骤持久化测试 |
| 新增元数据或序列化字段 | [Memory](../packages/core/src/memory/index.ts)、[StorageAdapter](../packages/core/src/memory/types.ts)、[LibSQL](../packages/libsql/src/memory-core.ts) | 单条 / 批量写入、旧格式读取、API 读取方、向量键、关闭重开及相同 ID 插入或更新 |
| 共享适配器接口 | [memory/types.ts](../packages/core/src/memory/types.ts) 及各实现 | LibSQL、Postgres、Supabase、D1 和内存实现的消费方；构建与各后端行为检查 |

所核对的管理器路径采用尽力保存策略：返回文本或刷新调用正常结束，都不能确认消息已落库。声称具备持久性时，应通过实际读回验证。使用 mock 的现有单元测试可以检查消息组装和查询结构；真实临时数据库可以验证序列化和可见性。两种测试支撑的结论不同。

LibSQL 的复合键是 `(conversation_id, message_id)`。检查重复写入是否更新预期行，以及用户或会话变化后是否会读取其他用户的历史。工具步骤记录属于独立契约。

工具输出还可能带有 AI SDK 的 `json` 封装。新增字段时，应分别断言存储格式和解封后的完整业务对象，并检查下一轮模型实际收到的 `tool-result`，避免只验证数据库可读或最终摘要包含某段文字。本轮临时实验已验证嵌套中文字段的这条路径，复现要求见[验证记录](VERIFICATION.md#rerun-20261206)。

<a id="execution-and-protocol-changes"></a>

## 执行与协议变更

| 任务 | 实现 | 应考虑的检查 |
| --- | --- | --- |
| 工具执行 / schema | [ToolManager](../packages/core/src/tool/manager/ToolManager.ts)、[工具执行包装](../packages/core/src/agent/agent.ts) | 有效 / 无效输入、本地 / 提供者侧 / 客户端工具分支、取消和输出转换 |
| 子 Agent 委派 | [SubAgentManager](../packages/core/src/agent/subagent/index.ts) | 共享上下文、选中的执行方法、hooks、父子元数据、停止 / 提前退出行为 |
| HTTP 行为 | [Hono 应用工厂](../packages/server-hono/src/app-factory.ts)、[路由注册](../packages/server-hono/src/routes/index.ts)、[处理器](../packages/server-core/src/handlers/agent.handlers.ts) | 请求校验、已配置的鉴权、身份绑定、响应 / 流错误 |
| 工作流重启 | [workflow/core.ts](../packages/core/src/workflow/core.ts)、[挂起控制器](../packages/core/src/workflow/suspend-controller.ts) | 实际存储配置、检查点数据兼容性、恢复步骤、重复副作用 |
| 上下文窗口 / 摘要 | [apply-summarization.ts](../packages/core/src/agent/apply-summarization.ts) | 开关配置、触发估算、保留消息、摘要失败、模型上下文限制 |

Hono 仅在配置鉴权时安装相应中间件。对外提供服务前，要检查实际应用的组装与配置。若要求重启恢复，应选择持久化工作流记忆；内存回退是一个执行选项，不能据此承诺持久性。

按根目录规则使用 `@voltagent/internal` 的 `safeStringify`。消息和工具载荷可能进入日志与追踪记录，新增字段前应考虑它会通过遥测暴露哪些内容。

<a id="finish-a-change"></a>

## 完成一次变更

沿行为追踪消费方，选择相关现有测试；变更契约需要时，补充真实集成检查，再执行仓库要求的对应检查。当前 [PR 工作流](../.github/workflows/pull-request.yml)分别设置了构建、静态检查、包级测试和条件化 E2E 路径。某个包被构建过，并不能证明其行为测试已经执行。

记录实际命令、退出结果和未测试环境。实现或决策变化时，更新相关[架构](ARCHITECTURE.md)、[数据流](DATAFLOW.md)或[建设建议](ROADMAP.md)。只有重新核对相关结论后，才刷新支撑它们的源码指纹。
