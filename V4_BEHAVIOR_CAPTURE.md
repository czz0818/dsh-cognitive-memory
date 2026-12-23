# V4 高价值行为采集 · 模块与隐私边界（P1/P2）

- 日期：2026-12-23
- 默认状态：关闭（enabled=false），需要用户显式开启。
- 模块：lib/behavior-capture.js。

## 允许的事件类型
- message.user / message.assistant / decision / tool.call / tool.result / file.edit / commitment / correction / external.learn。
- 未列入类型（例如 screen.raw）一律拒绝。

## 隐私与脱敏
- 默认 redact=true：身份证号、手机号、邮箱、常见 Token/API Key 前缀、password/token/secret 赋值都会被替换为占位符。
- meta 只保留白名单键（tool/path/outcome/source/channel/intent/chosen/tags），其余键丢弃。
- 内容按 maxContentChars 截断（默认 1200，范围 100–20000）。
- filterRetention 按 retentionDays 过滤（默认 30 天，范围 1–365）。

## 当前状态与限制（Batch 42 更新）
- 已完成策略、脱敏、事件白名单、元数据白名单与保留期函数；全套测试 94/94 通过。
- 策略持久化到 settings key `capturePolicy`；事件写入本地 SQLite `capture_events` 表（按需创建），写入时按保留期自动清理，并支持 `purgeCaptureEvents` 手动清理。
- 已接入 DSH `agent/turn-stopping` 钩子：仅当 `captureEnabled()` 且采集策略 `enabled=true` 时，提取本轮最后一条用户消息与助手回复摘要写入 `message.user` / `message.assistant`，经过脱敏/截断/meta 白名单。
- 新增 API：`GET/POST /v3/capture/policy`、`GET /v3/capture/events`、`POST /v3/capture/purge`、`POST /v3/capture/event`（外部/其他钩子注入高价值事件，仍走策略开关/事件白名单/脱敏/meta 白名单/保留期；默认关闭时返回 DISABLED）。
- Batch 43：`pre-step` 在策略 enabled 时采集 `decision` 事件（意图/路由/选择/采信数量、session/channel，不含原始隐私）。
- Batch 46：`agent/turn-stopping` 通过 `extractTurnCaptureEvents(events)` 采集本轮 `tool/call` 会话事件（工具名 + 原始参数摘要，按 callId 去重、每轮最多 20 条，仍经脱敏/截断/保留期）。
- Batch 51：设置页新增“行为采集（默认关闭）”开关卡片，通过 `GET/POST /v3/capture/policy` 读取/保存；开启时默认启用 `message.user/message.assistant/decision/tool.call/file.edit` 五类事件、保留 7 天、单条最长 1200 字符、脱敏开启；关闭后不再新增事件。
- Batch 53：设置页行为采集卡片读取 `/v3/capture/events`，显示最近 5 条已脱敏采集日志（类型 + 摘要截断）；无事件时显示“暂无采集事件”。
- Batch 49：当 tool/call 名称匹配 write/edit/patch/replace/create/delete/file/apply 且参数含 path/file_path/filePath/file 时，额外派生 `file.edit` 事件（仅记录工具名与路径，不记录文件内容；仍经脱敏/白名单）。工具参数若含未覆盖的敏感格式仍需谨慎启用。
- 仍未完成：更细粒度 tool.call/decision/file.edit 等事件钩子、用户可见的采集日志 UI；当前默认关闭，不会自动采集。
- Supermemory / mnemon 探测结论：Supermemory 本地 state.json 仅含会话同步元数据，不是记忆正文；mnemon 未见可直接读取的本地记忆文件。不得抓取凭据或绕过插件鉴权；后续通过其运行时接口只读接入。
