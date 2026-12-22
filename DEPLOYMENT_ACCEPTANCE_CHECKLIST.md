# DSH 真实部署验收清单（进行中）

- 状态：**进行中**（实时 DSH 已检测到 v3 迁移与运行数据；迁移/测试已通过；API/UI/SSE 认证实点与回滚演练待完成，详见 DEPLOYMENT_ACCEPTANCE.md）
- 目标环境：本机 DSH（http://127.0.0.1:3080），插件数据目录 ~/.dsh/storages/cognitive-memory/
- 最终交付前提：本清单全部通过并由用户确认；本文件执行后产出 `DEPLOYMENT_ACCEPTANCE.md`。

## 0. 部署前备份（必须）
- [ ] 写一份重启前实时库备份到 workspace/v3-backups/，记录 integrity_check=ok；
- [ ] 记录旧库计数：episodes / facts / claims / traits / commitments / evidence_links；
- [ ] 确认备份不进入 Git/GitHub（仅源码/文档/测试上传）。

## 1. 重启加载与迁移
- [ ] 重启/重载 DSH → 加载 v3 分支代码；
- [ ] 只读核验实时库：schema_v3 已写入；表存在：neuromod_state, somas, tunnels, soma_versions, candidates, tickets, sleep_summaries, calibration_log, multimodal_assets, dmn_logs, state_snapshots, notebook, self_time_log, consequences；
- [ ] 旧表计数与备份前一致（不丢数据）；
- [ ] 再次重启一次验证 migrateV3 幂等、无报错。

## 2. 运行时 API 冒烟
- [ ] GET /state、/stats 正常；
- [ ] GET /projection/state、/projection/brainmap?lod=1|2|3、/projection/recall?q=咖啡、/projection/hypergraph、/projection/self 正常；
- [ ] GET /v3/notebook、/v3/assets、/v3/sleep/summaries、/v3/dmn/logs、/v3/forgetting/log、/v3/self/meta、/v3/models/status、/v3/eval/eight 正常；
- [ ] POST /v3/eval 或前端「运行评估」写 eval_runs 正常；
- [ ] 安全门控：Ticket 默认 shadow（/v3/tickets/execute 返回 SHADOW_MODE 且不写 execution Fact），白名单为空时拒绝执行；高风险需 confirmed=true。

## 3. SSE
- [ ] GET /projection/stream 可建立 text/event-stream，约每 5 秒收到 event: projection 数据；
- [ ] 断开后服务端 interval 清理，不影响页面轮询兜底。

## 4. 浏览器实点验收（用户操作/确认）
- [ ] 侧边栏进入插件显示新版 Memory Nebula 界面；
- [ ] 顶栏状态（总开关/自动注入/LLM/醒困睡+胞体隧道数）正常；
- [ ] 实时投影 PROJECTION 面板：四递质/心境/八脑区/本子/资产芯片；
- [ ] 脑图 BRAINMAP：节点/边、注意力焦点、输入线索点「回忆预览」显示 PPR 路径与路径芯片动画；
- [ ] V3 洞察面板：自我元记忆/计数/小模型/超图/「刷新 8 维评估」可运行并显示 8 维条；
- [ ] 原有记忆/画像/治理/设置/功能说明页签可操作，窄屏布局正常。

## 5. 数据安全与不变量
- [ ] floor_protected 胞体/事实不可被忘记或墓碑；
- [ ] /v3/facts/forget 只做墓碑不改物理删除；/facts/purge 已禁用物理删除；
- [ ] 原始 Fact 不物理删除；ticket shadow、白名单、高风险确认生效；
- [ ] 日志/响应不泄露 DB、备份、密钥、Token。

## 6. 性能预算（真实 2000+ facts）
- [ ] 记录 retrieve、projection state、brainmap LOD1/2/3、hypergraph、backfillSomas(30)、sleepCore 耗时；
- [ ] 建议预算：projection/brainmap < 200ms；retrieve < 500ms；backfill(30)/sleep < 2s；UI 不卡死；
- [ ] 记录内存/CPU 无异常飙升。

## 7. 回滚演练
- [ ] 关闭/停用 v3 插件或回退到 main（v2）分支后用备份恢复实时库；
- [ ] 记录回滚命令与耗时，确认旧版可正常启动。

## 8. 验收结论
| 项目 | 结果 | 证据 |
|---|---|---|
| 迁移/旧数据 | 待执行 | |
| API/SSE | 待执行 | |
| 浏览器页面 | 待执行 | |
| 安全不变量 | 待执行 | |
| 性能 | 待执行 | |
| 回滚 | 待执行 | |
| 用户确认 | 待执行 | |

> 在此之前不宣称最终交付完成；GitHub 上传单独需用户明确同意。
