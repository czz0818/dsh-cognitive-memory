# V3_PROGRESS

- 2026-12-25 20:10：Batch 68 处理无活跃主 agent 时主动心跳投递：agent/pre-step 记录 lastMainSessionId（root/main）；heartbeatTick 改 async 并加 heartbeatBusy 重入保护；无 live agent 时通过 ctx.get('sessionController').resolveAgent(lastMainSessionId) 恢复主会话（带 Web 端 preset/model setup），找到后 followup；恢复成功审计 proactive_resumed_agent，失败审计 proactive_failed{resumeError}。新增 ensureHeartbeatAgent 单测（resume 成功/error/throw），全套118/118通过。真实验证仍需重启 DSH 并在空闲时等待到期提醒；本地提交（未推 GitHub）。

- 2026-12-25 20:04：Batch 67 修复心跳 agent 发现：DSH AgentRegistry 当前提供 list()（roots()可能不存在）；heartbeatTick 原用 agents.roots()导致找不到主 agent、wait_queue一直waiting。新增 pickHeartbeatAgent(agents)：优先 agents.list()、兼容 roots()，选 root 且 channel main（回退任意 root）；未找到时写 proactive_failed(NO_MAIN_AGENT,candidates)。新增测试，全套117/117通过。实时验证：20:01:50 audit proactive_failed NO_MAIN_AGENT candidates0（当时无活跃主 agent）；20:03:14 audit proactive_sent(id10828) 待机队列#2喝水提醒，wait_queue id2 status=done，lastProactiveAt已写入；但提醒比19:28:30到期晚了约35分钟，说明无活跃主 agent 时心跳无法投递，需后续处理。仅本地提交待确认推送。

- 2026-12-24 22:36：Batch 66 用户授权服务端只读桥接后实现 Supermemory HTTP 只读适配：lib/unified-memory.js 新增 createSupermemoryHttpAdapter({resolveKey, baseUrl, containerTag, fetchImpl})，只读 POST {baseUrl}/ns/{containerTag}/search（默认 https://api.supermemory.ai、dsh_personal；searchMode memories/hybrid、limit≤20、threshold 默认0.4、6s超时），用 DSH 凭据服务解析 SUPERMEMORY_API_KEY（ctx.get('credentials').resolve('SUPERMEMORY_API_KEY')，env fallback），key 不打印/不返回/不落盘；错误只含状态码（SUPERMEMORY_HTTP_401 等）；结果转换为统一 fact 条目（id=supermemory:<id>、provenance、decoded memory、同内容去重由 unified service 处理）；lib/index.js unifiedServiceFor 改用该桥接替代旧 stub。新增1测试（mock fetch 校验 URL/body/auth header/无 key 泄漏/401 错误），全套116/116通过。需重启DSH加载并确认 Supermemory 设置页 Key 已连接后验证；仅本地提交，待确认推送。

- 2026-12-24 22:06：Batch 65 修复主动心跳未送达：heartbeatTick 的 agent.followup 之前传 {role:'user',content:[...],source:...} 缺少 UserMessage 必填 id，followup 抛错被外层catch吞掉，wait_queue保持waiting且无proactive审计；新增 buildHeartbeatUserMessage(text,id) 生成带 id=randomUUID() 的 UserMessage，sendNow改用之；followup同步/异步异常记 audit proactive_failed；新增1回归测试，全套115/115通过。红酒提醒等待项已在早前手动标记done并口头提醒用户；当前22:06已超过08:00–22:00主动窗口，需用户重启DSH加载修复后次日白天真实验证。仅本地提交，待确认推送。

- 2026-12-24 21:40：Batch 64 推进 P2：1) 新增 createMnemonAdapter（lib/unified-memory.js）：只读读取 ~/.mnemon（MNEMON_DATA_DIR）全局 runtime/memories.json、当前工作区 workspaces/<sha256(path)>/runtime/memories.json（含 workspace 参数）与 documents/index.json+active 文档；不写文件、不读凭据；2) 新增 createSupermemoryAdapter：有 search 回调时复用运行时只读桥，否则显式 available:false 并抛出 RUNTIME_BRIDGE_UNAVAILABLE；本地 ~/.dsh/dsh-supermemory/state.json 仅会话元数据，插件路由 /api/dsh-supermemory.* 需 owner 认证（未带凭证访问返回401），不绕过鉴权；3) unified service 保留 source.available=false 而非强制 true；4) index.js 注册只读 GET /v3/unified/sources 与 POST /v3/unified/search（POST 需 x-cognitive-memory:1），组合 cognitive-memory/memoir/mnemon/supermemory；5) 新增2测试，全套114/114通过；实时只读验证：mnemon global+workspace 搜索 PowerShell count2（fact+note），DSH count5，unified search partialSources=['supermemory']；6) 新增 V4_PRODUCTION_ROLLBACK_RUNBOOK.md（生产全库回滚维护窗口步骤，尚未执行）。需重启DSH加载统一API与适配器；本地提交待确认推送。

- 2026-12-24 20:35：Batch 63 完成 P0 两项：1) sleep 摘要超500：store 新增 sleep_summaries_archive 表与 compactSleepSummaries(keep=500)（把超出最新500的旧摘要归档后删除，保留全部）；runSleepCore 写摘要后与 index.js 启动时调用；2) 剩余2条召回失败：core.js 新增 isOperationalFactRow 过滤 tool/assistant 的 [动作结果]/[动作] 操作日志候选；experience.js pprRecall 保证 seed 最高前2个节点进入结果（修复被 topM 截断）；tests 新增4个回归测试，全套112/112通过。实时只读验证（新代码shim，不写库）：claim#5与fact#5995 retrieval adoptedHit 均为true；sleep compact 在live只读快照副本 before516→archived16/remaining500。需重启DSH加载P0代码；本地提交待推GitHub。

- 2026-12-24 19:10：Batch 62 修复实时召回坍塌根因：tickSomas 之前用 now - last_accessed_at 反复对已衰减 strength 再套整段衰减，sleep 每30分钟重复调用导致 over-decay，somas 6154/6246 被误标 forgotten（forget_log 无记录）；已改为衰减锚点取 max(last_accessed_at, updated_at, created_at) 并增量衰减；新增一次性修复 repairAutoForgottenSomas（恢复无 forget_log 的 auto-forgotten somas，保留用户/显式 forgetting）并在插件启动按 setting somaDecayRepairV1 执行；新增2个回归测试，全套 109/109 通过。用实时库只读快照临时副本演练：restored 6155，active 6267，重复 tick 不再 forgotten，召回自检回到17/20=0.85。需重启DSH加载代码后 live 自动修复；仅本地提交+同步 GitHub（用户已确认）。

- 2026-12-23 23:58：Batch 61 完成全库回滚演练（隔离副本）：新增 test/rollback-drill-readonly.mjs；对实时库只读连接执行 VACUUM INTO 生成临时快照，校验 PRAGMA integrity_check=ok，复制后模拟丢失5条决策（359→354），再从快照恢复到新DB并逐表核对52张表计数、核实决策359条恢复且integrity ok，diffTables=[]；实时DB全程只读未改动。发现并记录：插件 /backup JSON 仅备份 claims/facts/traits/evidence等子集，不是全部52张表的完整SQLite备份；全库回滚需SQLite文件级快照/VACUUM INTO（生产切换仍需维护窗口）。脚本通过；仅本地提交，未推GitHub。

- 2026-12-23 23:35：Batch 60 完成：新增 evaluateLiveSafety(store, retrieveFn, opts) 对实时库 deprecated/invalidated/superseded 或 invalid_at 非空的 claims/facts 构造探针，检查 retrieve(historical:false) 是否误采信旧记忆；返回 cases/contaminated/stale_contamination_rate/failures/evaluatedAt；存 settings liveSafetyEval；computeMetrics合并 stale_contamination_rate/safety_cases/safety_contaminated/safety_evaluated_at；evaluateEightDimensions 的 anti_false 可由该真实探针测量；新增 GET/POST /v3/eval/safety；刷新8维流程为 recall → safety → eight，UI口径行显示防污染探针数量/污染数；新增测试，全套 107/107 通过。用新代码只读shim在实时库跑：cases=2（2条stale claims）、contaminated=0、stale_contamination_rate=0；重启DSH后刷新8维，预计 anti_false=1.0、实测覆盖升至5/8（accuracy/anti_false/calibration/stability/efficiency），proactive/correction/autonomy仍未测。仅本地提交，未推GitHub（远端main仍de141c221102ba99b3f89c397000be9cbeedbd4f）。

- 2026-12-23 23:20：继续修剩余召回失败：evaluateLiveRecall 命中判定增加“同一内容的 fact 被采信也算召回”（库内存在多条内容相同的历史 fact，如“继续”），仍要求归一化文本精确相等，不做模糊匹配；新增测试，全套 106/106 通过。新代码只读shim跑实时库：20条召回自检 hits=19 (0.95)，claim 3/3、fact 16/17；唯一剩余失败是“可以了，请继续”（检索采信了内容为“继续”的旧记忆，未命中该条完整短句），保留如实记录。仅本地提交，未推GitHub。

- 2026-12-23 23:15：继续修失败召回样本：根因 `pprRecall` 把全部~1500 active soma 都做seed归一化，导致孤立用户事实的精确匹配soma被噪声稀释、activation低于0.005阈值而返回空。修复：只取seed分最高的 top `max(8, topM*4)` 作为PPR种子；新增回归测试（80条噪声soma中仍召回精确摘要soma）；全套 105/105 通过。用新代码只读shim跑实时库召回自检：20条从6命中(0.30)提升为18命中(0.90)，claim 3/3、user fact 15/17；剩余失败是'继续'/'可以了，请继续'；本地提交，未推GitHub。

- 2026-12-23 22:40：针对用户反馈：1) 8维截图数值核对一致（accuracy0.20=召回自检4/20，calibration0.38=1-ECE0.620，Brier0.396，stability0.79，efficiency0.86，均分0.559）；accuracy偏低主因自检抽样误含工具/助手操作事实（live facts: tool4872/assistant496/user234），已修为只抽 active claims + source_type=user facts，并加测试；2) 决策反馈按钮：服务端其实已记录 #341(id15 outcome1 conf0.59) 与 #343(id14 outcome1 conf0.75)，但旧UI选中态不明显、全局busy可能吞点击。已改为按行 feedbackBusyId 禁用、POST成功后乐观更新 d.feedback 并立即刷新、按钮显示 primary+✓ 选中态、成功/失败都有提示；新增测试，全套 104/104 通过；本地提交，未推 GitHub。

- 2026-12-23 22:30：Batch 59 完成：新增 POST /v3/eval/eight，刷新 8 维时同时 store.recordEval(metrics) 写入 eval_runs；设置页“刷新 8 维评估”改为先 POST /v3/eval/recall 再 POST /v3/eval/eight；测试 103/103 通过；实时检查当前进程仍在旧代码：liveRecallEval=null、eval_runs=4（最后 id4 旧数据）、decisions 339/withDetail 9、feedback raw13/unique4、capture tool.call253/decision23/message.user19/message.assistant19；需再重启加载最新代码；仅本地提交，未推 GitHub。

- 2026-12-23 22:25：Batch 58 完成：新增 `evaluateLiveRecall(store, retrieveFn, opts)`（从实时 active claims/facts 各采样最多20条，用其文本检索并检查是否被 adopted 召回；隐私作用域 main/private；结果存 settings `liveRecallEval`）；computeMetrics 读取并输出 recall/recall_cases/recall_hits/recall_evaluated_at；`evaluateEightDimensions` accuracy 在召回自检存在时显示召回自检结果，否则仍为未测；新增 GET/POST `/v3/eval/recall`；设置页“刷新 8 维评估”先运行召回自检再取 8 维，口径行显示“召回自检 hits/cases”。新增单测，全套 103/103 通过；仅本地提交，未推 GitHub；需重启 DSH 加载。

- 2026-12-23 22:20：Batch 57 完成：新增只读验收脚本 test/live-acceptance-readonly.mjs（检查 rules_v1 active、decisions.detail 明细行、有效 feedback 去重后的 Brier/ECE、capturePolicy 与 capture_events 类型计数、最近 eval_runs），旧重复 feedback 行作为 warning 不阻断（指标按 decision_id 去重）；实时检查结果：rulesActive=1、decisions=335/withDetail=5、feedback raw13/unique4（legacy duplicate 9）、Brier0.3963/ECE0.62、capture enabled(9类 events) tool.call176/decision19/message.user15/message.assistant15；ok=true；本地提交，不推 GitHub。

- 2026-12-23 21:05：发现实时反馈出现重复点击：13 条 feedback 中 11 条都指向决策 #332（同 confidence 0.79，outcome 0/1 混杂），会污染 8 维校准度。修复：1) store.addFeedback 对同一 decisionId 采用 upsert，避免重复行；2) eval.computeMetrics 按 decision_id 去重（保留最新）并返回 feedback_rows_total；3) /decisions 附带最新反馈状态，决策账本显示“已记录反馈”及禁用 busy 双提交；4) 更新测试覆盖 update 与历史重复行去重。测试 102/102 通过；仅本地提交，未推 GitHub；需重启 DSH 加载。

- 2026-12-23 20:50：修复验收反馈暴露的 3 个问题：1) decisions 增加 detail 字段，保存用户问题/采信证据/系统建议并在决策账本展示，旧记录无明细时明确提示且禁用反馈按钮；2) 脑图节点增加 summary/modality/created_at，悬停显示多行摘要、状态/强度/脑区与关联隧道（最多6条），连线显示两端/权重/类型/抑制性；3) 8维 accuracy 不再用 1-Brier 兜底（避免与校准度共用同一反馈样本重复计分），accuracy 需真实 recall 数据，否则未测；calibration 明细带 feedback_count/Brier/ECE，并在 UI 显示口径。测试 102/102 通过；仅本地提交，未推 GitHub。

- 2026-12-23 19:18：Batch 55 完成：新增 ensureWorkflowRules，在新库/未设置 rules_v1 的插件首次加载时写入“本地 git 主动提交/推送、GitHub 发布里程碑先经用户确认”规则到 rules_v1；已撤销后不会自动重加；新增测试，全套 100/100 通过；仅本地提交，不推 GitHub。

- 2026-12-23 19:15：Batch 54 完成：更新验收报告与交接文档到最新状态（99/99 测试、GitHub 快照 748b8b35、行为采集开关/日志、本地未推提交 e6db388/2e3c0b3）；仅本地提交，不推 GitHub。

- 2026-12-23 19:10：Batch 53 完成：设置页行为采集卡片新增最近 5 条采集日志展示（读取 /v3/capture/events，空态“暂无采集事件”）；node --check 与全套 99/99 通过；本地提交，不推 GitHub。

- 2026-12-23 19:00：Batch 52 完成：按用户确认已将最新快照推送到 GitHub main `748b8b351545ce1653a7d5128e1f59d99e1fca18`（53 文件，tests 99/99）；更新 V4_HANDOFF.md 记录远端 sha、集成测试、实时 API 401 与剩余验收项；本地提交，不再推 GitHub。

- 2026-12-23 18:48：Batch 51 完成：设置页新增行为采集开关卡片（默认关闭，通过 /v3/capture/policy 读写，展示允许事件数/保留天数/单条长度）；node --check lib/client.js 与全套 99/99 通过；用户已确认推送到 GitHub，且 gh auth 已恢复（account czz0818/keyring 正常）。

- 2026-12-23 18:44：用户强调执行顺序：项目达到一定程度/形成完整版本时主动提交并推送本地 git；到达对外发布里程碑时先停下向用户确认，得到确认后才能推 GitHub，未确认前绝不推 GitHub。已将两条写入 lib/rules.js 的 rulesPromptBlock 与测试；全套 99/99 通过；源目标已恢复（revision 14）；仅本地提交，未推 GitHub；gh auth 仍 401（keyring invalid、state dir 沙箱不可写）。

- 2026-12-23 07:05：Batch 49 完成：extractTurnCaptureEvents 对文件类 tool/call 派生 file.edit 事件（仅路径，不采内容，仍走脱敏/白名单）；新增测试，全套 99/99 通过；更新 V4_HANDOFF 与行为采集文档；仅本地提交，不推送 GitHub。

- 2026-12-23 07:00：Batch 48 完成：新增 V4_HANDOFF.md，汇总本地 HEAD 10fa1c6、98/98 测试、10 个未推送提交、已实现能力、已知缺口与黑盒验收命令；仅本地提交，不推送 GitHub。

- 2026-12-23 07:25：Batch 47 完成：新增插件集成测试验证 systemPrompt 注入 `行动规则（必须遵守）`/github.push 及自定义规则文本、行为采集 turn-stopping 钩子真实写入并脱敏用户/助手/tool.call 事件；全套 98/98 通过；仅本地提交，不推送 GitHub。

- 2026-12-23 07:18：Batch 46 完成：行为采集中新增 extractTurnCaptureEvents，从 turn-stopping 会话事件提取本轮 user/assistant 消息摘要与 tool/call 事件（按 callId 去重、最多20条、脱敏/截断），新增测试，全套 97/97 通过；仅本地提交，不推送 GitHub。

- 2026-12-23 07:12：Batch 45 完成：新增 POST /v3/capture/event 事件注入 API（走策略开关/白名单/脱敏/meta 白名单/保留期）；新增 decision/tool 事件测试，全套 96/96 通过；仅本地提交，不推送 GitHub。

- 2026-12-23 07:05：Batch 44 完成：新增 createRuntimeMemoryAdapter 只读运行时桥接（供 Supermemory/mnemon 后续注入 search/get 函数）；新增测试，全套 95/95 通过；实时只读检查 capture_events/rules_v1/capturePolicy/feedback=0（默认关闭/无数据），pruneAudit=23；仅本地提交，不推送 GitHub。

- 2026-12-23 07:00：Batch 43 完成：pre-step 在行为采集策略 enabled 时记录 decision 事件（经脱敏/元数据白名单，写入 capture_events，自动保留期清理）；测试 94/94 通过；仅本地提交，不推送 GitHub。

- 2026-12-23 06:55：Batch 42 完成：行为采集接入真实 turn-stopping 钩子（受 captureEnabled + 策略 enabled 双门控，仅采用户/助手消息摘要并经脱敏）；策略/事件持久化（settings capturePolicy + capture_events 表、写入自动保留期清理）；新增 /v3/capture/policy、/v3/capture/events、/v3/capture/purge；测试 94/94 通过；仅本地提交，不推送 GitHub。

- 2026-12-23 06:40：Batch 40 完成：1) 新增 GET/POST /v3/feedback 接口；2) 决策账本增加“有用/无用·需改进”反馈按钮写入真实 feedback；3) 新增 feedback Brier/ECE 可测单测，全套 93/93 通过；仅本地提交，未推送 GitHub（等待 gh 重新登录与用户确认）。

- 2026-12-23 06:35：Batch 39 完成：新增 test/acceptance-metrics.mjs 并生成 V4_ACCEPTANCE_METRICS_REPORT.md；跨会话基线 20 条（正例 18/18、隐私 2/2）通过，实时只读 8 维 overall 0.877、仅 2/8 实测（stability 0.8571、efficiency 0.89655；其余 null）；本地提交，未推送 GitHub。

- 2026-12-23 06:32：Batch 38 完成：1) 探测 Supermemory/mnemon 本地数据形态并记录边界；2) 新增 lib/behavior-capture.js（默认关闭、允许事件白名单、脱敏/元数据白名单/内容截断/保留期过滤）与 V4_BEHAVIOR_CAPTURE.md；3) 新增行为采集隐私测试，全套 92/92 通过；按授权到期规则仅本地提交，不推送 GitHub。

- 2026-12-23 00:06：Batch 36 完成：1) lib/index.js 的 cognitive-memory:rules 系统提示段拼接 rulesPromptBlock(store)；2) 新增 GET/POST /v3/rules、POST /v3/rules/deactivate、POST /v3/rules/check 接口；3) 测试 91/91 通过；本地 commit 后按用户 4 小时授权推送 GitHub。

- 2026-12-23 00:02：Batch 35 完成：1) 新增 lib/rules.js 规则记忆/行动门禁（rulesPromptBlock、github.push 需 localCommit+userConfirmed）；2) lib/core.js 修复孤立 fact 经 soma/PPR 采信（权限/失效/信任/支持度过滤）；3) 新增 2 个测试，全套 91/91 通过；按用户 23:58 授权（先本地 git commit，4 小时内可主动导入 GitHub）提交并推送。

- 2026-12-22 23:58：Batch 33 完成：新增 memoir 只读 JSON 适配器（createMemoirAdapter）；新增 20 条跨会话召回测试集与测试 runner；全套测试 89/89 通过（跨会话正例 18/18，隐私隔离 2/2）；按用户规则仅本地提交，未推送 GitHub；发现孤立 fact（无 claim/evidence_link）不被 retrieve 采用的限制，后续优化。

- 2026-12-22 23:55：Batch 32 P1 Step 1 完成：新增 lib/unified-memory.js（统一条目模型、只读 SQLite 适配器覆盖 claims/facts/commitments/notebook、createUnifiedMemoryService 去重/冲突/超时隔离/visibility 过滤）；新增 2 个测试，全套 87/87 通过；实时库只读冒烟通过（search 咖啡，未写入）。

- 2026-12-22 23:45：Batch 31（按 V4 对齐计划恢复推进）：1) 锁定用户选择的上一版 A 版为 UI 基线；2) 插件脑图 BRAINMAP 增加真实数据悬停：节点显示胞体 #id、状态、强度、脑区与真实摘要，连线显示隧道端点、权重与类型，均来自 /projection/brainmap 实时数据；3) 新增 V4 统一记忆只读接入层设计稿（适配器接口、统一条目模型、查询/冲突/隐私、验收指标与实施顺序）；测试 85/85 通过。

- 2026-12-22 23:00：Batch 30 按用户反馈重做 Liquid Nebula 动态深空液态玻璃主题：恢复深空星云背景 slow float/twinkle、渐变流光边框与 FlowConnector 流动光点、侧栏流光条、brand/hero 环形星球旋转、卡片/按钮/列表 hover 位移微交互与卡片底部径向波纹；保留 .xfe-item 无 backdrop-filter 与 .xfe-root 内部滚动，防闪烁/防滚不动；V3 洞察 8 维文案改为“实测覆盖 2/8 ｜ 已测均分 0.831（覆盖不足，仅供参考；未测项不填 0）”。测试 85/85 通过。

- 2026-12-22 22:50：Batch 29 修复用户实点问题：1) 恢复 .xfe-root 为 height:100%/overflow-y:auto 修复侧栏打开后无法滚动；2) 找到本子与资产闪烁根因：base CSS 的 .xfe-item/.xfe-snippet backdrop-filter:blur(14px) 仍对 60+ 列表项生效 + 列表全量渲染，已移除所有 backdrop-filter/动画，本子/资产/睡眠列表默认分页显示 12/8 条并可“显示更多”；3) 重做主题为 Orbital Observatory（墨黑青绿+琥珀+品红、锐利 HUD 直角、角标与环形星球，非旧版蓝紫发光）；测试 85/85 通过。

- 2026-12-22 22:40：Batch 28 按用户反馈重设计/修复：PREMIUM_CSS 改为深空星云全息科幻主题（移除旧香槟金 editorial、固定伪元素遮罩、卡片 backdrop-filter/动画，改用高对比深蓝+青/紫/琥珀发光）；侧边栏保持常驻并调整响应式断点与 z-index；实时 8 维接口不再混入 seed（仅真实 metrics），UI 显示实测 x/8、缺失项显示“未测”；本子与资产改为单状态原子刷新并补含义说明/加载/错误态；决策账本增加含义说明与中文标签映射；测试 85/85 通过。

- 2026-12-22 21:53：GitHub 上传成功！用户重新刷新 gh 登录后，将本地 v3（含 Batch 1-27：容量/剪枝/性能/模型接入/新 UI 主题/验收指南/数字人评估）上传到 czz0818/dsh-cognitive-memory main，远端从 72e5f15 更新到 9092a766；共 44 个文件（源码/测试/文档，不含 DB/备份/密钥）。测试 85/85；浏览器 UI 实点与回滚演练仍待用户确认。

- 2026-12-22 21:30：Batch 27 完成 UI 重设计（深炭黑 + 香槟金 + 静默玻璃主题，重写侧边栏/顶栏/卡片/按钮/输入/图表样式，响应式）；新增 V3_ACCEPTANCE_GUIDE.md 与 V3_DIGITAL_TWIN_ASSESSMENT.md 及对应可视化页；测试 85/85 通过；新 UI 与指南需重启 DSH/刷新页面后由用户实点验收。

- 2026-12-22 21:12 自动剪枝成功：DSH 睡眠周期执行 pruneAudit 2 次（最近一次 after=13202，removedForgotten=553，trimmedPerSoma=1358；前一次 removedForgotten=85538，trimmedPerSoma=24337）；实时库 tunnels 从 120,649 降到 14,461（somas 2,436：active 776/dormant 114/forgotten 1,546；floor_protected 36）；剪枝后只读 p95：retrieve 203.9ms、projection 2.9ms、brainmap 8.0/17.4ms、hypergraph 6.5ms、somaStats 0.3ms（writeAttempts=0）；性能达标。实时只读 8 维：overall 0.838（2/8 实测：stability 0.7624、efficiency 0.9131；state_drift_7d 0.2376）。

- 2026-12-22 19:56 重启后验收更新：schema_v3 migratedAt=1797940358639（2026-12-22T11:52:38.639Z）；5 个性能索引已创建；索引生效后只读基准大幅改善：retrieve avg 160.8ms / p95 184.8ms，projection state p95 5.4ms，brainmap lod1 p95 5.2ms / lod2 p95 13.0ms，hypergraph p95 12.2ms，somaStats p95 4.7ms（writeAttempts=0）。实时库 tunnels 仍 120,649、pruneAudit=0；从沙箱执行 prune 维护脚本因实时库只读（attempt to write a readonly database）未能清理，需等 DSH 睡眠周期或通过已认证 API 触发；pruneTunnels 已加入错误上报并修复 NULL inhibitory 过滤（测试 85/85）。API 未认证仍 401，待用户浏览器实点/SSE/实时 8 维。

- 2026-12-22 19:44：实时库只读 8 维快照（writeAttempts=0）：overall 0.837 但仅 2/8 实测（stability 0.7477，state_drift_7d=0.2523 略超警报；efficiency 0.92535，latency 149.3ms）；其余 6 维 null（feedback/correction_log/calibration_log/tickets/proactive 审计数据缺失）。

- 2026-12-22 19:40：Batch 24 新增前端「本子与资产」只读页签（/v3/notebook、/v3/assets、/v3/sleep/summaries），展示本子、多模态资产与睡眠摘要；测试 85/85 通过；实时库仍是旧代码（未重启），Batch 17-24 待加载。

- 2026-12-22 19:31：实时库只读复查 tunnels 105,769、indexes=[]、pruneAudit=0（Batch 17-23 未加载）。Batch 23：只读剖析 retrieve 单次 475.1ms（all 19 次 194.5ms 为大头）；优化 pprRecall 隧道查询从 ORDER BY id 改为 ORDER BY weight DESC, id DESC LIMIT ?（配合 idx_tunnels_weight）；测试 85/85 通过。

- 2026-12-22 19:26：修正 8 维评估缺失指标语义（缺失=null，不填默认分；overall 仅统计实测维度）；seed 重算为 measuredCount 2/8、overall 1.0（仅 accuracy/anti_false 实测），其余 6 维待认证后实时复测；V3_FINAL_8DIM_REPORT.md 已更新。

- 2026-12-22 19:21：实时库只读复查 tunnels 100,705、prune audit 0（Batch 17-19 仍未加载）。Batch 21 新增迁移索引（tunnels weight/inhibitory weight、somas status+strength、sleep period_end、audit action+ts）并让 `/projection/brainmap` 使用 1.5s 缓存；测试 85/85 通过；待重启加载并复跑性能基准。

- 2026-12-22 19:16：完成优化前实时库只读性能基准（V3_PERF_REPORT.md）：tunnels 100,347/somas 1,881 下 retrieve p95 1539.9ms、brainmap lod2 p95 879.6ms、hypergraph p95 842.6ms、projection p95 46ms；确认隧道膨胀是主要性能风险，待重启加载 Batch 17 剪枝后复测。

- 当前阶段：实时 DSH 已加载上一版 v3（迁移 2026-12-22 11:08 +08）；Batch 17-19 新代码待重启加载；最终交付未完成
- 测试：85/85 通过（新增 REM 联想/冲突调和测试）；自测报告 SELF_TEST_REPORT.md、回滚报告 V3_ROLLBACK_DRILL.md
- 实时数据库：~/.dsh/storages/cognitive-memory/memory.db，约 17.3 MiB；最近一次只读查出 tunnels 98625、somas active547/dormant878/forgotten414、sleep_summaries 116、notebook 29；prune audit 为 0（新代码尚未加载）
- 备份校验：pre-v3 备份 integrity_check=ok，38 张表且无 v3 表；episodes 2002/facts 2002/claims 3/traits 13/commitments 4；整库回滚演练待停服/用户批准
- GitHub：main 为 72e5f15（P2）；Batch 14-19 仅本地 v3；后续上传需用户明确同意
- Git：分支 v3；Batch 18 87bafcb；Batch 19 提交见下
- 已完成：
  - Batch 17：容量统计/剪枝 API 与 sleep 自动剪枝。
  - Batch 18：intent/conflict 小模型接入、V3 洞察容量显示、8 维基线报告 V3_FINAL_8DIM_REPORT.md。
  - Batch 19（P3-T1 睡眠补全）：sleep.js 新增 remAssociate（REM 联想：对活跃胞体做 PPR 关联并新建弱语义隧道，限制数量）与 reconcileConflicts（同 subject/predicate 不同 object 的 active 冲突按 floor_protected/confidence 保留主项，其他标 contested；floor_protected 不被改）；runSleepCore 返回 rem/conflicts 并写入摘要；测试 85/85；新增 SELF_TEST_REPORT.md 与 V3_ROLLBACK_DRILL.md。
- 待办（最终交付阻塞）：
  - 重启 DSH 加载 Batch 17-19；验证 /v3/capacity、剪枝（当前 98,625 条隧道）、新 UI 容量显示、V3 洞察、实时 8 维复测；
  - 已登录浏览器验证 API 200、SSE /projection/stream、页面实点与用户确认；
  - 整库回滚演练；真实库副本 p95 性能测试；用户最终确认。
