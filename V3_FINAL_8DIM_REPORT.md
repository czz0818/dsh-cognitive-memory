# V3 最终 8 维评估报告（种子基线版）

- 2026-12-22 21:12 剪枝后实时只读快照：overall 0.838（2/8 实测：stability 0.7624、efficiency 0.9131；state_drift_7d 0.2376、latency_avg_ms 173.8）；其余 6 维为 null。

- 生成日期：2026-12-22
- 来源：lib/seed-suite.js -> runSeedSuite()（临时隔离库，不触碰实时库）
- 状态：**种子基线**；已改为“缺失指标 = null，不编造默认分”；实时 8 维需认证后调用 GET /v3/eval/eight 或页面“刷新 8 维评估”。

## 结果
- measuredCount：2 / 8；overall：1.0（仅对 2 个实测维度平均，不代表全 8 维）
- 已测：
  - accuracy 记忆准确/召回：1.0（seed recall=1）
  - anti_false 防污染/假阳性：1.0（false_injection_rate=0, stale_contamination_rate=0）
- 未测（score=null，等待实时数据）：
  - calibration：no_ece
  - proactive：no_proactive_audit
  - correction：no_correction_feedback
  - stability：no_state_snapshot_drift
  - efficiency：no_latency_metric
  - autonomy：no_ticket_execution

## 种子细节
- suite 4：recall 1、false_injection_rate 0、stale_contamination_rate 0、avg_adopted 2.25
- dqa_recall 1、smr_recall 1、promise_recall 1、promise_missed 0、variant_consistency 1
- A/B：baseline_false_injection_rate 0、gate_false_injection_rate 0、false_injection_reduction 0；baseline_recall 1、gate_recall 1
- 说明：seed A/B 当前无差异，因为种子组聊场景无私有记忆可注入；需要更多真实场景构造 A/B。

## 修正说明
- 之前报告 overall 0.819 把 6 个缺失维度填成 0.7–0.8 默认分，可能高估完整度；现已修正为缺失=null，overall 仅统计实测维度。
- 重启加载后应使用已登录页面复测，并记录 8 维实际分；尚未完成实时 8 维验收。

## 实时库只读 8 维快照（2026-12-22 19:44，writeAttempts=0）
- 数据基础：feedback 0、correction_log 0、calibration_log 0、latency_log 215、state_snapshots 2、tickets 0、audit 4510、eval_runs 4、decisions 251。
- computeMetrics 只读结果：decision_count_recent 251、feedback_count 0、brier/ece null、correction_accept_rate/false_rate null、proactive_block_rate/timing_delay_avg_ms null、state_drift_7d 0.2523、latency_avg_ms 149.3、ticket_success_rate null。
- evaluateEightDimensions：overall 0.837（仅 2/8 实测）、measuredCount 2：
  - stability 0.7477（state_drift_7d=0.2523，略高于 0.25 警报线，需关注）
  - efficiency 0.92535（latency_avg_ms=149.3）
  - accuracy / anti_false / calibration / proactive / correction / autonomy = null（缺少对应实时数据或反馈）
- 结论：实时库评估只依赖已有数据，没有补默认分；要补齐 8 维，需真实反馈、主动心跳审计、纠偏反馈、工单执行与实时检索 recall 评测。

