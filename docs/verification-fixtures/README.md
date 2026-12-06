# 本轮核验的复现附件

这里保存 2026-12-06 仓库诊断使用的临时补充用例，源码基准为 `72a46c76`。它们是文档附件，未加入上游永久测试集或 CI；运行结果及边界见[验证记录](../VERIFICATION.md#rerun-20261206)。

| 文件 | 验证目标 |
| --- | --- |
| [repo-audit.libsql.spec.ts](repo-audit.libsql.spec.ts) | 关闭重开后的消息 / 元数据保留、相同 ID 更新；assistant 写入失败时回复成功但实际记录为零 |
| [repo-audit-replay.libsql.spec.ts](repo-audit-replay.libsql.spec.ts) | 工具输出中的完整嵌套中文对象，在关闭重开存储、重建 Agent 后进入下一轮模型输入 |

在独立检出目录准备项目固定的 `pnpm@8.10.5` 与依赖，从仓库根目录构建相关包，再将两个附件复制到该检出的 `packages/e2e/src/`。显式选择用例：

```sh
pnpm exec lerna run build --scope @voltagent/libsql --scope @voltagent/server-hono --include-dependencies --concurrency 2
cp docs/verification-fixtures/repo-audit.libsql.spec.ts packages/e2e/src/
cp docs/verification-fixtures/repo-audit-replay.libsql.spec.ts packages/e2e/src/
pnpm --dir packages/e2e exec vitest run src/message-persistence.libsql.e2e.spec.ts src/repo-audit.libsql.spec.ts src/repo-audit-replay.libsql.spec.ts
```

本轮该选择为 3 个文件、4 项通过。用例使用真实临时本地 LibSQL、模拟模型与合成数据，数据库在结束后清理；没有覆盖真实模型、远程数据库、生产并发或进程崩溃恢复。复制产生的临时文件需与后续永久代码改动分开管理。
