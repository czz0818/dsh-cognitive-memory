# V4 对齐 · 当前交接与验收快照

- 时间：2026-12-23 18:57 +08
- 仓库：`dsh-cognitive-memory`（本地分支 v3）
- 本地最新提交：以 `git log --oneline -1` 为准（此前已推送快照含 `c24c960`；之后 `e6db388`、`2e3c0b3` 仅本地）
- 远端 `main` 已确认：`748b8b351545ce1653a7d5128e1f59d99e1fca18`（2026-12-23 18:54 用户明确确认“确认推送到 GitHub”后推送；53 个文件）
- 自动化测试：`node test/test.mjs` → **100/100 通过**

## Git 说明
- 本地 v3 分支保留完整提交历史；远端 main 通过 GitHub Git Data API 同步了最新源码/测试/文档快照（提交 `748b8b35`）。
- 观察到的本地未推送提交链包括：`9a7982a`、`d26eea7`、`b216d09`、`ebf6665`、`0dc76ed`、`d982251`、`ed42b0b`、`901eaf0`、`75e6b36`、`7e3bdc0`、`8ea32d5`、`6eba4d5`、`10fa1c6`、`257f83b`、`fb1ccb9`、`235e43a`、`9e99a32`、`c24c960`。
- 规则：完整版本主动提交/推送本地 git；**GitHub 推送只在对外发布里程碑、用户明确确认后进行**；本文件后续更新若未确认，不得推 GitHub。

## 已完成能力（有测试/只读证据）
1. P1 统一记忆只读接入层：`lib/unified-memory.js` 支持本插件 SQLite、memoir JSON、运行时函数桥接适配器；去重/冲突标记/超时隔离；跨会话 20 条受控基线（正例 18/18、隐私 2/2）。
2. 验收指标：`test/acceptance-metrics.mjs` + `V4_ACCEPTANCE_METRICS_REPORT.md`；实时库只读 8 维实测 2/8（stability 0.8571、efficiency 0.89655；overall 0.877 只代表已测 2 维）。
3. 规则门禁：`lib/rules.js`；`github.push` 需 localCommit + userConfirmed；含本地 git 主动提交/推送规则与 GitHub 里程碑确认规则；首次加载通过 `ensureWorkflowRules` 落库到 rules_v1（已撤销不重加）；已注入 `lib/index.js` systemPrompt 规则段（本会话提示词已出现“行动规则（必须遵守）”）；新增 `/v3/rules` API。
4. 反馈入口：`GET/POST /v3/feedback`，决策账本“有用/无用·需改进”按钮；单测证明写入反馈后 Brier/ECE 变为可计算。
5. 高价值行为采集：`lib/behavior-capture.js` 默认关闭、事件白名单、脱敏、meta 白名单、截断、保留期；策略/事件本地持久化；turn-stopping 采集消息摘要 + `tool.call`（callId 去重、每轮最多 20）+ 文件工具参数派生 `file.edit`（仅路径），pre-step 采集 decision；settings 页有行为采集开关卡片与最近 5 条脱敏采集日志；API `/v3/capture/*`；集成测试验证脱敏入库。
6. 端到端集成测试：验证 systemPrompt 注入规则段、recordRule 自定义规则可见、turn-stopping 采集脱敏事件写入 `capture_events`。

## 已验证的实时/环境事实
- 实时库只读检查（上次）：`capture_events` 尚未创建、`rules_v1=0`、`capturePolicy=0`、`feedback=0`、`pruneAudit=23`；说明行为采集/反馈默认关闭且没有真实数据。
- 实时 HTTP API 只读探测（无登录态）：`/api/cognitive-memory/state`、`/v3/rules`、`/v3/capture/policy`、`/v3/self/meta` 均返回 401 unauthorized；需要用户浏览器登录态或重启后的鉴权访问来验收。
- gh CLI 已恢复：`gh auth status` 显示 czz0818 登录正常（keyring）；推送 `748b8b35` 已通过远端提交 sha 复核。

## 已知缺口 / 未完成（不要当成已完成）
- DSH 重启/刷新后的 UI 验收仍需用户实机确认：反馈按钮、A 版脑图悬停、规则段、行为采集开关、`/v3/capture/*`、`/v3/rules`。
- 实时 8 维只有 2/8 实测；真实 feedback/correction/proactive/ticket 数据仍需用户使用积累。
- Supermemory / mnemon 只验证了本地数据形态（Supermemory state 仅会话元数据；mnemon 无直接本地文件）；运行时查询函数实际绑定未做，不抓凭据。
- 行为采集目前采消息摘要、decision、tool.call 与派生的 file.edit 路径；没有独立 OS 级文件监视、没有采集日志 UI；原始 tool arguments 中未覆盖的敏感格式需谨慎。

## 黑盒验收命令
```bash
cd dsh-cognitive-memory   # 仓库根目录
node test/test.mjs        # 100/100 通过
node test/acceptance-metrics.mjs  # 跨会话 20 条基线
```
- 实时库只读检查不要写库；workspace 根目录的 `v3-live-eval-readonly.mjs` 可获取只读 8 维与 raw 计数（如有）。
- 浏览器访问 DSH 插件 UI 后检查设置页行为采集开关、决策账本反馈按钮、脑图悬停；API 验收需登录态。

## 下一步优先级
1. 用户重启/刷新 DSH 后实机验收规则注入、反馈按钮、A 版脑图悬停、行为采集开关与 `/v3/capture/*`、`/v3/rules`；
2. 通过真实使用积累 feedback/correction 数据，再评估 8 维完整度；
3. 等运行时接口可用后绑定 Supermemory / mnemon 查询函数；
4. 若继续改代码，保持本地 commit；到下一对外发布里程碑先向用户确认后再推 GitHub。
