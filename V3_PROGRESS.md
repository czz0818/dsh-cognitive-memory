# V3_PROGRESS

- 当前阶段：Phase 0 完成；V3-P0 代码/测试完成；V3-P1 代码/测试基本完成（Batch 9 完成脑图/注意力焦点/回忆路径 UI 与迁移演练），待用户醒后重启做真实 DSH 部署验收
- 基线：dsh-cognitive-memory v2.x；测试 72/72 通过
- 实时数据库备份：workspace/v3-backups/cognitive-memory-pre-v3-2026-12-21T15-16-32-762Z.db（integrity_check ok）
- 运行态：实时 DSH 仍是旧版（v3 表不存在、schema_v3=null），尚未重启加载 v3；真实部署验收待用户重启
- GitHub：远端仍是 cba8b9f（v2）；用户已授权 2026-12-21 23:44 ~ 2026-12-22 06:44 里程碑直接上传源码到 czz0818/dsh-cognitive-memory（main, public，不含 DB/备份/密钥/Token）
- Git：分支 v3；Batch 1 9b38728；Batch 2 1250e99；Batch 3 fcb3dfc；Batch 4 eb6510b；Batch 5 77fe672；Batch 6 6c51614；Batch 7 31e706f；Batch 8 c3da39b；Batch 9 提交见下
- 已完成批次：
  - Batch 1-6：Phase 0、v3 迁移/neuromod、experience v0、PPR 融合、actions/ticket shadow、projection API/UI v0。
  - Batch 7：DMN/机会/待机候选、睡眠 NREM/版本化合并/时钟恢复、因果隧道。
  - Batch 8：expressionGate 新奇度/冷却/频率/时机抖动；heartbeat 审计；state_snapshots/stateDrift；eval 扩展；seed A/B；测试 72/72。
  - Batch 9（P1-T5 + 部署演练）：projection.brainmap 增加八脑区布局坐标 cx/cy 与节点 x/y、attentionFocus；client.js 新增 BrainMapLive SVG 脑图（节点/边、注意力焦点高亮、PPR 路径脉冲动画）与回忆预览输入/路径摘要芯片；V3_CSS 动画样式；本地迁移演练（实时库备份副本）通过：init 1.17s、episodes/facts 2001/2001 与 claims/traits/commitments/evidence_links 全部保留、v3 7 张新表创建并写 schema_v3、projection 2ms、brainmap 1ms、retrieve 14ms、backfillSomas(20) 730ms、sleepCore 62ms；测试 72/72。
- 下一步：醒来后重启 DSH 加载 v3 → 按 DEPLOYMENT_ACCEPTANCE 清单做真实部署验收（迁移/旧数据/接口/SSE/页面）；在 7h 授权窗口内将 P1 里程碑源码上传 GitHub（main/public，仅源码/文档/测试）；之后进入 P2（真实遗忘生命周期、纠偏分级、本子/图片库/八脑区发育/分身完善）与 P3。
