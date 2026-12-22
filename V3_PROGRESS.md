# V3_PROGRESS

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
