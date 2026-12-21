# V3_REFLECTION

## Batch 1-6（摘要）
- Phase 0 基线/备份/架构/v3 分支；v3 迁移 + neuromod；experience 胞体/隧道/FSRS/PPR/侧抑制/回填；retrieve PPR + 状态调制；actions 候选竞争/Ticket shadow/执行写回；projection 只读 API/SSE + UI v0；测试 67/67。

## Batch 7
- DMN 自发思绪/机会生成/待机重评（只产候选不执行）；睡眠 NREM 重放、相似非保护胞体版本化合并、floor_protected 不合并、身体时钟恢复；因果隧道；测试 69/69。

## Batch 8（P1-T3/T6）
- expressionGate 增强（computeNovelty、LOW_NOVELTY/COOLDOWN/FREQUENCY_BUDGET、timingDelayHintMs）；heartbeat 接入并审计 proactive_sent/blocked；neuromod state_snapshots/recordStateSnapshot/stateDrift；eval 扩展 proactive/timing/state_drift/tickets/somas/sleep/dmn 指标；seed A/B baseline；测试 72/72。

## Batch 9（P1-T5 + 部署演练）
- 完成：projection.js 八脑区固定布局 cx/cy、节点 x/y、attentionFocus；client.js BrainMapLive SVG 脑图（边/节点、焦点高亮、PPR 路径脉冲动画）、回忆预览输入与路径摘要芯片、V3_CSS；测试断言坐标/焦点并 72/72 通过。
- 迁移演练（实时库备份副本，只读核验+副本写入，不碰实时库）：备份 cognitive-memory-pre-v3-2026-12-21T15-16-32-762Z.db；原库 v3 表不存在；init/migrateV3 1.17s；原表 episodes 2001、facts 2001、claims 3、traits 13、commitments 4、evidence_links 818 迁移前后不变；v3 表全部创建且 schema_v3 写入；projection 2ms、brainmap 1ms、retrieve 14ms；backfillSomas(20) 730ms 生成 20；sleepCore 62ms（NREM replay 6/strengthen 50、merge 2、decay 20）。
- 注意：beforeOld 中 somas/tunnels 为 NO_TABLE，afterOld 为 0 属预期新增表，不是旧数据丢失；当前实时 DSH 尚未重启加载 v3；真实页面/SSE 验收仍未做；演练都在副本 memory.db 上，不污染实时库；本轮遵守工作区 API 文件编辑规则。
- 下一步：7h 授权窗口内先上传 P1 里程碑源码到 GitHub（需先检查/清洗源码中本地路径与敏感信息），然后推进 P2/P3；醒来后重启 DSH 做真实验收。
