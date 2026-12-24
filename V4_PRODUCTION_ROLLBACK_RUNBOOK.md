# V4 生产全库回滚 Runbook（需维护窗口）

> 状态：已准备，尚未执行生产覆盖。隔离副本全库回滚演练已通过（test/rollback-drill-readonly.mjs）。生产恢复会替换实时库，必须在用户明确许可的维护窗口执行。

## 变更背景
- 实时库：C:/Users/huawei/.dsh/storages/cognitive-memory/memory.db（52+ 张表；WAL 模式）
- 已有隔离演练：从只读实时库 VACUUM INTO 快照 → 模拟删除 5 条决策 → 恢复新库 → 52 表行数一致、integrity_check=ok、diffTables=[]。
- 注意：插件 /backup JSON 只覆盖 claims/facts/traits/evidence 等子集，不是完整 SQLite 全库备份。生产全库回滚必须使用文件级快照。

## 前置条件
1. 用户明确确认维护窗口（建议停 DSH 或至少停止 cognitive-memory 插件写入）。
2. 记录当前版本：git HEAD、GitHub main sha、测试通过数。
3. 确认磁盘空间 >= 实时库大小 + 快照大小。
4. 不要删除旧库；所有操作保留 .bak 时间戳。

## 步骤（维护窗口内执行）
1. 停止 DSH（确保 SQLite 没有写入；如无法停服务，至少停止 cognitive-memory 插件并等待 WAL checkpoint）。
2. 生成完整快照：
   node -e "const {DatabaseSync}=require('node:sqlite');const db=new DatabaseSync('C:/Users/huawei/.dsh/storages/cognitive-memory/memory.db',{readOnly:true});db.exec('VACUUM INTO \'C:/Users/huawei/.dsh-qqbot/workspace/v3-backups/memory-pre-rollback.db\'');db.close();"
3. 校验快照：
   node -e "const {DatabaseSync}=require('node:sqlite');const db=new DatabaseSync('C:/Users/huawei/.dsh-qqbot/workspace/v3-backups/memory-pre-rollback.db',{readOnly:true});console.log(db.prepare('PRAGMA integrity_check').all());db.close();"
4. 选择恢复快照（必须来自同一维护窗口或更早的可信备份），验证 integrity_check=ok 和目标时间点表计数。
5. 备份当前库文件（memory.db + memory.db-wal + memory.db-shm 如存在）到 v3-backups/memory-before-restore-<timestamp>*。
6. 停止所有 DSH 进程；用快照文件覆盖 memory.db（先复制到临时 .restoring 再原子 rename），删除旧 WAL/SHM（或移动到备份目录）。
7. 启动 DSH；只读核对：PRAGMA integrity_check、关键表计数（somas/facts/claims/decisions/eval_runs/sleep_summaries）、/v3/unified/sources、8 维刷新。
8. 确认旧版/新版可启动、无报错、API / 8 维正常后记录结果与耗时。

## 回滚（如果本次恢复失败）
- 停止 DSH；
- 将第 5 步备份的 memory.db* 放回原位；
- 启动 DSH，核对旧库计数与 integrity_check。

## 验收记录模板
- 维护窗口时间：
- 快照文件与 sha256：
- 恢复前/后关键表计数：
- integrity_check：
- DSH 启动结果：
- 用户确认：
