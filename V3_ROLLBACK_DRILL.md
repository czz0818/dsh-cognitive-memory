# V3 回滚演练与备份校验报告

- 日期：2026-12-22
- 迁移前备份：workspace/v3-backups/cognitive-memory-pre-v3-2026-12-21T15-16-32-762Z.db

## 已完成的验证（只读）
- PRAGMA integrity_check -> **ok**
- 备份含 38 张表，不含任何 v3 表（somas/tunnels/neuromod_state/candidates/tickets/sleep_summaries/notebook 均不存在）
- 备份关键表计数：episodes 2002、facts 2002、claims 3、traits 13、commitments 4
- 说明备份仍是可读取的迁移前旧版本数据，可用于人工回滚。

## 回滚步骤（需用户批准并停止 DSH 后执行）
1. 停止 DSH，备份当前实时库 memory.db（保留现场）。
2. 将 pre-v3 备份复制为 memory.db，并移除残留的 memory.db-wal / memory.db-shm。
3. 将插件代码切回 v2（main 分支/8138f78）或禁用 v3 新路由。
4. 启动 DSH，核验旧表计数与备份一致（episodes 2002/facts 2002/claims 3/traits 13/commitments 4）与页面可用。

## 尚未执行
- 整库回滚演练尚未在运行中的 DSH 上执行（会中断当前会话，需用户明确同意/维护窗口）。
- 已完成的是备份完整性与旧版模式只读核验，不等于实际回滚演练通过。
