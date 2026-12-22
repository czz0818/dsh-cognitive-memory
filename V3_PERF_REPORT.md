# V3 实时库性能基准（优化前只读快照）

- 最终剪枝后（2026-12-22 21:12，tunnels 14,461、somas 2,436、facts 3,852）：retrieve avg 186.5 / p50 184.2 / p95 203.9ms；projection avg 1.5 / p95 2.9ms；brainmap lod1 avg 5.6 / p95 8.0ms；lod2 avg 9.0 / p95 17.4ms；hypergraph avg 5.3 / p95 6.5ms；somaStats avg 0.3 / p95 0.3ms；writeAttempts=0。均满足预算。

- 更新（2026-12-22 19:56 重启后）：索引已建立，新代码加载后只读基准：retrieve avg 160.8ms / p95 184.8ms，projection p95 5.4ms，brainmap lod1 p95 5.2ms，lod2 p95 13.0ms，hypergraph p95 12.2ms，somaStats p95 4.7ms；tunnels 仍 120,649（prune 未执行，沙箱无法写实时库）。

- 时间：2026-12-22 19:16（Asia/Shanghai）
- 目标库：~/.dsh/storages/cognitive-memory/memory.db（实时库只读连接）
- 方法：用 readOnly:true 的 DatabaseSync + CognitiveStore 原型方法；写方法计数 writeAttempts=0；2 次预热 + 10 次计时；查询“我最近有什么安排”
- 当前运行代码：实时 DSH 加载的早期 v3（Batch 17-19 尚未加载）；库内 tunnels 约 100,347 条，胞体 1,881

## 实时库快照
- somas 1881；tunnels 100347；facts 3477；episodes 3477

## 结果（毫秒）
| 项目 | 平均 | p50 | p95 | max |
|---|---:|---:|---:|---:|
| retrieve(我最近有什么安排) | 728.5 | 549.6 | 1539.9 | 1539.9 |
| getProjectionState | 37.7 | 36.5 | 46.0 | 46.0 |
| getBrainmap lod1 limit60 | 204.3 | 183.9 | 267.6 | 267.6 |
| getBrainmap lod2 limit60 | 512.8 | 452.0 | 879.6 | 879.6 |
| getHypergraph perCluster20 | 522.1 | 453.6 | 842.6 | 842.6 |
| somaStats | 106.8 | 95.3 | 253.7 | 253.7 |

## 判断
- projection state 在 200ms 内通过；retrieve p95 约 1.54s、brainmap lod2 p95 约 0.88s、hypergraph p95 约 0.84s，超过建议预算。
- 主因很可能是实时库尚未加载 Batch 17 的隧道剪枝，tunnels 已增长到 10 万条；PPR 检索和图查询扫描成本高。
- 需重启 DSH 加载 Batch 17-19 后，让睡眠剪枝把 tunnels 压到 ≤40,000（单胞体≤16），再复跑同一基准；若仍超预算，再加缓存/限制扫描范围。
- 该基准为只读查询与简化热连接测试，不代表带浏览器/多请求并发的完整 SLA；真实写路径未触碰（writeAttempts=0）。

## 单次 retrieve 方法耗时剖析（2026-12-22 19:31，只读）
- 单次 retrieve 总耗时 475.1ms，writeAttempts=0。
- 顶层耗时：all(19次) 194.5ms、graphSearch 36ms、listTraits 17.9ms、ftsSearch 15.6ms、vectorSearch 13.6ms、get(12次) 12.3ms、disconfirmingSearch 9.4ms、statePushes 8.8ms、getSetting 6ms、getClaim 5.6ms、topicSearch 0.8ms、evidenceCount 0.7ms。
- pprRecall 原来按 id 取前 12000 条隧道，改为按 weight DESC、id DESC 取（新索引 idx_tunnels_weight 加载后生效），使高权重边优先参与扩散；测试 85/85 通过，实时代码仍待重启加载后复测。
