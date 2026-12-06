<a id="verification-record-and-freshness"></a>

# 验证记录与时效

本文记录特定日期和源码快照下的证据，不能据此认定每个检出环境的全部仓库检查均已通过。基准为 `72a46c76b4507e1f98b41d5050a92bd30587eb70`（core `2.11.0`）。命令于 2026-12-06 在隔离检出目录中执行；当时原检出目录的源码和锁文件保持不变。

<a id="executed-results"></a>

## 已执行的结果

环境：macOS ARM64、Node `26.13.0`，使用固定的 pnpm `8.10.5` 安装依赖。此结果来自单一本地环境，并未执行 CI 的 Node 20/22/24 矩阵。

| 检查 | 实际结果 | 可支撑的结论 |
| --- | --- | --- |
| 构建 LibSQL、Hono 及其 workspace 依赖 | 9 个相关项目构建成功，包含类型声明 | 选定的构建 / 依赖路径在记录环境中完成 |
| 选定的 Core 测试 | 10 个文件；127 通过、1 跳过 | 覆盖缓冲区、队列、消息转换、持久化组装、摘要、委派及选定的工作流 / schema 行为 |
| Hono 测试 | 5 个文件；78 通过 | 选定的应用 / 路由测试完成；未启动公开监听服务 |
| LibSQL 测试 | 3 个文件；72 通过 | 现有适配器行为 / 查询结构测试完成；使用 mock 的测试仍受其边界限制 |
| 现有 LibSQL E2E | 1 个测试通过 | 5 轮会话、5 次工具调用、10 次 mock 模型调用、4 次历史回放检查；使用真实本地数据库核对 assistant 片段及已存步骤记录 |
| 补充数据库实验 | 2 个测试通过 | 关闭重开后保留片段与元数据；相同 ID 写入只更新一行；注入 assistant 存储失败后仍返回回复，assistant 记录为零 |
| 选定运行检查合计 | 20 个 spec 文件；280 通过、0 失败、1 跳过 | 覆盖上表选定路径，包含两个临时补充测试 |

上游跳过的用例为 `SubAgentManager handoffTask should call onHandoff hook with correct arguments when target agent has hooks`，未计入通过。补充实验是隔离检出目录中的临时核验用例，并未加入仓库永久测试集，不能将其结果视为自动持续运行的 CI 检查。

<a id="reproduction-entry-points"></a>

## 复现入口

安装固定版本的依赖后，从仓库根目录构建：

```sh
pnpm exec lerna run build --scope @voltagent/libsql --scope @voltagent/server-hono --include-dependencies --concurrency 2
```

在 `packages/core` 中运行 `vitest run`，并传入下列路径，即可选择记录中的 Core 用例：

```text
src/agent/conversation-buffer.spec.ts
src/agent/memory-persist-queue.spec.ts
src/agent/memory-persistence.integration.spec.ts
src/agent/step-persistence.spec.ts
src/memory/manager/memory-manager.spec.ts
src/utils/message-converter.spec.ts
src/agent/apply-summarization.spec.ts
src/agent/subagent/index.spec.ts
src/workflow/suspend-resume.spec.ts
src/workflow/step-schemas-runtime.spec.ts
```

Hono 和 LibSQL 包测试同样使用一次性结束的 `vitest run`。直接选择 [message-persistence.libsql.e2e.spec.ts](../packages/e2e/src/message-persistence.libsql.e2e.spec.ts)运行现有本地数据库 E2E；共享的[五轮测试用例](../packages/e2e/src/message-persistence.shared.ts)定义了模型 / 工具计数与历史断言。

复现两项补充结论时，创建临时本地 LibSQL 存储，断言关闭重开及相同 ID 插入或更新行为；再拒绝 assistant 写入，让 mock 模型 Agent 返回回复后独立查询数据库。测试用例与数据库应隔离并清理。

<a id="boundaries-and-invalidation"></a>

## 适用边界与失效条件

该轮运行未覆盖全部 204 个包级 spec 文件、完整类型测试矩阵、真实模型提供者推理、PostgreSQL / 云端集成、生产负载或进程崩溃恢复，也未进行模型质量或成本基准测试。

[REPOSITORY_CONTEXT.json](REPOSITORY_CONTEXT.json)记录了支撑这些文档的源码与配置指纹。复用前：

1. 比较相关路径及未提交改动，包括未跟踪的输入文件。
2. 若相关指纹变化，重新定位符号、核对结论和消费方。若此前未保存工作区改动后的文件内容，应重新阅读实现，不要从状态列表推断内容相同。
3. 语义变化时更新图和文字。只有实际执行后才能记录新的命令结果；仍有价值的历史结果保留原日期。

运行验证后补充的项目内文档，另行检查了链接、图源 / 预览和 Agent 导航。文档检查不会刷新运行测试结果；本次中文翻译也不代表重新执行了上述运行测试。

<a id="rerun-20261206"></a>

## 本轮完整重跑：2026-12-06 18:52–18:56

在同一源码快照、同一 macOS ARM64 / Node `26.13.0` 环境中，复用已准备的依赖，通过离线缓存中的 `pnpm@8.10.5` 重新执行；没有重新安装依赖或改写锁文件。构建设置 `NX_DAEMON=false`、`NX_SKIP_NX_CACHE=true`，9 个相关项目重新构建成功。

| 检查 | 本轮实际结果 | 范围 |
| --- | --- | --- |
| Core | 10 个文件；127 通过、1 跳过 | 与上轮相同的选定行为用例 |
| Hono | 5 个文件；78 通过 | 应用 / 路由行为；未启动对外监听服务 |
| LibSQL | 3 个文件；72 通过 | 现有适配器单元 / 查询结构测试 |
| LibSQL E2E 与补充实验 | 3 个文件；4 通过 | 五轮会话、关闭重开与相同 ID 更新、写入失败、新增嵌套工具输出回放 |
| 最终合计 | 21 个 spec 文件；281 通过、0 失败、1 跳过 | 含 3 个临时补充测试；上游既有跳过项仍未计为通过 |

新增临时用例实际执行工具，生成只出现在工具输出中的 `receipt` 对象，包含中文字符串和数值。关闭存储、重开连接并重建 Agent 后，断言下一轮模型收到对应 `tool-result`，其完整业务对象与原结果相等；最终回复只使用 `saved` / `replayed`，避免把回复文本误当工具字段回放的证据。使用真实本地 LibSQL，模型使用 mock。

首次尝试将已保存输出直接与裸对象比较而失败。独立观测确认该路径保留 AI SDK 的 `{type: "json", value: ...}` 封装后，修正临时用例，分别验证存储封装和模型输入中解封后的完整对象；没有修改或绕过被测框架。修正后重跑全部 3 个选定 E2E 文件，4 项通过。临时用例没有加入项目永久测试集。

从仓库根构建后，可按上文命令运行原有用例。三个临时补充测试分别验证关闭重开 / upsert、受控写入失败、工具结果进入下一轮模型输入，随本轮报告及[项目内复现附件](verification-fixtures/README.md)保存；复现时将附件放入隔离检出目录的 `packages/e2e/src/`，使用 `pnpm exec vitest run` 显式选择，不要将临时文件与上游自带测试混淆。

本轮重新核对六维诊断、文档、图源与源码依据。所有结论仍受上文环境和覆盖边界限制；“关闭数据库并重建 Agent”没有模拟进程崩溃或生产恢复。中文默认输出的独立生成验证记录在任务产物中，工程事实仍以仓库内专题、源码及本记录为准。
