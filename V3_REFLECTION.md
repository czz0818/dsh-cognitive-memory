# V3_REFLECTION

- 2026-12-25 20:10：主动心跳在 idle 时 agents.list() 无 live agent；仅靠 followup 只能会话活跃时投递（喝水提醒因此迟到35分钟）。正确唤醒路径是 sessionController.resolveAgent(sessionId)（内部做 preset/model setup 并 resume），插件需通过 agent/pre-step 记住 lastMainSessionId，heartbeat 无 live agent 时调用；加 heartbeatBusy 防异步重入重复发送。

- 2026-12-25 20:04：DSH 0.2.3 的 ctx.agents 文档列出 get/list，roots() 并非稳定 API；心跳找主 agent 应用 agents.list()（兼容 roots()）。另：心跳在无活跃主 agent（candidates=0）时无法投递，应写 proactive_failed 并可考虑 agents.resume 或延后重试；不能只加 UserMessage.id。

- 2026-12-24 22:36：Supermemory 服务端只读桥接通过 DSH 凭据服务 `resolve('SUPERMEMORY_API_KEY')` 获取 key，不读本地文件、不打印/不返回 key；只调用 `/ns/<tag>/search` 只读接口；响应错误只报状态码，不回显响应体，避免误泄漏。默认 containerTag 从插件默认 `dsh_personal` 出发，baseURL 可用 env 覆盖；重启 DSH 后由 `/v3/unified/sources` 的 available 反映 key 是否可用。

- 2026-12-24 22:06：DSH agent.followup 需要完整 UserMessage（必须带 id；参考 dsh-mnemon 的 {id,role:'user',source,content}）；缺 id 时抛错。心跳发送路径必须catch并写入audit proactive_failed，不能静默吞异常；否则等待队列保持waiting、proactive审计为0且难定位。

- 2026-12-24 21:40：外部记忆接入先验证本机实际数据：mnemon 数据在 ~/.mnemon，工作区哈希=sha256(path.resolve(workspace))（工作区路径按其 path.resolve 结果做 sha256；当前项目哈希可用 32/64 位十六进制表示），读取 runtime/memories.json 与 documents/index.json 是可行的只读绑定；Supermemory 的本地 state.json 只有会话游标，云 API key 在 DSH 凭据库，插件路由需 owner 认证，不应擅自读 key 或绕过401；没有运行时 search 回调时必须显式标记不可用而非假装接入。统一服务 listSources 不要覆盖适配器显式 available:false。

- 2026-12-24 20:35：召回候选不能只看激活度 topM：海量 [动作结果] 完成 等 tool/assistant 操作日志会靠 hashVec 弱相似+高 strength 挤占 adopted/seed 名额；应对操作日志在 retrieve 候选层用 isOperationalFactRow 过滤，并让 pprRecall 保证 seed 最高的节点进入结果（注意 pop 时不能把已经保证加入的 seed 再弹出，测试曾暴露）。sleep 摘要需归档而非无限增长，compaction 要保留最新500并归档旧行。

- 2026-12-24 19:10：衰减函数必须是“自上次更新以来的增量”，不能每次用 now-last_accessed_at 去作用在已经衰减过的 strength 上；否则定时任务频率会指数放大衰减。tickSomas 需更新衰减锚点（updated_at）并用max(last_accessed_at, updated_at, created_at)。误忘恢复需区分显式 forget_log：只恢复无日志的自动遗忘 somas。

- 2026-12-23 23:58：全库回滚演练用隔离临时副本+只读实时库快照完成（52表计数一致、integrity ok、模拟删5行后恢复），证明SQLite文件级快照可恢复完整数据；同时发现 /backup 的JSON快照只覆盖部分业务表，不能当全库备份，用户文档需要明确。

- 2026-12-23 23:35：anti_false 之前未接入实时指标；用实时库现存的 stale/deprecated claims（2条）做探针只能验证“旧记忆不被采信”，属于真实安全自检但不是“假阳性注入率”的完整替代；UI 口径应显示为“防污染：无效记忆探针 N 条，污染 M 条”。不要把 stale=0 说成所有防污染测试通过。

- 2026-12-23 23:20：召回自检应检查“记忆内容是否被召回”而不是强求同一行id；重复事实如多条“继续”命中任一相同内容应算召回。只做归一化精确文本匹配，不做模糊匹配，避免虚高。剩余“可以了，请继续”未命中保留为真实限制。

- 2026-12-23 23:15：PPR种子若包含全部soma并用statusBoost给噪声加正seed，会把真正相关的soma稀释；只保留top seed后孤立事实召回自检从6/20升到18/20。仍需注意剩余通用短句（如'继续'）可能有歧义，不能强行宣称100%。

- 2026-12-23 22:40：8维截图本身与公式一致，但 accuracy=0.20 受抽样污染（把工具/助手操作记录当活跃事实样本）；self-check 样本应只取 active claims + user facts，且必须承认它仍是库内召回自检。反馈点击无感：先用数据库证据确认请求已落库（#341/#343 有 feedback），再修 UI 选中态、按行 busy、乐观更新与明显提示；不要直接断言“按钮坏了”。

- 2026-12-23 22:30：之前刷新 8 维只 GET 计算不落 eval_runs，导致验收脚本看到的 lastEval 一直停在第 4 次旧记录（feedback_count=0）；改为 POST /v3/eval/eight 时记录新评估，并将 /v3/eval/recall 放在刷新流程第一步。

- 2026-12-23 22:25：实时召回自检是从当前库 active claims/facts 抽样查询其是否被 retrieve 采信，只能代表“存储记忆可召回性自检”，不能当开放域/真实用户召回准确率；UI 口径行必须如实显示为“召回自检 hits/cases”。

- 2026-12-23 22:20：验收脚本区分历史重复行与当前有效口径：旧重复 feedback 保留做审计但不阻断，指标按 decision_id 去重取最新；脚本默认读 ~/.dsh/storages/cognitive-memory/memory.db（可用参数/COGMEM_DB 覆盖），全程只读。

- 2026-12-23 21:05：验收时发现同一决策被重复点击 11 次反馈，说明只加按钮不做状态回显/去重会污染评估。修复为同 decision upsert + 指标按 decision_id 去重保留最新，并展示已反馈状态；历史重复行保留但不再重复计分。

- 2026-12-23 20:50：8维 accuracy 若用 1-Brier 兜底，会与 calibration 共用同一批反馈样本导致重复计分；已改为必须有真实 recall 数据才计测。旧版决策未保存问题/采信证据，无法事后还原；新记录已持久化 detail，旧反馈 2 条样本不能当作稳定质量结论。

- 2026-12-23 19:18：规则既要注入 prompt（rulesPromptBlock），也要在首次加载时落库到 rules_v1，才能通过 /v3/rules 查看和管理；用 setting 是否已存在区分“从未设置/用户已撤销”，避免启动时反复覆盖撤销。

- 2026-12-23 19:10：采集日志 UI 只读展示已脱敏摘要，不提供原文导出；真实采集前仍默认关闭。

- 2026-12-23 18:48：用户确认推送 GitHub，且 gh keyring 已恢复；按“先本地 commit 再推送、未确认不推 GitHub”规则执行本次同步。

- 2026-12-23 18:44：规则段明确区分“本地 git”与“GitHub”：完整版本主动本地提交/推送本地 git，对外发布里程碑必须停下等用户明确确认后才可推 GitHub；git.push 门禁不受阻，github.push 仍需确认。

- 2026-12-23 07:05：file.edit 采用“工具调用参数派生路径”而不是读取文件内容；避免把编辑内容落库带来的隐私风险，也明确不等于 OS 级文件监视。

- 2026-12-23 07:25：用 apply 级集成测试而不是只测单元函数，确认规则文本确实进入 systemPrompt、采集钩子确实把脱敏事件写入 capture_events；这比单测更能证明接线生效。

- 2026-12-23 07:18：工具调用采集已接 session 事件 tool/call 形状（turn/step/callId/name/arguments），按 callId 去重并截断；原始 arguments 可能含未覆盖的敏感格式，必须默认关闭并提示用户风险。

- 2026-12-23 07:12：外部事件注入统一走 sanitizeCaptureEvent，不允许绕过策略直接写 capture_events；未启用的策略返回 DISABLED。

- 2026-12-23 07:05：外部记忆适配先用运行时只读桥接函数，避免去碰本地凭据；当前 Supermemory/mnemon 仍未实际绑定，只算接口就绪。

- 2026-12-23 07:00：行为采集继续扩到 decision 事件，但仍保持默认关闭；不把未接入的 tool/file 事件写成已实现。

- 2026-12-23 06:55：行为采集从纯策略模块接入 turn-stopping 真实钩子，但默认仍关闭、只采消息摘要；明确当前未采 tool/decision/file 细粒度事件，不夸大采集范围。

- 2026-12-23 06:40：8 维校准/准确度长期为 null 的根因之一是真实反馈没有采集入口；本轮补 /v3/feedback 与决策账本按钮。测试能验证 Brier/ECE 计算链路，但真实值必须等用户实际反馈，不能预先编造。

- 2026-12-23 06:35：基线报告要清楚区分“受控 fixture 100%”和真实反馈仍为 0；8 维 overall 0.877 只有 2 维实测，不能当成全维达标。下一步重点是积累真实 feedback/correction/ticket/proactive 数据而不是刷 fixture。

- 2026-12-23 06:32：高价值行为采集先落隐私底座（默认关、脱敏、白名单、保留期），未接真实事件钩子前不宣称有采集效果；Supermemory 本地 state 仅元数据、mnemon 无直接本地文件，坚持不绕过鉴权。

- 2026-12-23 00:06：规则门禁不再只是独立库，已接入每次 systemPrompt 的规则段，并暴露 /v3/rules 系列 API；这直接针对“内存了规则但行动时不见”的根因（注入+门禁）。所有测试 91/91。

- 2026-12-23 00:02：针对“规则没遵守/系统是否有效”的质疑，补上规则化+行动门禁（github.push 双条件）并修复孤立 fact 无法采信的链路；这次验证了跨会话/规则测试 91/91，但真正的效果仍要以后续行为遵守来检验。

- 2026-12-22 23:58：Batch 33 的跨会话测试暴露真实限制：soma 可从 fact 建，但 retrieve 通过 evidence_links 找 claim；无 claim 的孤立 fact 即使 PPR 命中也不会进入 adopted，所以测试基线需说明这一边界。遵循用户要求：以后稳定批次只本地 git commit，里程碑先汇报证据、经用户明确同意才推 GitHub。

- 2026-12-22 23:55：P1 统一记忆层按设计先做只读适配，不修改外部源；核心难点是来源权限/去重/冲突/超时隔离，已用 2 个单测覆盖（含只读计数不变、broken/timeout 部分结果、contested 冲突）。下一步探测 Supermemory/mnemon/memoir 实际只读接口。

- 2026-12-22 23:45：用户最终选定上一版 A 版并停止继续发散视觉；后续 UI 只在该基线上补充真实数据交互（本轮先完成脑图真实悬停）。按对齐计划启动 P1 统一记忆只读层设计，明确先只读适配、不改数据、不绕过鉴权。

- 2026-12-22 23:00：用户认为上一版更丑、没有科技/科幻/动感；承认自己设计水平不足，已加载 frontend-dev/impeccable 并按用户偏好（深空星云、液态玻璃、发光连线、hover 微交互/波纹）重做；8 维不是算错而是只覆盖 2/8（缺反馈/纠偏/工单/主动审计数据），UI 已明确“覆盖不足、仅供参考”。

- 2026-12-22 22:50：用户反馈“UI 只是恢复上一版、滚不动、本子资产仍闪烁”。反思：上一轮只换了深蓝青紫，确实与旧 NEBULA 太像，且未查到 .xfe-item 残留 backdrop-filter 与全量长列表；本轮改为不同色系/直角 HUD/角标设计，彻底禁用 backdrop-filter/动画并分页，恢复滚动容器。不能口头宣称好看，需用户重启实点判定。

- 2026-12-22 22:40：用户实点反馈 UI 不够科幻、左侧栏消失、本子与资产闪烁、8 维不齐。定位到 8 维 API 把 seed 指标混进实时指标、V3 列表多次 setState、固定伪元素/backdrop-filter 可能造成合成闪烁、响应式断点把侧栏折叠；已逐一修复并重做深空科幻主题（需重启 DSH 验证）。

- 2026-12-22 21:53：GitHub 上传成功（commit 9092a766，44 文件，remote main 从 72e5f15 快进）；之前卡点是 gh keyring 过期 token + 沙箱不可写 state dir，用户刷新登录后解决；注意文档中已清理本机绝对路径。

- 2026-12-22 21:30：用户反馈旧侧边栏山寨/不高大上；用 UI 设计技能重做主题（深海墨黑 + 香槟金 + 静默玻璃，弱化霓虹与动画），并输出可点验验收指南与数字人目标必要性评估；测试 85/85 通过；提醒：客户端改动需重启 DSH 并刷新页面才可见。

- 2026-12-22 21:12：DSH 睡眠周期自动剪枝两次，tunnels 120,649→14,461，剪枝后所有只读 p95 指标达标（retrieve 203.9ms、projection 2.9ms、brainmap lod2 17.4ms、hypergraph 6.5ms）；核心迁移/索引/剪枝/性能已通过，剩余用户浏览器实点/API/SSE、实时 8 维完整反馈、回滚演练、GitHub 重新登录后上传。

- 2026-12-22 19:56：用户重启后确认新代码已加载（索引存在、性能大幅改善）；发现 pruneTunnels 不可从沙箱写实时库，且原先按从 id 选择/过滤 NULL 的问题已修复+错误上报；实时 tunnels 120,649 未变，待睡眠周期/认证 API 剪枝；API 未认证 401 仍待浏览器验收。

- 2026-12-22 Batch 25：实时库只读 8 维测得 stability=0.7477、efficiency=0.92535，overall=0.837 仅 2/8 实测；state_drift_7d=0.2523 略高，需要关注；其余维度缺业务反馈与数据，不编造默认分。

- 2026-12-22 Batch 24：补齐前端 V3 本子/资产/睡眠只读页签，调用既有只读 API；静态路由检查与 85 项测试通过；仍等用户重启 DSH 加载全部新代码后再做浏览器实点。

- 2026-12-22 Batch 23：profile 定位 retrieve 477ms 单次样本中 store.all 占 194.5ms；发现 pprRecall 用 ORDER BY id LIMIT 12000 只取旧边且忽略权重排序，已改为 ORDER BY weight DESC, id DESC LIMIT ?（配合新 idx_tunnels_weight）；测试 85/85 通过；实时库仍旧代码，等重启后复测。

- 2026-12-22 Batch 22 反思：8 维评估原先把缺失数据填成默认 0.7–0.8，导致 overall 0.819 虚高；改为缺失=null、overall 仅按实测维度计算，seed 变为 2/8 实测、overall 1.0，更诚实但需要实时认证后补齐其余 6 维。

- 2026-12-22 Batch 21：为图查询/审计/睡眠查询补索引并给 brainmap API 加缓存；已确认测试 85/85 通过（PIPESTATUS=0）；实时 DSH 尚未加载，实时 tunnels 100,705，等重启后再测 p95。

- 2026-12-22 19:16 性能快照：实时库未加载剪枝代码，tunnels 10 万条时 retrieve p95 1.54s、图查询 p95 0.84–0.88s，超建议预算；需加载 Batch 17-19 后剪枝复测，另考虑限制 PPR 扫描范围/缓存。

## Batch 1-18（摘要）
- 本地 v3 功能/测试至 Batch 18（测试 84/84）；实时 DSH 已加载早期 v3（11:08）；验收第一轮与第一批容量修复记录在 DEPLOYMENT_ACCEPTANCE.md。

## Batch 19（睡眠 REM/冲突调和 + 自测/回滚报告）
- 完成：sleep.js 新增 remAssociate（最多 8 个活跃种子，PPR topM=3，新建弱语义隧道并双向添加，数量上限默认 8）与 reconcileConflicts（按 subject|predicate 分组，多 object 冲突时保留 floor_protected/高置信/新 id 项，其余 active 标 contested，floor_protected 不被改；写 audit sleep_conflict_scan）；runSleepCore 集成 rem/conflicts 并写入睡眠摘要；测试 85/85 通过；新增 SELF_TEST_REPORT.md、V3_ROLLBACK_DRILL.md。
- 数据复查：实时 DSH 尚未重启加载新代码，tunnels 已增长到 98,625，prune audit=0；需尽快重启加载 Batch 17-19，让 sleep 自动剪枝并验证 /v3/capacity。备份完整性 ok 且不含 v3 表，可用于人工回滚；整库回滚尚未在运行环境执行。
- 下一步：等待用户重启 DSH 后验证容量/剪枝/页面/API/SSE/实时 8 维；真实副本 p95 性能测试；用户最终确认。
