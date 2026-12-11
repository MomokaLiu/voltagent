# 最小启动路径

选用 `examples/with-tools`。它同时装配 Hono、一个 Agent、本地工具和 LibSQL，会把常见的跨包关系集中在一个入口。最小可见结果是服务返回已注册的 Agent。这里的命令与结果口径来自源码，会话生成和存储行为另见[系统地图](ARCHITECTURE-MAP.md)。

## 启动后读取 Agent 列表

在仓库根目录准备 Node.js 20 或更高版本，以及根清单指定的 `pnpm@8.10.5`。初次检出需要安装锁定依赖并构建运行时所用的 workspace 包。锁文件将示例的依赖链接到本地包，公共导出指向 `dist`。已有匹配版本的构建产物时，从准备 `.env` 一步开始。

```sh
pnpm install --frozen-lockfile
pnpm exec lerna run build --scope @voltagent/libsql --scope @voltagent/server-hono --include-dependencies --concurrency 2
touch examples/with-tools/.env
pnpm --dir examples/with-tools dev
```

开发脚本从示例目录读取 `.env`，所以需要文件存在。列表请求读取本地注册表，可以使用空文件。示例指定端口 3141，若端口在启动时变化，以服务日志给出的实际地址为准。示例服务默认监听 `0.0.0.0`，只在本机接手时用下面的回环地址访问。

```sh
curl -fsS http://127.0.0.1:3141/agents
```

预期得到 HTTP 200，返回 `success: true`，`data` 中出现 `id` 和 `name` 均为 `Assistant with Tools` 的条目。其 `tools` 反映注册结果。这个请求走 Hono 与注册表读取路径。用完按 Ctrl+C 停止开发进程。

| 要核对的位置 | 源码 |
| --- | --- |
| 工作区依赖、脚本和运行时版本 | [根清单](../package.json)、[锁文件中的示例](../pnpm-lock.yaml#L2912)、[示例脚本](../examples/with-tools/package.json) |
| 装配 Agent、工具、LibSQL 和 Hono | [示例装配](../examples/with-tools/src/index.ts#L16) |
| 用 Agent ID 注册和读取 | [默认 ID](../packages/core/src/agent/agent.ts#L1071)、[注册表](../packages/core/src/registries/agent-registry.ts#L63)、[列表处理器](../packages/server-core/src/handlers/agent.handlers.ts#L16) |
| 路由及监听端口 | [GET /agents](../packages/server-hono/src/routes/index.ts#L77)、[Hono 监听](../packages/server-hono/src/hono-server-provider.ts#L36) |

要继续定位生成或工具行为，从 [POST /agents/:id/text](../packages/server-hono/src/routes/index.ts#L98)读起。该示例执行生成时使用已配置的模型提供者。模型是否选工具由模型和调用选项决定。仓库接手可先止于上面的 Agent 列表，最小启动说明的证据状态为「源码已确认」。
