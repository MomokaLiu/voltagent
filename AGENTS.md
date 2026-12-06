# VoltAgent

VoltAgent 是用于构建和编排 AI Agent 的开源 TypeScript 框架。

<a id="what-is-voltagent"></a>

## VoltAgent 是什么

VoltAgent 帮助开发者构建具备记忆、工具、可观测性和子 Agent 能力的 AI Agent，直接集成 AI SDK，并内置完整的 OpenTelemetry 追踪支持。

<a id="overview"></a>

## 文档概览

- 仓库结构与组织方式：[`docs/structure.md`](./docs/structure.md)
- 开发工具与实用程序：[`docs/tooling.md`](./docs/tooling.md)
- 测试规范与命令：[`docs/testing.md`](./docs/testing.md)
- 代码格式与静态检查：[`docs/linting.md`](./docs/linting.md)

<!-- repository-context begin -->
<a id="engineering-entry-point"></a>

## 工程接手入口

接手仓库或进行跨包行为变更时，先阅读 [`docs/README.md`](./docs/README.md)。它按任务指向实现路径、架构与数据流图、开发注意事项、建设建议和带日期的验证记录。阅读相关专题后，先对照当前检出版本核实其源码依据，再修改行为。下文已有项目规则继续适用。

本轮版本、验证边界与下一步见 [`HANDOFF.md`](./HANDOFF.md)。
<!-- repository-context end -->

<a id="validating-changes"></a>

## 验证改动

可以使用下列命令验证改动：

```bash
pnpm test:all        # 运行全部测试
pnpm build:all       # 构建全部包
pnpm lint            # 运行静态检查
pnpm lint:fix        # 自动修复静态检查问题
```

<a id="important-notes-for-ai-agents"></a>

## AI Agent 必须遵守的约定

1. 实现新功能前，**始终检查已有模式**。
2. 管理 Agent 和工具时，**使用既有的注册表模式**。
3. **保持类型安全**，本仓库以 TypeScript 为主。
4. **遵循 monorepo 结构**，改动可能影响多个包。
5. **测试自己的改动**，提交前确保所有测试通过。

<a id="gotchas"></a>

## 特别注意

- **不得使用 `JSON.stringify`**；应使用从 `@voltagent/internal` 导入的 `safeStringify` 函数。
