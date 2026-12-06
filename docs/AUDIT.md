# 仓库六维诊断

本轮基于本地 `main` 的 `72a46c76b4507e1f98b41d5050a92bd30587eb70`，于 2026-12-06 重新生成 Git / 工程画像并核对源码。core 版本为 `2.11.0`，代码日期为北京时间 2026-09-28。远端最新状态和目标生产部署未纳入本次判断。

## 当前判断

VoltAgent 已具备请求、模型与工具循环、会话持久化、工作流、检索及评估等框架能力。优先建设项仍是保存失败的可检测语义及明确的回归门禁；具体部署还需核对鉴权、隔离与持久化配置。代码规模用于导航与影响面判断，不能单独证明性能问题。

| 维度 | 本轮事实与依据 | 判断及下一步 |
| --- | --- | --- |
| Git 演进与协作 | 本地历史 1,756 个提交；归并作者后 Top-2 全量提交占比 72.21%，2026-06-06 起窗口内为 47.22%；本地存在 717 个 tags、57 个远端跟踪分支 | 计数包含机器人，提交占比不等于知识单点；本地 refs 不能证明远端分支仍在或长期未合并 |
| 目录与技术债 | 30 个 `packages/` 清单，实际 workspace 排除 `vercel-ai-exporter`；[agent.ts](../packages/core/src/agent/agent.ts)为 8,911 行，负责多个执行阶段 | 先稳定上下文、工具、记忆和追踪边界，再评估按职责逐步拆分；见[架构](ARCHITECTURE.md) |
| 文档一致性 | 根 [README](../README.md) 的第 155、236 行引用缺失的 `thumbnail.png`；旧[结构指南](structure.md)未列出若干新增包 | 本轮补充中文导航、专题、诊断和可编辑图，原 README 图片断链仍待修复；见[建设计划](ROADMAP.md) |
| 质量门禁 | [PR 工作流](../.github/workflows/pull-request.yml)显式列出 11 个包级测试目标；实际 workspace 中另有 13 个含测试包、62 份 spec 未列入此矩阵；条件化 E2E、构建和静态检查另有路径 | 不能把这些包描述为完全没有检查；需要逐包明确发布检查策略。Git 跟踪的全部 204 份包级 spec 含被排除包的 1 份，口径应分开 |
| 运行可靠性与边界 | [MemoryManager](../packages/core/src/memory/manager/memory-manager.ts)捕获保存异常并记录日志；[Hono](../packages/server-hono/src/app-factory.ts)按配置安装鉴权；[工作流](../packages/core/src/workflow/core.ts)可回退内存 | 本轮真实 DB 故障注入再次复现“回复成功但 assistant 行为零”；不能用回复或 flush 正常结束证明落库。鉴权和跨进程恢复按具体部署验收 |
| 核心机制与能力边界 | [Agent](../packages/core/src/agent/agent.ts)组织上下文和工具循环，[摘要](../packages/core/src/agent/apply-summarization.ts)、[检索](../packages/rag/src/index.ts)、[评估](../packages/evals/src/experiment/run-experiment.ts)各有实现；模型推理由外部提供者承接 | 这是模型调用框架，不能由依赖或文件名推定仓内训练了神经网络。模型效果、检索质量、生产成本仍需另行评测 |

## 实际验证与后续建设

本轮关闭 Nx 构建缓存后，9 个相关项目构建成功。选定的 21 个 spec 文件最终为 281 通过、0 失败、1 跳过，包含真实本地 LibSQL 与模拟模型的 E2E，以及 3 个临时补充测试。新增检查证明：工具输出中的嵌套中文字段在存储关闭重开、Agent 重建后，进入了下一轮模型输入。一次测试用例曾错误假设输出没有 `json` 封装，按实际格式修正后保留完整业务对象断言；被测框架未修改。

这些结果覆盖选定行为，没有运行全仓测试、完整类型 / Node 版本矩阵、远程数据库、真实模型、生产负载或进程崩溃恢复。命令、历史结果与本轮结果见[验证记录](VERIFICATION.md#rerun-20261206)。建设建议及状态见[路线图](ROADMAP.md)，实现变化后同步更新相应专题与源码指纹。
