<a id="editable-engineering-diagrams"></a>

# 可编辑工程图

## 接手导航

[四张系统地图](../ARCHITECTURE-MAP.md)把模块依赖、核心调用链、数据流和状态机放进[四页 draw.io](onboarding/system-map.drawio)。每页另有 SVG 预览。下表收录原有专题图。

| 主题 | 可编辑图源 | 文档预览 | 说明与依据 |
| --- | --- | --- | --- |
| 模块职责与依赖 | [architecture.drawio](architecture.drawio) | [architecture.svg](architecture.svg) | [架构说明](../ARCHITECTURE.md) |
| 请求、工具与记忆生命周期 | [dataflow.drawio](dataflow.drawio) | [dataflow.svg](dataflow.svg) | [数据流](../DATAFLOW.md) |
| 候选建设顺序与验收 | [roadmap.drawio](roadmap.drawio) | [roadmap.svg](roadmap.svg) | [建设计划](../ROADMAP.md) |

`.drawio` 文件是编辑源，包含稳定的节点 ID，以及重要节点和连线的源码路径元数据。SVG 是便于阅读的预览。文档环境没有原生 draw.io 导出器，因此初版及本次中文预览均使用基础渲染器，依据同一份 XML 的节点边界、标签、固定连线端口和折线点生成。

在 draw.io / diagrams.net 中打开图源。小范围编辑时保留节点身份；关系变化时更新源码依据，再重新生成 SVG 预览，检查裁切、断箭头和连线穿框问题。通过 Agent 维护时，使用可用的 `drawio-skill` 结构校验器。原生导出应使用已解析的本地可执行文件路径，避免假定某个固定命令名。

初版两张图的结构检查均为零错误、零警告、评分 0。这反映布局检查结果；语义依据由源码引用和正文提供。修改关系后，应对照当前检出版本重新核验，不能把图本身当作实际运行观测。

2026-12-06 本轮重新核验架构与数据流，补充建设路线图；三张图均为零错误、零警告、评分 0，2400px 中文预览已逐张检查。路线图的箭头表示建议顺序，其验收条件与当前已执行测试分别记录。
