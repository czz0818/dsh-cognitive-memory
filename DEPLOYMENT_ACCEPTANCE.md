# DSH 真实部署验收报告（进行中）

- 验证时间：2026-12-22 18:42（Asia/Shanghai）
- 结论：迁移与加载 **通过**；自动化测试 **通过**；API/SSE 认证验证、浏览器实点、回滚演练、容量优化 **待完成**；最终交付未完成。
- 环境：本机 DSH（http://127.0.0.1:3080）；实时库 ~/.dsh/storages/cognitive-memory/memory.db

## 1. 加载与迁移（通过）
- 实时库体积：18,100,224 bytes（约 17.3 MiB）。
- settings.schema_v3 = {"migratedAt":1797908905105}；migratedAt 对应 2026-12-22T03:08:25.105Z（北京时间 11:08:25）。
- 必须的 v3 表全部存在（缺失 0）：neuromod_state、somas、tunnels、soma_versions、candidates、tickets、sleep_summaries、calibration_log、multimodal_assets、dmn_logs、state_snapshots、notebook、self_time_log、consequences；另有 collective_proposals 等。
- 旧表当前计数：episodes 3382、facts 3382、claims 5、traits 14、commitments 7、evidence_links 3058。
- 迁移前备份复核（只读 PRAGMA integrity_check=ok）：episodes 2002、facts 2002、claims 3、traits 13、commitments 4。当前各项均不低于备份基线；增长来自迁移后的持续使用，未见旧数据丢失。
- v3 实时数据：neuromod_state 1；somas 1636（active 999 / dormant 438 / forgotten 199；floor_protected 33）；tunnels 90469；candidates 25（proposed 25）；tickets 0；sleep_summaries 100；notebook 25（最新为“睡眠整合 2026/12/22 18:36:50”，kind=sleep）；state_snapshots 2；self_time_log 0；consequences 0。
- 隧道类型分布：temporal 55396、semantic 24566、causal 6362、affective 3351、self 794。
- 最近审计动作：fact_add 3382、setting 249、topic_rebuild 104、trait_update 101、llm_trait_extract 77、notebook_write 25、candidate_create 25、NO_ACTIVE_DRIVE 20、trait_create 14。
- 判断：v3 已实际加载并运行，已自动产生胞体、隧道、睡眠摘要、本子与会话捕获数据。

## 2. 自动化测试（通过）
- 命令：node test/test.mjs
- 结果：83/83 通过（含新增 80 胞体压力冒烟用例；本轮耗时 30.4s）。
- 说明：上轮暂停前新增压测用例未验证，本轮已验证通过并提交。

## 3. API 与 SSE（待认证验证）
- 未认证 HTTP 检查：
  - GET / -> 401
  - GET /api/cognitive-memory/projection/state -> 401
  - GET /api/cognitive-memory/projection/brainmap?lod=1&limit=5 -> 401
  - GET /api/cognitive-memory/v3/eval/eight -> 401
- 401 说明 DSH 在线且 API 受 owner 认证保护；没有出现 404/500。需在已登录浏览器会话或用宿主有效认证后验证 200 响应与 SSE /projection/stream。

## 4. 浏览器实点验收（待用户）
- [ ] 侧边栏进入插件可见新版 Memory Nebula / 实时投影 PROJECTION
- [ ] 顶栏醒/困/睡与胞体/隧道状态
- [ ] 脑图 BRAINMAP、回忆预览与 PPR 路径芯片
- [ ] 本子/多模态资产芯片
- [ ] V3 洞察面板与“刷新 8 维评估”
- [ ] 原记忆/画像/治理/设置页签可用，窄屏正常

## 5. 安全与默认开关（已核对）
- embedEnabled=false；heartbeatEnabled=true；llmEnabled=true。
- v3SelfTimeEnabled 未设置（默认关闭）；v3TicketsExecute 未设置（默认 shadow 关闭）；v3TicketWhitelist 未设置（默认空）。
- tickets 0，candidates 全部 proposed；未发现自动执行外部动作。

## 6. 容量与性能风险（待优化）
- 数据库 17.3 MiB，当前体积可控。
- 最大风险：tunnels 90,469 条 / 1,636 somas（平均约 55 条/胞体），其中 temporal 55,396；长期继续增长会影响 PPR/投影/睡眠耗时与存储。
- 建议：增加隧道剪枝/上限与容量统计；在真实库副本上跑性能基准；sleep_summaries 100 条也需归档策略。
- 80 胞体压测已在临时库通过（LOD1/2/3 与超图 < 3s 预算）。
- 2026-12-22 19:16 已做实时库只读 p95 基准（V3_PERF_REPORT.md）：当前旧代码未剪枝、tunnels 约 100,347/somas 1,881 时 retrieve p95 1539.9ms、brainmap lod2 p95 879.6ms、hypergraph p95 842.6ms、projection p95 46ms，部分指标超建议预算；待重启加载 Batch 17 剪枝后复测。

## 7. 备份与回滚（待演练）
- 迁移前备份：workspace/v3-backups/cognitive-memory-pre-v3-2026-12-21T15-16-32-762Z.db（此前 integrity_check ok）。
- 备份完整性已只读复核：PRAGMA integrity_check=ok（episodes 2002/facts 2002/claims 3/traits 13/commitments 4）。
- 尚未在运行中的 DSH 上执行整库回滚演练；需待用户允许停服或使用副本验证。

## 8. 最终交付前阻塞项
- [ ] 已登录浏览器验收 API/SSE/UI（需用户实际打开侧边栏确认）。
- [ ] 回滚演练与最新备份校验。
- [ ] 基于真实库副本的性能/容量测试与隧道剪枝策略（至少给出建议阈值）。
- [ ] P3 收尾：学习型模型意图/冲突路径接入、最终 8 维评估报告、可能的小模型/评估 UI 细节。
- [ ] 用户最终确认。以上完成前不标记项目完成、不宣称最终交付。

## 10. Batch 18 补充（待重启加载）
- intent/conflict 小模型已接入并测试通过；V3 洞察面板新增容量显示（/v3/capacity）；8 维评估已改为缺失=null，seed 仅 2/8 实测、overall 1.0（不代表全 8 维），需认证后实时复测。
- 2026-12-22 19:44 实时库只读 8 维快照（writeAttempts=0）：overall 0.837（仅 2/8 实测：stability 0.7477、efficiency 0.92535；state_drift_7d=0.2523 略高）；accuracy/anti_false/calibration/proactive/correction/autonomy 因缺实时数据为 null，仍需认证后通过 /v3/eval/eight 复测。
- 备份完整性校验通过；整库回滚演练仍待执行；实时 DSH 尚未加载 Batch 17/18 新代码。

## 8.1 重启后验收更新（2026-12-22 19:56）
- 实时 DSH 已加载新代码：schema_v3 migratedAt=2026-12-22T11:52:38.639Z；5 个索引已存在。
- 只读 p95 基准（tunnels 120,649、somas 2,322）：retrieve p95 184.8ms、projection p95 5.4ms、brainmap lod1 p95 5.2ms / lod2 p95 13.0ms、hypergraph p95 12.2ms、somaStats p95 4.7ms，writeAttempts=0；性能达标。
- 剪枝未执行：沙箱无法写实时库（attempt to write a readonly database），tunnels 仍 120,649、pruneAudit=0；需 DSH 睡眠周期自动剪枝或已认证 API 手动触发（POST /v3/tunnels/prune）。
- pruneTunnels 已修复 NULL inhibitory 过滤并增加 errors 上报；测试 85/85。
- 仍未完成：已登录浏览器 UI/API/SSE 实点、实时 8 维、整库回滚演练与用户最终确认。

## 8.2 自动剪枝后验收（2026-12-22 21:12）
- 睡眠周期已自动执行 prune 两次（pruneAudit=2）；最近一次 after=13202，removedForgotten=553，trimmedPerSoma=1358；前一次 removedForgotten=85538，trimmedPerSoma=24337。
- 实时库 tunnels 120,649 → 14,461（somas 2,436：active 776 / dormant 114 / forgotten 1,546；floor_protected 36）；容量目标 ≤40,000 已达成，单胞体均值约 5.9。
- 剪枝后只读 p95：retrieve 203.9ms、projection 2.9ms、brainmap lod1 8.0ms / lod2 17.4ms、hypergraph 6.5ms、somaStats 0.3ms；writeAttempts=0，性能达标。
- 实时只读 8 维：overall 0.838，仅 2/8 实测（stability 0.7624、efficiency 0.9131；state_drift_7d=0.2376）；其余维度缺反馈/票单/主动审计等实时数据。
- 仍未完成：已登录浏览器/API 200/SSE/新 UI 实点、实时 8 维完整数据、整库回滚演练、GitHub 上传（gh token 过期待重新登录）、用户最终确认。

## 9. 后续容量修复（待重启加载）
- 已新增 lib/capacity.js（GET /v3/capacity）与 pruneTunnels（POST /v3/tunnels/prune），睡眠整合自动剪枝；本地测试 84/84 通过。
- 当前实时库在 19:38 只读复查时 tunnels 已增长到 114,119（旧代码运行中）；indexes=[]，prune audit=0。
- Batch 24 新增前端「本子与资产」页签（测试 85/85），与 Batch 17-23 一起等待重启加载。
- Batch 21 已补迁移索引与 brainmap 缓存（测试 85/85），Batch 23 优化 pprRecall 按 weight DESC 取前 12000 条边；实时库 19:31 复查 tunnels 105,769、indexes=[]、pruneAudit=0，仍需重启加载后与剪枝一起复测 p95。
- Batch 19 已完成 REM 联想/冲突调和并补齐 SELF_TEST_REPORT.md、V3_ROLLBACK_DRILL.md（测试 85/85）；仍需重启 DSH 加载 Batch 17-19 后验证 /v3/capacity 与剪枝效果，并执行整库回滚演练。
