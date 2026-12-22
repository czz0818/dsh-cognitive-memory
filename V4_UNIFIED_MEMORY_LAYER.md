# V4 统一记忆只读接入层 · 设计稿（P1）

- 日期：2026-12-22
- 实现状态（Batch 32）：已实现 `lib/unified-memory.js` 的本插件 SQLite 只读适配器与统一查询服务；支持 claims/facts/commitments/notebook 统一条目、来源/时间/权限过滤、去重、key 冲突标记、单源失败与超时隔离；`node test/test.mjs` 87/87 通过；实时库只读冒烟通过（未写入）。
- 目标：让不同来源的记忆可被统一查询，回答前带来源、时间、权限与冲突信息；暂不强制迁移，不默认写入外部系统。

## 范围
- 接入源（P1 先做只读）：本插件 SQLite、Supermemory、mnemon、memoir；Obsidian 暂缓。
- 不做：全量数据搬迁、删除外部原始记录、外部写回、跨权限泄漏、绕过既有插件鉴权。

## 统一条目模型
- id、source、sourceId、kind（preference/fact/commitment/correction/note/other）、title、content、observedAt、validFrom、validUntil、confidence、status、visibility、provenance、tags。
- 所有结果必须带 source 与 provenance；visibility=private/group 的条目遵守来源权限。
- 冲突不静默覆盖：返回当前候选、冲突标记与用户裁决入口。

## 适配器接口（Read-only）
- listSources()：返回可用源、健康状态、最后读取时间、能力与限制。
- search(query, options)：返回统一条目数组；options 含 limit、kinds、maxAgeDays、visibility、timeoutMs。
- get(id)：按统一 id 读取单条；不支持则返回 null 并注明限制。
- 超时与失败隔离：单源失败不影响其他源；结果带 partialSources/errors。

## 查询流程
1. 调用各适配器并行只读查询，每源超时（建议 800ms）与结果上限（建议 20 条）。
2. 按 provenance + 内容指纹去重；保留来源列表；冲突标记 contested 不自动裁决。
3. 排序：相关性、来源可信度、新鲜度、用户偏好权重；返回 topK 与解释信息。
4. 返回给回答层前执行隐私过滤；记录只读审计事件（不含敏感原文）。

## 建议端点（先本地只读）
- GET /unified/sources → 源状态与能力
- POST /unified/search → 统一查询（只读）
- 需登录态/owner 鉴权；不在未认证 HTTP 暴露任何记忆原文。

## 验收指标（建议目标，需用户确认）
- 跨会话召回测试集 20 条场景；召回准确率 ≥90%；来源标注覆盖 100%
- 跨源重复注入率 <5%；冲突条目 100% 带 contested 标记
- 权限/私密泄漏 0；单次统一查询额外延迟 p95 <300ms
- 单源故障时其余源可用（部分结果标注 partialSources）

## 实施顺序
1. 本插件 SQLite 适配器 + 统一条目类型 + 单测（fixture 与只读实时库）
2. Supermemory / mnemon / memoir 只读适配器：先探测各自实际接口与权限，再接入
3. 跨会话召回测试集与只读 /unified/search 接口
4. 观测与审计、隐私过滤、错误隔离；再评估是否需要统一写入层

## 待确认/风险
- Supermemory/mnemon/memoir 的实际读接口与登录凭据需要探测；不得绕过鉴权。
- 来源内容可能含敏感信息：统一查询只在本地/已授权页面使用，不写云端。
- Obsidian 维持暂缓。
