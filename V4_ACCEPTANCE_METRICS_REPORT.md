# V4 验收指标基线报告（P1）

- 日期：2026-12-23
- 生成方式：test/acceptance-metrics.mjs（跨会话 20 条基线）+ v3-live-eval-readonly.mjs（实时库只读 8 维快照）
- 结论：跨会话基线 100% 仅针对当前 20 条受控用例；实时 8 维只有 2/8 有真实数据，不能当作全维度健康分。

## 1. 跨会话召回基线（合成/受控样本）
- 总用例：20
- 正例召回：18/18（100%，目标 ≥90%）
- 隐私隔离：2/2（100%，私密记忆在群聊作用域不泄漏）
- 分组：pref 5/5、fact 5/5、claim 2/2、promise 4/4、corr 2/2、privacy 2/2
- 失败：0
- 边界：fixture 使用 claim-backed 结构化记忆与承诺/纠偏/隐私场景；孤立 fact 的 PPR 采信另有单测覆盖（retrieval: isolated fact without claim is adopted via PPR），不能把本结果当成开放域召回效果证明。

## 2. 实时库只读 8 维快照（writeAttempts=0）
- 原始计数：feedback 0、correction_log 0、calibration_log 0、latency_log 242、state_snapshots 4、tickets 0、audit 5367、eval_runs 4、decisions 274。
- 实测：overall 0.877，measuredCount=2/8。
- 状态/身份稳定：0.8571（state_drift_7d=0.1429）
- 效率/延迟：0.89655（latency_avg_ms=206.9）
- 未测 6 维及原因：accuracy(no_recall_or_brier)、anti_false(no_injection_or_stale)、calibration(no_ece)、proactive(no_proactive_audit)、correction(no_correction_feedback)、autonomy(no_ticket_execution)。
- 说明：overall 只是已测 2 维平均，覆盖不足，不能对外宣称 8 维完整达标。

## 3. 其它对齐能力当前状态
- 自动化测试：99/99 通过（规则门禁、孤立事实召回、统一记忆/运行时桥接适配器、跨会话基线、行为采集隐私/存储/tool.call/file.edit、反馈 Brier/ECE、规则注入与采集钩子端到端集成）。
- 统一记忆只读层：本插件 SQLite + memoir JSON 适配器已实现并有测试；Supermemory/mnemon 仅探测到本地元数据/无可读本地文件，尚未接入运行时只读接口。
- 规则门禁：lib/rules.js 已实现，lib/index.js 已注入 rulesPromptBlock 并暴露 /v3/rules 系列 API；但需重启 DSH 后生效，实时库规则回填未做。
- 行为采集：lib/behavior-capture.js 默认关闭、含事件白名单/脱敏/保留期策略与测试；已接入 turn-stopping（消息摘要/tool.call/file.edit 路径派生）与 pre-step（decision）钩子、持久化 capture_events，并在设置页提供开关与最近 5 条脱敏日志；实时库仍为关闭/0 数据。

## 4. 反馈采集入口（Batch 40 新增）
- 新增 `GET/POST /v3/feedback`：POST 接收 `{decisionId?, outcome(0..1), confidence?, chosen?, note?}`，写入 feedback 表；不传 decisionId 时默认最新决策。
- 决策账本每条记录增加「有用 / 无用·需改进」按钮，点击后写入真实反馈（confidence 取该决策自评）。
- 测试 `feedback: add/list and Brier/ECE become measurable` 通过：写入 2 条反馈后 `feedback_count=2`，`brier_score/ece` 由 null 变为可计算；全套 93/93 通过。
- 这些入口用于后续积累真实反馈，不伪造反馈数据；当前实时库 feedback 仍为 0，直到真实使用点击/调用。

## 5. 下一步补齐指标
- 真实反馈：feedback/correction feedback 入库（目前为 0），生成 Brier/ECE 与纠偏健康数据。
- 主动审计：confidence 触发主动提醒/拦截审计事件，使 proactive 维度可测。
- 工单执行：通过 shadow 到确认白名单的真实 Ticket 执行记录补齐 autonomy。
- 开放域召回：建立真实跨会话用例集，避免仅依赖受控 fixture。

## 6. 提交与远端状态
- 用户确认“确认推送到 GitHub”后，GitHub main 已更新并复核为 `748b8b351545ce1653a7d5128e1f59d99e1fca18`（53 文件）；之后本地提交 `e6db388`、`2e3c0b3` 等仅本地，等待下一次里程碑确认再推 GitHub。
- 用户工作流规则：完整版本主动提交/推送本地 git；对外发布里程碑先停下经用户确认后才可推 GitHub，未确认前绝不推 GitHub。
