# V4 对齐 · 当前交接与验收快照

- 时间：2026-12-23 07:00 +08
- 仓库：`dsh-cognitive-memory`（分支 v3）
- 本地 HEAD：`10fa1c6 test(v4): verify rules prompt and capture hooks end-to-end`
- 工作区状态：干净
- 自动化测试：`node test/test.mjs` → 99/99 通过
- 远端 `main` 最后确认：`9a167be1da7a340822da0040a3473f649737f31c`（Batch 35）

## 本地未推送提交（按时间从旧到新）
```
10fa1c6 test(v4): verify rules prompt and capture hooks end-to-end
6eba4d5 feat(v4): capture tool.call session events in behavior capture
8ea32d5 feat(v4): add sanitized capture event ingestion API
7e3bdc0 feat(v4): add runtime read-only memory adapter bridge
75e6b36 feat(v4): capture decision events when behavior capture is enabled
901eaf0 feat(v4): persist behavior capture events and hook turn-stopping
ed42b0b feat(v4): add feedback API and decision ledger feedback buttons
d982251 test(v4): add acceptance metrics runner and baseline report
0dc76ed feat(v4): add privacy-bounded behavior capture policy and tests
ebf6665 feat(v4): inject durable rules into system prompt and expose rules API
b216d09 feat(v4): add durable rules/action gate and isolated fact recall
d26eea7 feat(v4): add memoir adapter and 20-case cross-session recall baseline
9a7982a feat(v4): add read-only cognitive memory adapter and unified query service
cced583 feat(v3): A-baseline brainmap real-data hover; add unified memory layer design
```
- 推送受阻原因：`gh` token 返回 `401 Bad credentials`；用户的 4 小时授权窗口（23:58 起）已于约 03:58 结束，因此未继续推送。
- 重启条件：用户重新登录 `gh` 并明确确认里程碑后，按本仓库规则先本地 commit 再推送。

## 已完成能力（有测试/只读证据）
1. P1 统一记忆只读接入层：`lib/unified-memory.js` 支持本插件 SQLite、memoir JSON、运行时函数桥接适配器；去重/冲突标记/超时隔离；跨会话 20 条受控基线（正例 18/18、隐私 2/2）。
2. 验收指标：`test/acceptance-metrics.mjs` + `V4_ACCEPTANCE_METRICS_REPORT.md`；实时库只读 8 维实测 2/8（stability 0.8571、efficiency 0.89655；overall 0.877 只代表已测 2 维）。
3. 规则门禁：`lib/rules.js`；`github.push` 需 localCommit + userConfirmed；已注入 `lib/index.js` 的 systemPrompt 规则段（本会话 06:53 提示词已出现“行动规则（必须遵守）”）；新增 `/v3/rules` 系列 API。
4. 反馈入口：`GET/POST /v3/feedback`，决策账本“有用/无用·需改进”按钮；单测证明写入反馈后 Brier/ECE 变为可计算。
5. 高价值行为采集：`lib/behavior-capture.js` 默认关闭、事件白名单、脱敏、meta 白名单、截断、保留期；策略/事件本地持久化；turn-stopping 采集消息摘要 + `tool.call`（callId 去重、每轮最多 20）+ 从文件工具参数派生 `file.edit`（仅路径），pre-step 采集 decision；API `/v3/capture/*`；集成测试验证脱敏入库。
6. 规则/采集端到端集成测试：`plugin integration: rules injected into systemPrompt and capture hooks store sanitized events` 通过。

## 已知缺口 / 未完成（不要当成已完成）
- `file.edit` 目前是从文件类 tool/call 参数派生的路径事件（不采内容），独立文件系统钩子与采集日志 UI 未实现；当前还采消息摘要、decision、tool.call。
- Supermemory / mnemon 只验证了本地数据形态（Supermemory state 仅会话元数据；mnemon 无直接本地文件）；运行时查询函数实际绑定未做，不抓凭据。
- 实时库只读检查：`capture_events` 尚未创建、`rules_v1=0`、`capturePolicy=0`、`feedback=0`（默认关闭/无真实数据）；不能宣称已产生行为采集或反馈效果。
- 实时 8 维只有 2/8 实测；真实 feedback/correction/proactive/ticket 数据仍需用户使用积累。
- DSH 重启/刷新后的 UI 验收（反馈按钮、A 版脑图悬停、规则段、`/v3/capture/*`、`/v3/rules`）仍需用户实机确认。

## 黑盒验收命令
```bash
cd dsh-cognitive-memory   # 仓库根目录
node test/test.mjs        # 98/98 通过
node test/acceptance-metrics.mjs  # 跨会话 20 条基线
```
- 实时库只读检查不要写库；`node v3-live-eval-readonly.mjs`（workspace 根目录）可获取只读 8 维与 raw 计数。
- API 验收前需重启 DSH；`GET /v3/rules`、`GET /v3/capture/policy`、`GET /v3/feedback` 等需由 DSH 鉴权请求访问。

## 下一步优先级
1. 用户重新登录 `gh` 并确认后推送本地 10 个积压提交；
2. DSH 重启后实机验收规则注入、反馈按钮、A 版脑图悬停和采集策略接口；
3. 补 `file.edit` 钩子 / 采集日志 UI；
4. 通过真实使用积累 feedback/correction 数据，再评估 8 维完整度；
5. 等运行时接口可用后绑定 Supermemory / mnemon 查询函数。
