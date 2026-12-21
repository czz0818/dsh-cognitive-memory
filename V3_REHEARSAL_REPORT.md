# V3 迁移演练报告（本地副本）

- 日期：2026-12-21
- 范围：用实时库备份副本验证 v3 migrateV3/初始化/只读投影/检索/回填/睡眠核心，不触碰实时库。
- 备份：cognitive-memory-pre-v3-2026-12-21T15-16-32-762Z.db（integrity_check ok）
- 环境：Node 24 + node:sqlite，插件分支 v3（Batch 9）

## 结果
| 项目 | 结果 |
|---|---|
| 迁移前 v3 表 | 不存在（旧 DSH 未加载 v3） |
| migrateV3/init 耗时 | 1167 ms |
| 旧表数据迁移前后 | episodes 2001→2001, facts 2001→2001, claims 3→3, traits 13→13, commitments 4→4, evidence_links 818→818（不变） |
| v3 新表 | neuromod_state/somas/tunnels/candidates/tickets/sleep_summaries/dmn_logs/state_snapshots 均创建；neuromod_state=1 行，schema_v3 写入 |
| projection state | 2 ms（awake, activeSomas=0, tunnels=0） |
| brainmap | 1 ms（8 脑区，节点/边 0，符合尚无胞体） |
| retrieve | 14 ms |
| backfillSomas(20) | 730 ms，生成 20 个胞体 |
| sleepCore | 62 ms（NREM 回放 6、隧道增强 50、合并 2、衰减 20） |

## 结论与限制
- 在副本上迁移可正常完成，旧数据保持完好；v3 表与基础读写路径可用。
- 尚未在运行中的真实 DSH 进程加载验证（需用户醒来后重启），也尚未做真实浏览器 UI/SSE 验收；不将本次演练等同最终部署验收。
- 备份保留于 v3-backups/，可回滚。
