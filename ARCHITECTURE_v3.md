# 自我意识觉醒系统 3.0 · 架构设计（ARCHITECTURE_v3）

## 1. 基线与范围
- 基线：dsh-cognitive-memory v2.x（本地提交 8138f78，58/58 测试通过；本地 main 与远端 main 内容相同但提交历史不同）。
- 目标：完整实现 v3.0（B-CMAS × 虚穹枢）全部 13 个模块、14 条不变量、数据契约、在线/离线闭环、评估体系、模型分级与只读呈现层。
- 原则：现有插件增量升级；保留旧 API/数据/页签；迁移幂等并自动备份；新功能使用开关，可渐进启用与回滚。

## 2. 分层与模块边界
- 证据治理层（已有，继续使用）：facts/episodes/hyperedges/claims(→beliefs)/traits/hypotheses/evidence_links/correction_log/forget_log/audit/decisions。
- 体验联想层（新增）：somas（胞体）、tunnels（隧道）、soma_versions（版本化摘要）；与 facts 通过 fact_id/source_event_seq/evidence_links 双向关联。
- 内感受与主体状态层（新增）：neuromod_state（四递质/身体时钟/快慢变量）、states（user/relationship/character）、anchors + anchor.md 镜像。
- 触发与候选层（新增）：candidates（统一候选）、dmn_logs/audit、tensions（自动张力增量）。
- 行动层（新增）：tickets、执行结果写回 facts（source_type='execution'）；默认 shadow 模式，白名单为空。
- 编排/核心：lib/index.js 负责 hooks/API/调度；lib/core.js 负责检索/门控/采信/三角色；lib/store.js 负责 SQLite schema/迁移/查询。
- 呈现层：lib/client.js 只读投影 + 受控用户操作（遗忘/纠错/翻案）；通过 loopback REST + SSE 增量推送，不直接改计算层数据。
- 新增模块规划：
  - lib/neuromod.js：tick 积分、状态摘要、偏置/阈值/抑制折算、pause/reset。
  - lib/experience.js：胞体/隧道写入、FSRS 衰减、PPR 扩散、侧抑制、共激活、版本化睡眠改写。
  - lib/actions.js：候选效用竞争、阈值/噪声、ticket 签发、白名单/预算校验、执行器（shadow/真实开关）、ExecutionResult 写回。
  - lib/dmn.js：自发思绪与机会生成器（输出 candidates，不直接执行）。
  - lib/sleep.js：NREM/REM 重放、总结重讲、合并版本化、冲突调和、剪枝恢复（由 index runSleepTime 调度）。
  - lib/projection.js：只读 DTO、脑图/回忆芯片/右侧状态/本子/图片数据、SSE 推送。
  - lib/eval.js 扩展：8 维度指标 + 校准回写。
  - client.js：Memory Nebula 升级为实时投影视图（只读 + 用户主动操作）。

## 3. 数据契约与 Schema 变更（迁移幂等）
### 3.1 扩展现有表
- facts 增列：valid_from INTEGER, valid_to INTEGER, decay_policy TEXT DEFAULT 'floor_decay', floor_protected INTEGER DEFAULT 0, source_tier TEXT（user>ai_inference>tool>collective）；保留 observed_at/invalid_at/evidence_links/status。
- claims 增列：belief_state TEXT DEFAULT 'MAINTAIN'（MAINTAIN/PROFILE/CORRECT）、floor_protected INTEGER DEFAULT 0；保留 merge/contested/supersede/profile。
- traits：保持慢变特质 + evidence_json + 状态；纠偏/分身输出使用原始 fact 证据。
- settings：新增 v3 功能开关与模型/预算配置。
### 3.2 新表
- neuromod_state(id=1, da, ne, ach, sht, fatigue, sleep_debt, cognitive_load, valence, arousal, boredom, desire, conflict, idle_time, self_confidence, last_tick_at, last_user_at, last_proactive_at, last_proactive_response_at, updated_at)。
- somas(id, fact_id, summary, embedding_json, modality, created_at, last_accessed_at, current_strength, stability, difficulty, emotion_valence, emotion_arousal, confidence, status active|dormant|forgotten, region_tags, source_event_seq, floor_protected, version, updated_at)。
- tunnels(id, from_id, to_id, weight, tunnel_type semantic|temporal|causal|affective|self, last_co_activation, inhibitory, updated_at, UNIQUE(from_id,to_id,tunnel_type))。
- soma_versions(id, soma_id, version, summary, created_at, cause)。
- candidates(id TEXT PK, action_type, target, params_json, motivation, expected_reward, cost, risk, social_cost, urgency, expiry, source_memory_json, utility, conflict, threshold, status proposed|selected|vetoed|expired|ticketed, created_at, decided_at, reason)。
- tickets(id TEXT PK, candidate_id, action_type, target, params_json, issued_by, expected_cost, expiry, status issued|approved|executing|done|failed|expired|denied, created_at, executed_at, fact_id, result_json)。
- sleep_summaries(id, period_start, period_end, trigger, summary, version, created_at, meta_json)。
- calibration_log(id, ts, kind, self_score, outcome, bias, meta_json)。
- multimodal_assets(id, soma_id, path, modality, caption, emotion_valence, emotion_arousal, region_tags, created_at, meta_json)（P2）。
- dmn_logs(id, ts, trigger, seed_soma, association_path_json, outcome, created_at)（P1）。
### 3.3 文件与兼容
- anchor.md：dataDir/anchor.md 作为独立镜像，anchors 表保留版本/确认审计；每次用户确认锚点更新时同步写文件。
- 迁移：store.init() 中新增 migrateV3()，逐表 CREATE IF NOT EXISTS、逐列 ALTER 捕获已存在；记录 settings.schema_v3。迁移前自动备份数据库到 dataDir/backups/pre-v3-*.db（本次已另存工作区备份）。
- 回滚：关闭 v3 功能开关可回退到旧行为；schema 仅新增不删列/表；如需完全回滚可恢复备份。

## 4. API 契约（旧 API 保持兼容）
- 新增只读投影 API：
  - GET /projection/state：顶栏/右侧状态/递质/时钟/慢变量/自我摘要/注意力焦点。
  - GET /projection/brainmap?lod=&region=&limit=：八脑区聚合节点/边/发育度/PPR 动画帧。
  - GET /projection/recall/:turnId：回忆芯片（激活胞体摘要与传播路径）。
  - GET /projection/notebook / /projection/images（P2）。
  - GET /projection/stream（SSE）：状态/新胞体/睡眠/候选/票据增量；不阻塞 core。
- 新增写/控制 API（保留 owner-only 与可选 API Token 保护）：
  - GET /neuromod/state, POST /neuromod/tick（测试/调试）, POST /v3/pause, POST /v3/reset。
  - GET /candidates, GET /tickets, POST /tickets/execute（默认 shadow；真实执行需 v3TicketsExecute=true + 白名单 + 人工确认）。
  - GET /beliefs, POST /beliefs/transition（仅用户操作/后台派生）。
  - POST /somas/forget|restore|appeal（P2）。
  - GET /sleep/summaries, POST /sleep/summaries/:id/appeal（P2/P3）。
  - GET /eval/v3：8 维度指标汇总。
- 旧 API 不变：/state, /memories, /traits, /governance, /config, /backup, /import, /sync/*, /eval, /eval/seed 等继续可用。

## 5. 不变量与测试矩阵
- 事实只追加/派生索引可重建：facts immutable 测试 + reindex 测试。
- 双时态硬过滤与历史标注：STALE_OR_INVALID / profile 过滤测试。
- 高显著 floor_protected 不归零、TTL 不碰下限/Fact：consolidate 测试 + forgotten 不可达测试。
- 三道否决门不可绕过：write gate / support gate / expressionGate 单测与集成测试。
- 状态只作调度、不宣称真实情绪：API/提示词边界断言测试。
- 无 Ticket 不执行：actions shadow/执行拒绝测试。
- 纠偏证据回原始 Fact、低证据入假设：correctionGate/ hypotheses 测试。
- 只读投影不反向污染计算层：projection 接口只读与方法隔离测试。
- 每阶段验收：旧 58 项全绿 + 新增测试全绿 + 迁移回滚演练 + SELF_TEST_REPORT.md。

## 6. 模型分级与预算
- L0 SQLite/PPR/FSRS/侧抑制/RRF/状态积分：零大模型调用。
- L1 本地小模型（可选 Ollama）：嵌入/联想扩展/意图路由/能力自评/显著性/初筛；不可用自动回退规则。
- L2 中/便宜模型：DMN 候选/睡眠总结/特质慢更新/低风险三角色合并，异步批处理。
- L3 前沿模型：最终回应/高风险批评复核/复杂纠偏/结构化注入后推理。
- 护栏：tick 不调 LLM；Critic 仅低自评/高风险/高冲突/纠偏；反事实抽检异步；top-m/Token/冷却/每日主动预算；缓存；超预算降级规则+轻检索。

## 7. 安全、隐私与默认开关
- Fact 默认永不物理删除（墓碑 invalidate/redact）；旧 purge 需人工确认。
- Ticket 默认 shadow 模式：只记录候选/效用/票据，不执行外部动作；白名单空；高风险必须人工确认。
- 仅传必要投影字段；API key 走宿主环境/凭据；workspace 隔离；全局暂停/人工重置；异常检测。
- 功能开关：v3ExperienceEnabled/v3NeuromodEnabled/v3DmnEnabled/v3TicketsExecute/v3ProjectionEnabled；默认灰度开启（非执行类可开，执行类默认关）。
- 隐私：不上传原始记忆数据库/备份/密钥；导出与同步仅源码/显式内容。

## 8. Phase 0 默认决策（待用户可覆写）
1. Fact 永不物理删除，只墓碑；2. Ticket shadow 模式；3. 本地小模型可选；4. 多模态/自主时间放 P2/P3；5. 现有插件增量升级。
