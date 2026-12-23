# V3_REFLECTION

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
