# V4 对齐 · 当前交接与验收快照

- 时间：2026-12-23 18:57 +08
- 仓库：`dsh-cognitive-memory`（本地分支 v3）
- 本地最新提交：以 `git log --oneline -1` 为准（此前已推送快照含 `c24c960`；之后 `e6db388`、`2e3c0b3` 仅本地）
- 远端 `main` 已确认：`748b8b351545ce1653a7d5128e1f59d99e1fca18`（2026-12-23 18:54 用户明确确认“确认推送到 GitHub”后推送；53 个文件）
- 自动化测试：`node test/test.mjs` → **118/118 通过**

## Git 说明
- 本地 v3 分支保留完整提交历史；远端 main 通过 GitHub Git Data API 同步了最新源码/测试/文档快照（提交 `748b8b35`）。
- 观察到的本地未推送提交链包括：`9a7982a`、`d26eea7`、`b216d09`、`ebf6665`、`0dc76ed`、`d982251`、`ed42b0b`、`901eaf0`、`75e6b36`、`7e3bdc0`、`8ea32d5`、`6eba4d5`、`10fa1c6`、`257f83b`、`fb1ccb9`、`235e43a`、`9e99a32`、`c24c960`。
- 规则：完整版本主动提交/推送本地 git；**GitHub 推送只在对外发布里程碑、用户明确确认后进行**；本文件后续更新若未确认，不得推 GitHub。

## 已完成能力（有测试/只读证据）
1. P1 统一记忆只读接入层：`lib/unified-memory.js` 支持本插件 SQLite、memoir JSON、运行时函数桥接适配器；去重/冲突标记/超时隔离；跨会话 20 条受控基线（正例 18/18、隐私 2/2）。
2. 验收指标：`test/acceptance-metrics.mjs` + `V4_ACCEPTANCE_METRICS_REPORT.md`；实时库只读 8 维实测 2/8（stability 0.8571、efficiency 0.89655；overall 0.877 只代表已测 2 维）。
3. 规则门禁：`lib/rules.js`；`github.push` 需 localCommit + userConfirmed；含本地 git 主动提交/推送规则与 GitHub 里程碑确认规则；首次加载通过 `ensureWorkflowRules` 落库到 rules_v1（已撤销不重加）；已注入 `lib/index.js` systemPrompt 规则段（本会话提示词已出现“行动规则（必须遵守）”）；新增 `/v3/rules` API。
4. 反馈入口：`GET/POST /v3/feedback`，决策账本“有用/无用·需改进”按钮；单测证明写入反馈后 Brier/ECE 变为可计算。
5. 高价值行为采集：`lib/behavior-capture.js` 默认关闭、事件白名单、脱敏、meta 白名单、截断、保留期；策略/事件本地持久化；turn-stopping 采集消息摘要 + `tool.call`（callId 去重、每轮最多 20）+ 文件工具参数派生 `file.edit`（仅路径），pre-step 采集 decision；settings 页有行为采集开关卡片与最近 5 条脱敏采集日志；API `/v3/capture/*`；集成测试验证脱敏入库。
6. 端到端集成测试：验证 systemPrompt 注入规则段、recordRule 自定义规则可见、turn-stopping 采集脱敏事件写入 `capture_events`。

## 2026-12-25 20:10 本地增量（idle 主会话唤醒）
- `lib/index.js`：`agent/pre-step` 记录 `lastMainSessionId`；`heartbeatTick` async + `heartbeatBusy`；无 live agent 时用 `sessionController.resolveAgent(lastMainSessionId)` 恢复主会话再 `followup`；审计 `proactive_resumed_agent` / `proactive_failed.resumeError`。
- 新增 `ensureHeartbeatAgent` 单测，测试 **118/118 通过**；真实重启+空闲等待验证待做；本地提交，未推 GitHub。

## 2026-12-25 20:04 本地增量（心跳 agent 发现修复）
- `lib/index.js` 新增 `pickHeartbeatAgent(agents)`，用 `agents.list()`（兼容 `roots()`）选 root/main agent；未找到时审计 `proactive_failed(NO_MAIN_AGENT)`。
- 测试 **117/117 通过**；实时验证 20:03:14 产生 `proactive_sent`，wait_queue id2（喝水提醒）变 done；20:01:50 曾因 candidates=0 失败。仅本地提交，未推 GitHub。

## 2026-12-24 22:36 本地增量（Supermemory 只读桥接）
- 用户授权服务端只读桥接：新增 `createSupermemoryHttpAdapter`，通过 DSH 凭据服务读取 `SUPERMEMORY_API_KEY`（不回显），只调 Supermemory 官方 `POST /ns/<tag>/search` 只读检索，结果映射为统一条目；`unifiedServiceFor` 已切换为真实桥接。
- 新增测试，全套 **116/116 通过**。需重启 DSH 后生效；本地提交未推 GitHub。

## 2026-12-24 22:06 本地增量（心跳修复）
- 修复主动心跳跟进消息缺少 `id` 的问题：`lib/index.js` 新增 `buildHeartbeatUserMessage(text, id)`，`sendNow` 改用并记录 `proactive_failed` 审计；新增测试，全套 **115/115 通过**。需重启 DSH 后于次日 08:00–22:00 用真实提醒验证 proactive；仅本地提交。

## 2026-12-24 21:40 本地增量（P2 计划）
- `lib/unified-memory.js` 新增 `createMnemonAdapter` 与 `createSupermemoryAdapter`；mnemon 只读读取 ~/.mnemon runtime memories + active documents（支持 workspace 哈希隔离）；supermemory 无运行时 search 回调时显式 available:false，不读凭据。
- `lib/index.js` 新增只读 `GET /v3/unified/sources` 与 `POST /v3/unified/search`（需 x-cognitive-memory:1）；unified service 保留 available:false。
- 新增 2 个测试，全套 **114/114 通过**；实时只读验证：mnemon 搜索 PowerShell=2（fact+note）、DSH=5；unified partialSources=['supermemory']。
- 新增 `V4_PRODUCTION_ROLLBACK_RUNBOOK.md`（生产全库回滚维护窗口步骤，未执行）。需重启 DSH 加载；仅本地提交，未推 GitHub。

## 2026-12-24 20:35 本地增量（P0 计划）
- sleep 摘要归档：`store.js` 新增 `sleep_summaries_archive` 与 `compactSleepSummaries(keep=500)`；`sleep.js` 写摘要后与 `index.js` 启动时调用，避免 `sleep_summaries_over_500` 警告。
- 召回修复：`core.js` 的 `isOperationalFactRow` 过滤 tool/assistant 操作日志候选；`experience.js` `pprRecall` 保证最高 seed 节点进入结果。
- 测试 **112/112 通过**；实时只读验证 claim#5、fact#5995 均被 adopted；live快照副本 sleep compact 516→500（归档16）。需重启DSH加载代码；仅本地提交，未推GitHub。

## 2026-12-24 19:10 本地增量（含修复）
- 修复 tickSomas 重复衰减 over-decay bug：衰减锚点改为 max(last_accessed_at, updated_at, created_at)，按增量衰减；sleep 每30分钟/每轮触发不再指数放大。
- 新增一次性修复 `repairAutoForgottenSomas(store, {now})`：恢复无 forget_log 的自动遗忘 somas（保留显式 forgetting/floor_protected），插件启动按 settings `somaDecayRepairV1` 只跑一次。
- 新增回归测试，全套 **109/109 通过**；实时库只读临时副本演练：restored 6155、active 6267、重复 tick 不再 forgotten、召回自检 17/20=0.85。需重启 DSH 后 live 自动修复。

## 2026-12-23 23:58 本地增量（未推 GitHub）
- 新增 `test/rollback-drill-readonly.mjs`，隔离全库回滚演练通过：live只读快照→临时snapshot→模拟删5条决策→恢复到新DB→52表计数一致、integrity ok、决策359条恢复，live DB全程只读未改。
- 发现：`/backup` 的 JSON 仅备份 claims/evidence/traits/facts 等子集，不是完整52表SQLite备份；完整回滚需文件级/VACUUM快照，生产恢复仍需维护窗口。

## 2026-12-23 23:35 本地增量（未推 GitHub）
- 新增 live anti-false 自检：`evaluateLiveSafety` 探针检查 stale/deprecated claims/facts 是否被 `retrieve(historical:false)` 误采信；存 settings `liveSafetyEval`；`computeMetrics` 合并 `stale_contamination_rate/safety_cases/safety_contaminated`；新增 `GET/POST /v3/eval/safety`；刷新 8 维流程改为 recall → safety → eight；口径行显示防污染探针。
- 新增测试，全套 107/107 通过；实时库只读 shim 测试 cases=2、contaminated=0、stale_contamination_rate=0。
- 远端 main 已确认快照为 `de141c221102ba99b3f89c397000be9cbeedbd4f`（包含 943e383 及之前的修复）；本增量只在本地，未推 GitHub。

## 2026-12-23 23:20 本地增量（未推 GitHub）
- `evaluateLiveRecall` 命中规则补充：同内容 fact（重复历史事实）被采信也计召回，仍精确文本匹配；新增测试，全套 106/106 通过。
- 新代码只读 shim 跑实时库：`cases=20, hits=19, recall=0.95`（claim 3/3、fact 16/17），唯一剩余失败为“可以了，请继续”（采信了内容为“继续”的旧记忆）。实时运行进程仍需重启加载。

## 2026-12-23 23:15 本地增量（未推 GitHub）
- 修复 `pprRecall` 种子稀释：仅保留 seed 分最高的 `max(8, topM*4)` 个种子；新增 80 条噪声 soma 回归测试；全套 105/105 通过。
- 用新代码只读 shim 在实时库运行召回自检：`cases=20, hits=18, recall=0.90`（claim 3/3、user fact 15/17），剩余失败是“继续”“可以了，请继续”等短句。实时进程需重启加载该修复。

## 2026-12-23 22:40 本地增量（未推 GitHub）
- 召回自检样本过滤：`evaluateLiveRecall` 只抽 active claims 与 `source_type='user'` facts，排除 tool/assistant 操作记录；新增测试，自动测试 104/104 通过。
- 决策反馈 UI：按行 `feedbackBusyId` 禁用、成功乐观更新 `d.feedback` 并刷新、按钮 primary+✓ 选中态、成功/失败提示；服务端此前已记录 #341/#343 feedback，说明接口可用但选中态/点击体验需加强。

## 2026-12-23 22:30 本地增量（未推 GitHub）
- 刷新 8 维改为 POST `/v3/eval/eight` 并 `store.recordEval(metrics)` 写入 eval_runs；UI 刷新流程为 `POST /v3/eval/recall` → `POST /v3/eval/eight`。
- 实时检查（最新代码尚未重启加载）：`liveRecallEval=null`、`eval_runs=4`（最后 id4 为旧数据）、`decisions=339/withDetail=9`、`feedback raw=13/unique=4`、`capture tool.call=253/decision=23/message.user=19/message.assistant=19`。
- 自动化测试 103/103 通过；仅本地提交，未推 GitHub。

## 2026-12-23 22:25 本地增量（未推 GitHub）
- 8维 accuracy 可测：新增 `evaluateLiveRecall` 抽样当前库 active claims/facts 做召回自检，结果存 `liveRecallEval` 并进入 computeMetrics；新增 GET/POST `/v3/eval/recall`；刷新 8 维时先跑召回自检；UI 显示“召回自检 hits/cases”。
- 自动化测试 103/103 通过；仅本地提交，未推 GitHub。

## 2026-12-23 22:20 本地增量（未推 GitHub）
- 新增只读验收脚本：`node test/live-acceptance-readonly.mjs`（检查 rules_v1、decisions.detail、feedback 有效去重指标、capture 策略/事件计数、最近 eval_runs；输出 JSON 与 ok 标记）。
- feedback 去重：同 decisionId upsert、computeMetrics 按 decision_id 去重保留最新、/decisions 带反馈状态、UI 禁用 busy 防重复点击；commit `8cc58f1`。
- 实时检查（重启前 f597f1f+8cc58f1 未全部加载）：decisions 335/withDetail 5，feedback raw13/unique4（legacy duplicate 9），Brier0.3963/ECE0.62，capture enabled，tool.call176/decision19/message.user15/message.assistant15，rulesActive=1。

## 2026-12-23 20:50 本地增量（未推 GitHub）
- 决策账本：decisions.detail 持久化用户问题/采信证据/系统建议，UI 展示；旧记录缺明细提示且禁用反馈。
- 脑图悬停：节点显示完整摘要、状态/强度/脑区、关联隧道；连线显示两端/权重/类型/抑制性。
- 8维准确性：accuracy 不再用 1-Brier 兜底（否则与 calibration 同源重复计分），需真实 recall 数据；calibration 显示反馈条数/Brier/ECE 口径。
- 本地测试 102/102；未推 GitHub，等待下一里程碑确认。

## 已验证的实时/环境事实
- 实时库只读检查（上次）：`capture_events` 尚未创建、`rules_v1=0`、`capturePolicy=0`、`feedback=0`、`pruneAudit=23`；说明行为采集/反馈默认关闭且没有真实数据。
- 实时 HTTP API 只读探测（无登录态）：`/api/cognitive-memory/state`、`/v3/rules`、`/v3/capture/policy`、`/v3/self/meta` 均返回 401 unauthorized；需要用户浏览器登录态或重启后的鉴权访问来验收。
- gh CLI 已恢复：`gh auth status` 显示 czz0818 登录正常（keyring）；推送 `748b8b35` 已通过远端提交 sha 复核。

## 已知缺口 / 未完成（不要当成已完成）
- DSH 重启/刷新后的 UI 验收仍需用户实机确认：反馈按钮、A 版脑图悬停、规则段、行为采集开关、`/v3/capture/*`、`/v3/rules`。
- 实时 8 维只有 2/8 实测；真实 feedback/correction/proactive/ticket 数据仍需用户使用积累。
- Supermemory / mnemon 只验证了本地数据形态（Supermemory state 仅会话元数据；mnemon 无直接本地文件）；运行时查询函数实际绑定未做，不抓凭据。
- 行为采集目前采消息摘要、decision、tool.call 与派生的 file.edit 路径；没有独立 OS 级文件监视、没有采集日志 UI；原始 tool arguments 中未覆盖的敏感格式需谨慎。

## 黑盒验收命令
```bash
cd dsh-cognitive-memory   # 仓库根目录
node test/test.mjs        # 107/107 通过
node test/acceptance-metrics.mjs  # 跨会话 20 条基线
```
- 实时库只读检查不要写库；workspace 根目录的 `v3-live-eval-readonly.mjs` 可获取只读 8 维与 raw 计数（如有）。
- 浏览器访问 DSH 插件 UI 后检查设置页行为采集开关、决策账本反馈按钮、脑图悬停；API 验收需登录态。

## 下一步优先级
1. 用户重启/刷新 DSH 后实机验收规则注入、反馈按钮、A 版脑图悬停、行为采集开关与 `/v3/capture/*`、`/v3/rules`；
2. 通过真实使用积累 feedback/correction 数据，再评估 8 维完整度；
3. 等运行时接口可用后绑定 Supermemory / mnemon 查询函数；
4. 若继续改代码，保持本地 commit；到下一对外发布里程碑先向用户确认后再推 GitHub。