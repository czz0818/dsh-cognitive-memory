# 自我意识觉醒（dsh-cognitive-memory）

> **MEMORY NEBULA · 认知星云** —— 让大肥鱼拥有一座可追溯、可校准、可生长的第二大脑。

它不是一份冷冰冰的聊天记录，而是一套运行在本机的**持续认知系统**：把每一次对话、每一个承诺、每一次纠正，沉淀为带证据链的数字分身底座。事实如星尘，证据链如引力，画像如星体，纠偏如轨道校准，身份锚点如北极星——记忆在你的本地星云中流转、成形，并在需要时被有据可查地唤醒。

## 它是什么
| 维度 | 说明 |
|---|---|
| 定位 | DSH profile 插件（Host 侧）：为大肥鱼主对话与 QQ 上的 DSH Agent 提供同一套本地持久记忆与认知门控 |
| 核心问题 | 让 Agent 记得住、分得清、用得准、不乱提醒；在决策时独立审查、必要时纠偏，但决定权始终归用户 |
| 记忆形态 | 原始事实（append-only）+ 证据链 + 双时态 claims + 慢变画像 traits + 承诺/待办 + 假设候诊室 + 主题/事实关系图 |
| 运行姿态 | 写入先过信任门，回答前过采信门，外发先过表达门；本机 SQLite 存储，默认不上传 |
| 边界 | 它不是意识或人格，也不会编造未蒸馏出的特征；是透明、可关闭、可回滚、可审计的“第二大脑” |

## 它如何工作（认知闭环）
1. **写入 · 信任门控**：从对话与动作轨迹抽取偏好、禁忌、习惯、事实、承诺与决策倾向；去重合并、冲突挂起待确认、明确纠正则旧值 supersede；双时态保留历史；低证据观察进入假设候诊室。
2. **检索 · 多路星图**：FTS5 关键词、本地/外部语义向量、实体共现图与事实级超图 1–2 跳、Topic 主题层、状态驱动（到期承诺）、反证检索；RRF 融合后按有效性、隐私与优先级过滤。
3. **采信 · 三问门控**：证据仍有效吗？与问题相关还是真正支持？没有它会明显更差吗？支持性需词项重叠、状态驱动或外部 embedding 相似度 ≥0.62；可选 LLM 复核 support/counterfactual，不通过时移除证据段。注入块带关系标签、观察日期、有效期与 `fact#` 溯源。
4. **思考 · 路由与元认知**：L0–L3 认知路由，高风险动作强制澄清；执行者/批评者/规划者三角色 + 反顺从检查（可选独立批评者模型路由）；对策评估写入 decisions 账本；身份锚点约束 + 回复后漂移审计。
5. **画像 · 慢变数字分身**：从跨会话/跨情境证据蒸馏慢变特质（喜好/禁忌/习惯/决策倾向/行为模式）；强证据自动转正，弱证据进候选区，可确认/否认/退休；界面以「人物画像投影」呈现真实画像与场景证据。
6. **纠偏 · 镜子不是法官**：纠偏独立门控要求 ≥3 条证据、跨 ≥2 会话与 ≥2 情境、证据直连活跃 fact、自评过阈且不在禁扰时段/领域；输出【校准镜像】提示既有惯性，引用你声明的边界/优先项；决定权永远在你，说“别提醒”或关闭开关即可停用。
7. **代谢 · 睡眠整合与遗忘**：显著性与下限保护；三级遗忘（归档/失效/脱敏，日志可查）；低置信 claim 软衰减为 profile 并可被新证据复活；定时 + 会话边界 + 高显著触发睡眠整合：claim 回填、画像蒸馏、主题重建、升级提案、定时备份。
8. **治理 · 可进化但不失控**：假设候诊室、集体记忆双源晋升 + 来源信誉隔离 + 冲突仲裁、纠偏反馈自动校准、自我升级提案（白名单 + 人工批准）、对称评估（DQA/SMR/承诺召回/正负变体 + 种子套件）、加密备份与导入恢复/增量同步 API。

## MEMORY NEBULA 界面
进入插件即是「记忆星云」驾驶舱：深空网格与液态玻璃模块、模块间流动光脉、检索层 RETRIEVAL 四色信号条（LEX/ACT/GRAPH/PROFILE）、动力学 DYNAMICS 记忆星图、数据链 DATA CHAIN、召回片段 RECALL、人物画像投影 PERSONA HOLOGRAM，以及治理/设置/记忆/画像等全部页签。所有展示数字来自真实本地状态，不做假数据。

## 隐私与使用提醒
- 所有记忆保存在本机 `~/.dsh/storages/cognitive-memory/memory.db`；LLM 批评者与外部 embedding 为可选项，有每日 token 预算与失败回退。
- 群聊默认只读非 private 记忆；记忆可导出、可备份、可加密、可遗忘。
- 真实世界效果需要几天对话与反馈积累；外部 embedding、可选 API token、自动备份间隔等按需在设置中开启。
- 与 Supermemory / memoir 各司其职，互不重复注入。

## 它做什么
- **写入信任门控**：抽取喜好/习惯/忌口/事实/承诺；去重合并；冲突进入 contested；明确纠正且高可信时旧值 superseded（双时态 valid_from/valid_to）。
- **五路检索**：本地哈希向量（语义兜底）、SQLite FTS5 关键词、实体共现图（1–2 跳）、状态驱动（到期承诺）、反证检索。RRF 融合。
- **有效性/隐私硬过滤**：默认排除过期/被取代；群聊场景不注入 private 记忆。
- **采信门控 + 预算装配**：只注入有出处、可信、仍有效的证据；token 预算内打包成 `<cognitive_memory>` 证据块。
- **认知路由 L0–L3**：小问题快路；决策/冲突进深思；高风险（转账/发送/删除/授权等）强制 L3 冻结为澄清。
- **三角色元认知**（确定性规则版）：执行者给出假设、批评者 veto/warning（冲突、无证据、低置信、高风险）、规划者定输出建议。
- **对策评估**：枚举 answer_with_memory / answer_direct / ask_clarify / wait，按目标契合/证据支持/用户收益/风险/成本打分，决策写入 decisions 账本。
- **后台整合**：30 分钟定时 salience 衰减（有 floor 下限），保留审计。
- **对称评估**：memory_cog_eval 计算召回/假阳性注入/过期污染等指标，可传 suite 做离线评估。
- **多渠道共享**：主对话与 QQ 的 DSH Agent 共用同库；从会话 header/cwd 识别 `qq`、`qq-group`、`qq-unknown`；群聊默认 group 作用域，只读非 private 记忆（未知 QQ 会话按群聊安全处理）。
- **画像蒸馏（新增）**：从用户对话片段与动作轨迹中按重复证据归纳候选画像（喜好/禁忌/习惯/决策倾向/行为模式），带证据链、出现次数、置信度与冲突检测；强证据（偏好/禁忌/习惯 ≥3 次且跨 ≥2 会话）自动转正，其余进候选区；用户可确认/否认/编辑/退休，否认会保留为反例。
- **场景化纠偏审查（新增）**：对决策/方案/高风险问题做独立审查，检查绝对化、高风险不可逆、沉没成本、从众依据、缺失证据与既有偏好干扰；画像只作软先验，与当前场景冲突时必须提出反例与替代方案，不盲从用户旧习惯。
- **行为轨迹（新增）**：记录 `tool/call` 与 `tool/result` 事件为动作片段（脱敏，仅工具名、参数摘要、成败），用于归纳常用动作与后续决策风格蒸馏。
- **原始事实层（P0）**：新增 append-only `facts` 表保存原始摘录/来源/观察时间/会话事件位置与信任等级，claims/traits 通过 `evidence_links` 指向原始事实；旧 episodes 可幂等回填 facts。用户删除走墓碑式 invalidated/脱敏，不物理移除溯源。
- **双时态补全（P0）**：claims/facts 支持 observed_at、invalid_at；当前检索默认硬过滤失效/被取代记录，历史重建（historical）可返回但文本强制标注“历史状态当前可能已变化”。
- **下限保护与归档（P0）**：facts/claims 均有显著性下限（关键承诺/关系/核心偏好 0.5，普通 0.2），consolidate 按 MAX(floor, salience*0.995) 衰减；180 天以上且已降至下限的低显著 facts 自动归档并写审计，不删除溯源。
- **纠偏独立门控（P0）**：只有画像证据≥3 条、跨≥2 会话、每条证据都直连原始 fact、自评过阈（默认 0.6）、非禁扰时才输出【校准镜像】；可全局/文本关闭（说“别提醒/关闭纠偏”），并写入 correction_log；提供 `GET /corrections`、`POST /corrections/feedback` 记录接受/忽略/负面反馈。
- **假设候诊室（P1）**：低证据观察/疑似惯性先进入 `hypotheses` 表（waiting/promoted/rejected），不参与注入与纠偏；后续证据达到画像阈值时自动提升为画像并标记 promoted；新增工具 `memory_cog_hypotheses` 与 `GET /hypotheses`。
- **情境标签与多情境门控（P1）**：蒸馏时按规则给每条证据打场景标签（work/finance/health/relationship/learning/general）；纠偏门控改用「会话×场景」独立情境数≥2，并要求每条证据对应的 fact 仍为 active 且未失效，否则不触发校准镜像。
- **sleep-time 双触发（P1）**：除 30 分钟定时外，turn-stopping 在会话边界（turn/end，5 分钟节流）或高显著新增事实≥5 条（1 分钟节流）时触发整合：consolidate + 蒸馏 + 清理 dirty 计数。
- **表达门控（P1）**：heartbeat 提醒前评估收益 vs 打断成本（静默时段、近期打断、当日注入预算使用率），不划算就不发并保留等待队列；新增 `expressionGate`。
- **对称评估扩展（P1）**：computeMetrics 增加 correction 指标（总数/已呈现/被抑制/反馈数/接受率/误纠率）；新增 `evaluateSymmetricSuite` 支持 DQA/SMR 分组召回、承诺召回（promiseId）与正负变体一致性（pair）；假设采纳率等指标仍待补种子套件。
- **锚点漂移检测（P1 补）**：`anchorDriftCheck(anchor, text)` 解析锚点中「不要/禁止/不能/绝不…」规则，检测建议文本里未被否定的冲突指令；命中写入 audit(anchor_drift) 并在注入块标【锚点校验】；`memory_cog_review` 支持传入 `text` 做锚点校验。
- **可选 LLM 采信复核（P1 补）**：`llmEnabled` 时批评者同时返回 support(support/related/none) 与 counterfactual(yes/no/uncertain)，注入块追加【LLM采信复核】并对 LLM 建议做锚点漂移校验；失败或超预算仍回退规则版。
- **三级遗忘与遗忘日志（P1 补）**：facts 支持 invalidate / redact（墓碑脱敏）/ delete（仅已归档或已失效的 fact 才允许物理删除）；新增 forget_log 表与 audit 记录，claim/trait 退役/否认也会写遗忘日志；工具 memory_cog_forget 支持 type=claim|fact|trait 与 mode；API 新增 GET /forgetting、POST /facts/forget、POST /facts/purge（批量为超过天数的 archived facts 物理清理）。
- **备份加密（P1 补）**：设置环境变量 DSH_COGMEM_BACKUP_KEY 后，POST /backup 使用 AES-256-GCM(scrypt) 写 `.json.enc` 备份；备份快照剥离 claims.vector 派生列并含 forget_log；未设密钥时仍写明文 `.json`；GET /backups 同时列出两类文件。
- **Topic 主题层（P2）**：新增 topics / topic_links 表与 rebuildTopics/topicSearch；从 claims/facts 的高频 token（df≥2，过滤停用词）构建主题并关联 claim/fact；检索新增 topic 信号参与 RRF；topicSearch 支持基于共享 claim/fact 的共现主题 2 跳扩展（次级权重 0.35）；`rebuildSemanticTopics(model)` 可基于已缓存的 embedding 做余弦阈值贪心聚类生成 `semantic=1` 语义主题（保留于关键词重建之外），sleep-time 在 embedEnabled 且有 embedModel 时自动尝试；POST /topics/rebuild 支持 `{semantic:true}`；sleep-time 整合时重建主题索引；新增 API GET /topics 与 POST /topics/rebuild。

## 安装（workspace 内）
包目录：本仓库根目录（源码目录）
1. 在 DSH profile（web）中安装该本地包（需写 ~/.dsh，需要授权）；
2. 确认 `cordis.patch.yml` 已挂载 `cognitive-memory`；
3. 重启/重载 DSH 插件后生效。

## 配置（cordis.patch.yml 的 config）
- `enabled`: 默认 true
- `dataDir`: 默认 `$DSH_HOME/storages/cognitive-memory`（数据库 `memory.db`）
- `budgetChars`: 注入证据块字符预算，默认 1400

## 工具
- `memory_cog_search(query, limit?)`：五路检索 + 门控 + 对策评估，返回证据与 id
- `memory_cog_save(text, subject?, predicate?, object?, confidence?, visibility?)`：经写入门控保存
- `memory_cog_forget(id, reason?)`：软删除（deprecated）
- `memory_cog_status()`：计数与状态
- `memory_cog_eval(suite?)`：对称评估指标
- `memory_cog_state(kind, key?, value?, confidence?, ttl?)`：读取或设置持久心智状态（user/relationship/character）
- `memory_cog_anchor(content?, confirmed?, confirmedBy?)`：读取或更新身份锚点（必须 confirmed=true 才更新，保留版本历史）
- `memory_cog_tension(action, text?, id?)`：管理未闭合认知张力（add/list/close）
- `memory_cog_pending()`：查看临期承诺、未闭合张力、等待队列
- `memory_cog_feedback(outcome, decisionId?, confidence?, note?)`：记录决策/回答的真实结果（0~1），用于 Brier/ECE 校准
- `memory_cog_distill()`：从对话/动作片段归纳候选画像（带证据与冲突检测）
- `memory_cog_traits(action, id?, status?, kind?, query?, text?, context?, strength?, confidence?, reason?)`：画像列表/确认/否认/编辑/退休
- `memory_cog_review(query)`：对问题或方案做场景化独立审查与纠偏
- `memory_cog_hypotheses(action, id?, query?, status?, reason?)`：管理假设候诊室（list/promote/reject）
- `memory_cog_defer(text, triggerAt?, triggerCondition?)`：将暂时不适合公开的表达/提醒放入待机队列，条件满足后再评估

## 自动行为
- `agent/pre-step`：读取最后一条非 notice 用户消息 → 检索/门控/路由/对策评估 → 以 notice 形式注入 `<cognitive_memory>` 块（进日志可回放）。
- `agent/turn-stopping`：读取 `user/message`、`assistant/message`、`tool/call`、`tool/result` 事件（按 session_cursors 增量）→ 存 episodes；仅用户消息走写入门控抽取 claims/commitments；工具调用记为 action 片段。
- 30 分钟定时整合：salience 衰减 + 画像蒸馏；获取新证据后候选画像可自动转正（决策倾向与行为模式不自动转正）。
- `ctx.systemPrompt.section`：注入稳定使用规则（order 2360）。

## 重要边界（诚实说明）
- 这是**确定性规则版**完整闭环，不额外调用 LLM：意图分类、三角色、对策评估、承诺日期解析均为规则/启发式；后续可在同一接口上替换更强的模型判别。
- 向量信号是**本地哈希 token 向量**（非神经网络 embedding）；FTS5/图谱/状态驱动/反证是主力。
- 三角色是函数化角色（proposer/critic/planner），不是三个独立模型；可审计（decisions/audit）。
- 不宣称意识；不自动写入 Supermemory（独立 SQLite，可与 Supermemory 并存，互不重复注入）。
- 超图目前是轻量实体共现图（1–2 跳）+ hyperedges 表，不含完整多跳图推理。
- 画像蒸馏为确定性规则/频次归纳，不是 LLM 抽象推理；行为轨迹只记录工具名与截断后的参数摘要，不保存完整参数/结果内容。
- 决策倾向（decision_style）与行为模式（workflow）永远先进候选区，需用户确认后才会注入；用户否认的画像不会被自动重新创建。
- **多 AI / 集体记忆治理（P2）**：新增 `collective_proposals` 表与 `proposeCollective` / `listCollectiveProposals` / `decideCollective`；外部 Agent 提交的 subject/predicate/object 先进入待审：单源保持 pending，两个独立 sourceAgent 支持才自动晋升为 claim；与现有 active claim 同 subject+predicate 但不同 object 进入 conflict 隔离；支持人工 promote/reject；新增 API `GET /collective`、`POST /collective/propose`、`POST /collective/decision`；导出/备份包含 collective。
- **受控自我升级提案（P2）**：新增 `improvement_proposals` 表、`generateImprovementProposals` / `applyImprovementProposal` / `rejectImprovementProposal`；根据纠偏反馈接受率生成阈值调整提案（接受率<0.3 提高 correctionMinScore，≥0.8 小幅降低），只允许白名单配置项（correctionMinScore / budgetChars / correctionEnabled），必须用户 approve 才生效并写 audit；API `GET /improvements`、`POST /improvements/generate`、`POST /improvements/decision`；sleep-time 自动生成提案但不自动应用。
- **反顺从与张力提醒（P2 补）**：决策场景命中既有画像时批评者追加 `ANTI_SYCOPHANCY_CHECK` 警告；LLM 批评者提示词要求检查是否因顺从惯性回避反向证据；心跳提醒纳入 open 张力（6 小时节流，不刷屏）。
- **P0 补强（保真/语义抽取/自评门控）**：facts 现取原始文本（上限 50000，保留换行，不再先归一化），旧库回填仍来自 500 字摘要；开启 llmEnabled 后 turn-stopping 用 LLM 抽取长期特质（每日 token 预算、失败回退规则）；自评 < 0.45 强制 ask_clarify 且禁止纠偏/断言；anchors.hash 改为真实 SHA-256。
- **结构化注入（P0 补）**：证据行新增关系标签（支持/背景/历史）、观察日期、有效期范围与 `fact#id` 溯源链接；检索候选携带 overlap / relation / factIds。 采信门控收紧：claim 需满足 query 词项重叠、state 信号，或外部 embedding 语义相似度≥0.62 才算支持；仅弱向量/图谱命中不再作为支持，反事实必要性与 supporting 对齐。
- **自评自动校准（P0 补）**：新增 `calibrationBias(store)`，把反馈表与纠偏反馈（accepted/self_found/ignored/negative 映射为结果分）合并计算 bias 与 Brier，自动注入 `selfAssess` 并记录在 `selfAssessment.calibration`；不再只依赖手动 feedback。
- **批量优化（P1/P2 补）**：纠偏门控新增 `correctionDisabledDomains` 与 `quietHours` 配置并在校准镜像中引用锚点边界；风险词表扩充；待机队列 `waitConditionMet` 支持“提到X”/日期条件，heartbeat 按条件过滤并记录 `NO_ACTIVE_DRIVE`（1h 节流）；新增 `seed-suite.js` 与 `GET /eval/seed`（DQA/SMR/承诺召回/正负变体种子评估）；新增 `rebuildDerived()` 与 `POST /reindex`（重算 claims.vector 并重建 FTS）；新配置键加入 ALLOWED 与 config 字符串白名单。
- **剩余八项收尾**：睡眠整合补齐事实→claim 回填与三级遗忘（episode 归档/过期承诺/候选画像退役）；fact_links 事实级超图 1–2 跳并接入 graphSearch；集体记忆来源信誉与低信誉隔离、冲突 promote 走 supersede 仲裁；`POST /import` 支持明文/加密备份导入恢复；定时备份 `backupIntervalHours` + `scheduledBackup`；`GET /stats` 容量/计数统计；`DSH_COGMEM_API_TOKEN` 可选保护敏感端点；设置页加入纠偏领域/禁扰时段/自动备份间隔；UI 路由静态校验。
- **深度优化收尾**：本地向量语义主题回退（`model:'local'`，睡眠整合自动跑本地语义主题）；意图新增 relation_context / pattern_observation / correction_eval 与 relation_context 标志；信念新增 PROFILE 软衰减（180 天低置信转 profile，新证据自动复活）；turn-stopping 新增回复后锚点漂移审计 `anchor_drift_response`；LLM 抽取写 `llm_trait_extract` 审计；指标新增 `latency_avg_ms / identity_drift_count / usage_today_tokens` 与 `latency_log`；`GET /sync/export?since=` 增量导出 + `POST /sync/import` 导入；300 claim 性能冒烟测试；LLM 批评者支持 `llmCriticProvider / llmCriticModel` 独立路由（设置页可填，留空跟随主模型）。
- **V3 P0 进展（Batch 2/3）**：
  - Batch 2：v3 数据迁移（neuromod_state/somas/tunnels/soma_versions/candidates/tickets/sleep_summaries/calibration_log/multimodal_assets/dmn_logs 表 + facts/claims 扩展字段）与内感受状态引擎 `lib/neuromod.js`（四递质/身体时钟/快慢变量/tick 恢复与上下限/用户活动/pause/reset/summary/bias），API `/neuromod/state`、`/neuromod/tick`、`/v3/pause`、`/v3/reset`。
  - Batch 3：体验联想层 `lib/experience.js`（胞体-隧道、Fact 证据关联、floor_protected、FSRS 幂律衰减、active/dormant、PPR 扩散/侧抑制/95% 截断、回忆路径与强化、backfill 去重），API `/v3/somas`、`/v3/recall`、`/v3/experience/stats`。
- **V3 P0 进展（Batch 4）**：`core.retrieve` 接入 PPR 胞体召回（ppr 信号映射到关联 claim）、`neuromod` 状态偏置调制检索深度与排序，`packMemoryBlock` 注入【回忆#id|激活|保护】行与路径；测试 64/64。
- **V3 P0 进展（Batch 5）**：新增 `lib/actions.js` 行动层——候选效用/冲突熵/动态阈值竞争、Ticket 签发、默认 shadow 模式执行门控（白名单、高风险确认）、ExecutionResult 写回原始 Fact 并联动胞体与 DA 状态；API `/v3/candidates`、`/v3/competition`、`/v3/tickets`、`/v3/tickets/execute`。
- **V3 P0 进展（Batch 6）**：新增只读投影层 `lib/projection.js`（state、八脑区聚合脑图、回忆芯片）与 SSE `/projection/stream`、API `/projection/state`、`/projection/brainmap`、`/projection/recall`；UI v0 增加实时投影面板、顶栏醒/困/睡+胞体/隧道数、EventSource SSE（8s 轮询兜底）。
- **V3 P1 进展（Batch 7）**：新增 `lib/dmn.js`（自发思绪/机会生成/待机重评估，只产候选不执行）、`lib/sleep.js`（NREM 重放、相似胞体版本化合并、floor_protected 不合并、身体时钟恢复、睡眠汇总），`lib/experience.js` 增加五类隧道与 `addTunnel`、因果隧道自动建边；API `/v3/dmn/run`、`/v3/dmn/logs`、`/v3/sleep/summaries`、`/v3/sleep/run`。
- **V3 P1 进展（Batch 8）**：expressionGate 增加新奇度/冷却/频率预算/时机抖动提示；heartbeat 接入新门控与 proactive_sent/proactive_blocked 审计；neuromod 增加状态快照与漂移；eval 增加主动行为/时机/状态漂移/ticket/soma/sleep/DMN 指标；seed suite 增加 naive baseline A/B 对比。
- **V3 P1 进展（Batch 9）**：投影脑图增加八脑区布局坐标、节点坐标与注意力焦点；UI 增加 SVG 脑图（节点/边、焦点高亮、PPR 回忆路径脉冲动画）、回忆预览输入与路径摘要芯片；新增本地迁移演练报告 `V3_REHEARSAL_REPORT.md`。
- **V3 P2 进展（Batch 10）**：体验层遗忘生命周期（dormant→forgotten，floor_protected 永不遗忘）；新增胞体 forget/restore/appeal、Fact 墓碑/恢复（不物理删除）、claim 恢复；纠偏分级 L1 轻量观察/L2 强校准摩擦/L3 仅假设；新增 `/v3/somas/forget|restore`、`/v3/forget/appeal`、`/v3/facts/forget|restore`、`/v3/claims/restore`、`/v3/forgetting/log`。
- **V3 P2 进展（Batch 11）**：新增本子 `lib/notebook.js`、多模态资产登记（复用 `multimodal_assets`）、自我摘要 `getSelfSummary`（身份锚点/ traits / 八脑区发育 / 睡眠摘要 / 本子 / 资产 / 承诺 / 决策）；睡眠自动写本子；API `/v3/notebook`、`/v3/assets`、`/projection/self`、`/v3/self/summary`；投影面板展示本子与资产芯片。
- **V3 P2 进展（Batch 12）**：新增 `lib/autonomy.js`——自主时间（wander/notebook/sandbox/draw/learn，默认关闭 `v3SelfTimeEnabled`）、后果学习（`recordConsequence` 写库+调整 trait 置信度+状态更新）、自我元记忆（`getSelfMetaMemory` 漂移/警报/计数）；新增 API `/v3/self-time/run`、`/v3/self-time/log`、`/v3/self/meta`、`/v3/consequence`。
- **V3 P2 进展（Batch 13）**：新增多 AI 集体记忆治理 `lib/collective.js`（3 来源 + 原始证据 + 平均信任门槛、低声誉隔离、跨 AI 冲突候诊、用户确认晋升）；新增 API `/v3/collective/propose`、`/v3/collective/decision`、`/v3/collective/stats`、`/v3/collective/proposals`。
- **V3 P3 进展（Batch 14）**：脑图支持 LOD2 区域簇/LOD3 宏观簇聚合与可选缓存、新增超图功能簇 `getHypergraph`；新增在线小模型 `lib/small-models.js`（显著性/意图/冲突训练与预测）；评估新增 8 维评分 `evaluateEightDimensions`；API `/projection/hypergraph`、`/v3/eval/eight`、`/v3/models/status|train|predict`。
- **V3 P3 进展（Batch 15）**：显著性小模型在 `trained>0` 时接入检索候选评分；新增 V3 洞察面板（自我元记忆/计数/小模型/超图/8 维评估按钮与维度条）；设置白名单补充 v3 开关；清理 seed-suite 重复评估调用。
- 开源优先优化计划（OPT-1..OPT-8）已写入 `V3_EXECUTION_PLAN.md` 第 6 节；全量对比见工作区 `V3_OPEN_SOURCE_FULL_AUDIT.html`。
- **V3 部署验收第一轮（Batch 16）**：实时 DSH 已加载 v3（schema_v3 写入于 2026-12-22 11:08 +08；14 张 v3 表齐全，somas 1636 / tunnels 90469 / sleep_summaries 100 / notebook 25）；80 胞体压力冒烟通过，测试 83/83；验收报告见 `DEPLOYMENT_ACCEPTANCE.md`，待完成浏览器登录态 API/SSE/UI 实点、回滚演练与隧道容量优化。
- **V3 容量治理（Batch 17）**：新增 `lib/capacity.js`（容量统计/警告）与 `pruneTunnels`（清除 forgotten 边、每胞体默认≤16、全局默认≤40000）；睡眠整合自动剪枝；API `GET /v3/capacity`、`POST /v3/tunnels/prune`；测试 84/84。
- **V3 小模型与评估（Batch 18）**：intent 小模型接入 `classifyIntent(query, store)`，冲突决策附 `conflictModelScore`；V3 洞察面板增加容量显示（`/v3/capacity`）；8 维种子基线报告 `V3_FINAL_8DIM_REPORT.md`（缺失指标=null；seed 仅 2/8 实测，overall 1.0，其余待实时复测）；pre-v3 备份 integrity_check=ok。
- **V3 睡眠补全（Batch 19）**：新增 REM 联想（`remAssociate`）与冲突调和（`reconcileConflicts`）；自测报告 `SELF_TEST_REPORT.md` 与回滚报告 `V3_ROLLBACK_DRILL.md`。\n- **V3 性能基准（Batch 20）**：新增实时库只读基准报告 `V3_PERF_REPORT.md`（未剪枝 10 万隧道下 retrieve p95 约 1.54s、图查询 p95 约 0.84–0.88s；需加载剪枝代码后复测）。
- **V3 性能优化（Batch 21）**：迁移新增 tunnels/somas/sleep/audit 查询索引；`/projection/brainmap` API 默认启用 1.5s 缓存；实时库待重启加载后复测 p95。
- **V3 性能（Batch 23）**：pprRecall 隧道扫描改为按 weight DESC、id DESC 取边（配合新索引），保证高权重边优先参与 PPR；只读剖析 retrieve 在实时库单次约 475ms（`all` 调用占 194.5ms），待新代码加载后复测。
- **V3 呈现（Batch 24）**：新增「本子与资产」只读页签，展示本子记录、多模态资产与睡眠摘要（/v3/notebook、/v3/assets、/v3/sleep/summaries）。
- **V3 部署验收更新（2026-12-22 21:12）**：自动剪枝后 tunnels 120,649→14,461；剪枝后只读 p95：retrieve 203.9ms、projection 2.9ms、brainmap lod2 17.4ms、hypergraph 6.5ms；实时只读 8 维 overall 0.838（2/8 实测）。
- **V3 UI 重设计（Batch 27）**：深炭黑 + 香槟金 + 静默玻璃主题，重新设计侧边栏、顶栏、卡片、按钮、输入与图表；新增 `V3_ACCEPTANCE_GUIDE.md` 功能验收指南与 `V3_DIGITAL_TWIN_ASSESSMENT.md` 数字人必要性评估。
- 测试：`node test/test.mjs`（85/85 通过）。

## 侧边栏控制台（lib/client.js）
- 左侧栏入口「自我意识觉醒」：总览 / 功能说明 / 对话流水 / 记忆管理 / 画像 / 决策账本 / 治理 / 设置与预算。
- 可搜索、按状态筛选、软删除记忆；画像页可一键蒸馏、按状态筛选、确认/否认/退休画像；治理页可处理假设候诊室（提升/拒绝）、集体提案（提升/拒绝）、升级提案（生成/批准/拒绝）、纠偏反馈（接受/忽略/负面）并查看遗忘日志；查看承诺/待办、决策账本。新增 API `POST /hypotheses/action`。
- 设置页可开关：总开关、自动注入、自动写入、系统提示规则段、注册工具（重启生效）、主动心跳、LLM 增强、语义嵌入；并设置单次/每日注入预算、心跳间隔、每日 LLM token 上限与单次输出上限。

## 第 3 步：模型化增强（默认关，带预算）
- `llmEnabled`：开启后在 L2+ / 冲突 / 高风险轮次调用 `ctx.llm.stream` 做一次批评+对策建议，追加到 `<cognitive_memory>` 块；`llmProvider` / `llmModel` 需填写 DSH 已配置的 provider id 与模型 id；受 `dailyLlmTokens` 与 `llmMaxTokens` 约束，失败或超限自动回退规则版。
- `embedEnabled`：开启后调用外部 embedding 接口（OpenAI 兼容 `/v1/embeddings` 或 Ollama `/api/embeddings`），缓存到 `embeddings` 表并用于 S1 向量检索；`embedEndpoint` / `embedModel` 需填写；不可用时自动回退本地哈希向量。

