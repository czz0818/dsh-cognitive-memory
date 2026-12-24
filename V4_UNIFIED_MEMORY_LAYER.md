# V4 统一记忆只读接入层 · 设计稿（P1）

- 日期：2026-12-22
- 实现状态（Batch 66，2026-12-24 22:36）：用户授权服务端只读桥接后，新增 `createSupermemoryHttpAdapter`：通过 DSH 凭据服务 `ctx.get('credentials').resolve('SUPERMEMORY_API_KEY')`（env fallback）获取 key（不打印/不返回/不落盘），仅调用 `POST {baseUrl}/ns/{containerTag}/search`（默认 https://api.supermemory.ai、dsh_personal），映射统一 fact 条目；401/网络等错误只暴露状态码。`lib/index.js unifiedServiceFor` 已用真实 Supermemory HTTP 桥接替换旧 stub；测试 116/116 通过。需重启 DSH 并在 Supermemory 设置页确认 Key 已连接后使用 /v3/unified/sources 与 /v3/unified/search；尚未验证真实账号搜索结果。
- 实现状态（Batch 64，2026-12-24 21:40）：mnemon 本地只读适配已落地：`createMnemonAdapter({ dataDir, workspace })` 读 `~/.mnemon/runtime/memories.json`、`workspaces/<sha256(path.resolve(workspace))>/runtime/memories.json`、`documents/index.json` + active 文档；Supermemory 仅提供运行时 search 回调桥接（`createSupermemoryAdapter({search})`），未提供时显式 available:false / RUNTIME_BRIDGE_UNAVAILABLE；本地 state.json 仅会话元数据，插件路由 `/api/dsh-supermemory.*` 需 owner 认证，不读取 key/不绕过 401。插件新增只读 `GET /v3/unified/sources` 与 `POST /v3/unified/search`（POST 需 X-Cognitive-Memory:1），owner 鉴权沿用现有 BASE 路由。测试 114/114 通过；实时只读验证 mnemon PowerShell=2/fact+note、DSH=5；unified partialSources=['supermemory']。生产全库回滚 runbook 见 V4_PRODUCTION_ROLLBACK_RUNBOOK.md，尚未执行。
- 实现状态（Batch 32）：已实现 `lib/unified-memory.js` 的本插件 SQLite 只读适配器与统一查询服务；支持 claims/facts/commitments/notebook 统一条目、来源/时间/权限过滤、去重、key 冲突标记、单源失败与超时隔离；`node test/test.mjs` 87/87 通过；实时库只读冒烟通过（未写入）。
- 实现状态（Batch 44）：新增 `createRuntimeMemoryAdapter({ name, search, get?, sources? })` 只读运行时桥接适配器，为 Supermemory/mnemon 未来通过运行时函数接入做准备（不读取凭据、不绕过鉴权）；测试 95/95 通过。实时库只读检查：capture_events 表 0、rules_v1=0、capturePolicy=0、feedback=0、pruneAudit=23；说明行为采集与反馈仍默认关闭/无数据，自动剪枝持续运行。
- 实现状态（Batch 38）：探测确认 Supermemory 本地 `dsh-supermemory/state.json` 仅含会话同步元数据（version/sessions/pending/workspaces），不是记忆正文；mnemon 未发现可直接读取的本地记忆文件；不抓取凭据/不绕过插件鉴权，后续通过运行时只读接口接入。新增 `lib/behavior-capture.js` 与 `V4_BEHAVIOR_CAPTURE.md`（默认关闭、事件白名单、脱敏、meta 白名单、保留期过滤）；测试 92/92 通过。
- 实现状态（Batch 36）：规则模块已接入插件：`lib/index.js` 的 systemPrompt `cognitive-memory:rules` 段现在拼接 `rulesPromptBlock(store)`；新增 `/v3/rules`（GET/POST）、`/v3/rules/deactivate`、`/v3/rules/check` 接口；全套 91/91 通过。
- 实现状态（Batch 35）：新增 `lib/rules.js` 耐用规则记忆与行动门禁：`recordRule/listRules/matchingRules/checkActionGate/rulesPromptBlock/deactivateRule`；`github.push` 硬门禁要求 `localCommit===true` 且 `userConfirmed===true`；修复孤立 fact 召回：soma 无 claim/evidence_link 时以 `fact:` 候选进入检索并经 PPR 采信（校验失效/权限/信任/支持度）；新增规则与孤立事实测试，全套 91/91 通过。
- 实现状态（Batch 33）：新增 `createMemoirAdapter` 只读 JSON 适配器（读取 `dsh-memoir.json` 的 projects/entries，映射为统一 note 条目，支持检索/按 id 读取，无写方法）；新增 `test/cross-session-cases.json` 20 条跨会话召回基线（偏好/事实/承诺/纠偏/私密隔离）与自动测试；全套 `node test/test.mjs` **89/89 通过**（正例 18/18，隐私隔离 2/2）。注意：直接 `addFact` 且无 claim/evidence_link 的孤立事实不会被 `retrieve` 采用；当前基线使用 claim-backed 结构化记忆，孤立事实的召回链路是后续优化点。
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
