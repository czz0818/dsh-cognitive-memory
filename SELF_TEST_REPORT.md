# SELF_TEST_REPORT（自测报告）

- 日期：2026-12-22
- 分支：v3；本地最新提交：见 git log
- 运行命令：node test/test.mjs
- 结果：**85/85 通过**（约 48 秒；均为隔离临时库，不触碰实时库）

## 覆盖范围
- 既有 58 项基线 + V3 新增测试：迁移幂等、neuromod、experience/PPR/侧抑制/floor_protected、检索融合、候选效用/竞争、Ticket shadow/白名单/高风险确认/执行写回、只读投影/SSE 查询、DMN 自发/机会/待机、睡眠 NREM/REM/版本化合并/冲突调和/剪枝、expressionGate 新奇度/冷却/频率/时机、eval/A-B、脑图 LOD/超图/缓存、小模型训练/预测/显著性/意图/冲突接入、8 维评估、遗忘/墓碑/恢复/纠偏分级、本子/资产/自我摘要、自主时间/后果学习/元记忆、集体治理、容量/隧道剪枝。
- 压力冒烟：80 胞体 + 60 隧道；LOD1/2/3 与超图内部耗时断言 < 3000ms（整个用例约 8s，含创建数据）。
- 备份：pre-v3 备份只读 PRAGMA integrity_check=ok，38 张表且不含 v3 表。
- 8 维种子基线：overall 0.819（seed accuracy/anti_false=1.0；其余为默认基线，详见 V3_FINAL_8DIM_REPORT.md）。

## 未覆盖/仍需实机
- 已登录浏览器：API 200、SSE /projection/stream、新 UI 实点（投影/脑图/回忆/本子/资产/V3 洞察/容量）。
- 整库回滚演练（需停服或副本）。
- 真实 2000+ facts 库的 p95 延迟与剪枝后性能；认证后的实时 8 维评估。
- 所有测试使用临时库，不等同于实机验收。
