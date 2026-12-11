# VoltAgent 中文工程文档与诊断交接

更新于 2026 年 12 月 11 日。本轮基于同一源码快照，补齐最小启动说明和四张系统地图。`examples/with-tools` 装配到 `GET /agents` 的路径已经按源码核对。12 月 6 日的构建与运行结果仍按历史记录引用。

## 接手先从哪里开始

从 [AGENTS.md](AGENTS.md) 进入 [最小启动说明](docs/QUICK-START.md)。先找 `examples/with-tools` 的装配代码，确认服务和 Agent 注册如何通过 `GET /agents` 交到调用方，再从[四张地图](docs/ARCHITECTURE-MAP.md)选择要看的边界。

- 如果要改 HTTP 行为，先看 Hono 路由和 `server-core` 的处理器。
- 如果要改工具结果保存，先看步骤回调、缓冲合并和记忆管理器。沿同一条消息走到 LibSQL，再看下一轮读取。
- 如果要改挂起和恢复，先看 `workflow/core.ts` 的恢复位置和状态后端，再决定要读哪一份检查点。

## 目标与版本

本轮目标是让下一位 Agent 从仓库本身找到模块、数据流、改动消费方和验证入口。交付为中文工程说明、可编辑 draw.io 图、建设建议及可复现证据，没有修改运行实现、依赖清单或锁文件。

- 源码基准：`72a46c76b4507e1f98b41d5050a92bd30587eb70`，core `2.11.0`。
- 文档分支：`codex/voltagent-zh-handoff-20261206`。此前的中文交接提交为 `bd4493d7`，本轮补充基于这个检出。
- 上游：`VoltAgent/voltagent`；本次文档目标：`MomokaLiu/voltagent` 的上述分支，未要求向上游发起 PR 或合入。
- 本轮工程材料从 [接手图索引](docs/ARCHITECTURE-MAP.md)进入，包含四页可编辑图源和逐页 SVG。配套报告把痛点、已有能力与风险放在架构之前，便于先判断业务问题，再沿图定位实现。
- `CLAUDE.md` 继续链接到 `AGENTS.md`，原有工程规则保留。源码 HEAD 后续变化时，先比较相关指纹再复用结论。

新建 fork 的 `main` 跟随创建时的上游版本，可能晚于本文分析基准；本次文档分支固定在已验证的 `72a46c76`。核验范围以本分支及源码指纹为准，向较新版本移植时需要重新检查相关结论。

## 从哪里接手

先读 [AGENTS.md](AGENTS.md)，再从[工程索引](docs/README.md)按任务选择专题：

| 材料 | 用途 |
| --- | --- |
| [六维诊断](docs/AUDIT.md) | 仓库现状、质量门禁、运行边界及判断依据 |
| [架构](docs/ARCHITECTURE.md)与[数据流](docs/DATAFLOW.md) | 模块职责、调用关系、消息保存和下一轮模型输入 |
| [开发指南](docs/DEVELOPMENT.md) | 固定工具版本、跨包依赖、字段与存储变更注意事项 |
| [建设计划](docs/ROADMAP.md) | R1–R5 的证据、候选落点、验收和状态 |
| [验证记录](docs/VERIFICATION.md#rerun-20261206)与[源码指纹](docs/REPOSITORY_CONTEXT.json) | 历史 / 本轮结果、覆盖边界和失效条件 |
| [四张接手图](docs/ARCHITECTURE-MAP.md) · [旧专题图索引](docs/diagrams/README.md) | 新图用于定位系统，旧图包含原始专题和建设顺序 |
| [复现附件](docs/verification-fixtures/README.md) | 三个补充实验的两个临时 spec；未加入永久测试或 CI |

## 已验证事实与关键边界

- 2026-12-06 在隔离检出中，macOS ARM64 / Node `26.13.0` / pnpm `8.10.5`，关闭 Nx 构建缓存后，9 个相关项目构建成功。选定 21 个 spec 文件最终 281 通过、0 失败、1 个上游既有跳过项。
- 工具输出中的完整嵌套中文对象，经实际工具执行、保存、数据库关闭重开和 Agent 重建后，进入下一轮模拟模型输入。所选路径保留 SDK `json` 封装，应分别验证格式和完整业务值。
- 受控 assistant 写入失败时，Agent 仍可返回文本，而独立 SQL 查询得到零条 assistant 记录。`flush` 正常结束和回复成功均不能证明持久化成功。
- Git 跟踪包目录、实际 workspace、CI 显式矩阵及条件化 E2E 是不同集合；构建成功不能替代行为测试。
- 未运行全仓 204 份包级 spec、完整类型 / Node 版本矩阵、真实模型、远程数据库、生产负载或进程崩溃恢复。重开连接 / 重建 Agent 不等于崩溃恢复演练。
- 图源经结构检查，预览按可编辑 XML 的节点、标签、端口与折线点生成，未使用原生 draw.io 导出器。路线图表示建议顺序，不能当作已实现调用链。

## 决策与失败尝试

中文是本轮工程说明和图中文字的交付语言，文件名、代码符号、路径和命令保留。现有材料按专题复用，根入口保持短小。

新增字段探针首次把存储输出当作裸对象而失败；读取实际样本确认 `json` 封装后修正临时用例，保留完整载荷断言并重跑，没有修改被测框架或放宽成字符串检索。

## 下一步

1. 接手先执行 `git status --short --branch`，核对相关源码与 `docs/REPOSITORY_CONTEXT.json`。变动文件先重新定位符号、调用方和验证，再更新对应结论。
2. 若建设保存可靠性，从 `MemoryManager.saveMessage`、`MemoryPersistQueue.persist` 和 `ConversationBuffer.drainPendingMessages` 入手，先定义调用方如何区分成功 / 失败，再验证可观测性、补偿和幂等。此项尚未实现。
3. 若建设发布门禁，对照实际 workspace 与 PR workflow，为需要发布的包明确检查策略；验证共享契约和锁文件变化时的影响面。
4. 部署鉴权、用户隔离和工作流跨进程恢复需要目标部署及需求；当前没有据此认定线上漏洞或恢复能力。不要仅凭本地通过结果外推。

本轮没有留下需要继续查询的服务或构建进程；后续工作按实际任务选择范围，使用复现附件前先读其前置条件。

## 关联技能的后续维护

本轮方法已回填到独立的 [Myskills 仓库](https://github.com/MomokaLiu/Myskills)。`large-repo-mastery` 负责定位影响面和确认最小闭环，`repo-insight-to-feishu` 负责沉淀和汇报。12 月 11 日的接手流程更新见 [#273](https://github.com/MomokaLiu/Myskills/pull/273) 至 [#276](https://github.com/MomokaLiu/Myskills/pull/276)。后续技能发布沿用 SkillTopia 的单技能 PR 流程。
