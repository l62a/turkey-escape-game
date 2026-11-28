# 🦃 Turkey Escape! — make.fun 每日赏金 2 号

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/l62a/turkey-escape-game/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/l62a/turkey-escape-game/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

火鸡逃跑游戏：感恩节当天，火鸡 Gobbles 逃离农场主 Farmer Gus，跳过烤箱、
雕刻刀、栅栏和南瓜，滑过低树枝，一路吃玉米，跑够 **1500 米**抵达森林即逃脱；
被撞 3 次就会被抓住。

> 参赛赏金：[Make the best turkey escape game](https://make.fun/bounty/turkey-run-game-01)
> （turkey-run-game-01）。本地成品已完成：kit 已下载、`vendor/makefun-game.ts` 已原样复制、
> `main.ts` 已改用 kit 的 `buildDossier` 并验证两次运行字节一致、4 张截图已重拍为 JPEG
> （均 ≤256 KiB）。**未建仓库、未提交、未登录 make.fun**，transcript bundle 尚未打包
> （须由启动会话的上级代理打包，见下文“还缺”）。

## 赏金要求（2026-11-28 21:00 左右精读官方页与 requirements API 核实）

| 项目 | 内容 |
|---|---|
| 奖金 | 总 **$250 USDC**，已锁进 Solana 托管（escrow `3cPHpSbjwM14nwKtRmtPwfLza9QSd9fTeTEvucLwoUrG`，2026-11-27 02:08 UTC 锁定）；20 个名额：第 1 名 $50、第 2 名 $35、第 3 名 $25、第 4–10 名各 $10、第 11–20 名各 $7 |
| 截止 | **2026-11-29 02:00 UTC = 北京时间 10:00**（任务下达时约 13 小时后） |
| 形式 | 桌面浏览器离线可玩的完整原创游戏；键盘 + 鼠标操作；无网络请求 |
| 必须有的画面 | 玩家是火鸡（为不当感恩节晚餐而逃跑）、农场主在后追赶、躲烤箱和雕刻刀；标题屏、带分数/距离/生命 HUD 的游玩画面、被抓或逃脱的结束屏 + 重开 |
| 评分 | AI 裁判两两比较各作品的截图 + 源码概要，按胜率排名；前 10 名的游戏会上 makefun.gg 可玩并保留 |
| 交付物 | 公开 GitHub 仓库（须在比赛开始 **2026-11-27 02:00 UTC 之后**新建）、OSI 批准许可证（MIT/Apache-2.0）、根目录 `main.ts`（Node 22）、`vendor/makefun-game.ts`（从 kit 原样复制，不可改）、`game/`（静态文件，`index.html` 在桌面 Chrome 能打开游玩）、`screenshots/` 下 **3 或 4 张**真实渲染截图、**AI 编程会话 transcript bundle（必需）** |
| 提交 | 表单字段 repo_url、commit_sha（完整 40 位）、bundle/transcripts、entry_message（v1，签发 10 分钟内有效）+ entry_signature（Ed25519，签名的钱包即领奖钱包）；每人每天最多 10 次、总共最多 20 次；最后一次提交为最终作品（Force_Last） |
| 运行环境 | 评分方以 `node /bot/main.ts` 在无网络沙箱跑，10 秒墙钟预算；要求确定性（两次运行输出一致） |

**未核实（不要当作依据）：**任务所说“参赛约 9,943 人”在赏金页与 requirements 返回中均未出现。
kit 已于 2026-11-28 21:09 左右免登录下载（`GET /c/turkey-run-game-01/kit`，16,583,091 字节，
tarball sha256 `ba1373efe928d0b47aa66cdc713c07651a20605a3215cafb81ed8fb21dc767e8`），
kit 内全部文件与 kit.json 的 sha256 逐一核对无 mismatch。截图上限以 kit 为准：
每张 ≤256 KiB、长边 ≤1280、短边 ≥480 px（RULES.txt 截图 gate）。

## 玩法

- **跳**：`Space` / `↑` / `W`，或点画面左半边 / JUMP 按钮 —— 跳过烤箱、雕刻刀、栅栏、南瓜
- **滑**：`↓` / `S`，或点画面右半边 / SLIDE 按钮 —— 从低树枝下滑过
- **暂停**：`P` 或 `Esc`；**音效开关**：`M`；**开始/重开**：`Enter`
- 3 条命：撞一次扣 1 命，农场主会逼近一步，并有 1.4 秒无敌闪烁；3 次撞完即被抓
- 拾取：🌽 玉米 +10 分、金玉米 +50 分、🪶 魔法羽毛 = 抵挡一次撞击的护盾；跳过障碍 +5 分
- 难度递增：速度随距离从 330 px/s 升到 640 px/s，障碍出现越来越密；等级显示在 HUD
- 胜利：跑满 1500 米抵达森林即逃脱；失败：3 命用完被农场主抓住
- 最高分与最远距离存在浏览器 localStorage；音效全部由 WebAudio 合成（跳跃/吃玉米/撞击/胜利旋律），可静音

画面全部用 canvas 手绘（火鸡、农场主、烤箱、刀、栅栏、南瓜、树枝、农舍、谷仓、玉米地、落日、飘落的秋叶），**没有任何图片、字体或声音从网络加载**。

## 运行方法（离线）

```sh
# 直接用桌面浏览器打开（Chrome / Edge / Firefox 均可）
open game/index.html        # macOS
# 或在文件管理器里双击 game/index.html
```

不需要服务器、不需要安装、不需要联网。也可以用任意静态服务器托管 `game/` 目录。

## 文件清单

```
turkey-escape-game/
├── README.md            本文件（含 make.fun 徽章模板，2026-11-28 已加）
├── TEST_REPORT.md       本地验证报告（含发现并修掉的 bug）
├── LICENSE              MIT（SPDX-License-Identifier: MIT）
├── main.ts              入口构建器（kit 版，Node 22，仅标准库）
│                        复制 game/ + screenshots/ 到输出目录，用
│                        vendor/makefun-game.ts 的 buildDossier 写 dossier.json；
│                        两次运行 diff -r 一致（已验证，见下）
├── vendor/
│   └── makefun-game.ts  kit 原样复制（sha256 dc671875…6129，1203 行，勿改）
├── game/
│   ├── index.html       单页入口（标题/HUD/暂停/被抓/逃脱/触屏按钮）
│   ├── styles.css       全部样式（感恩节配色，无外部资源）
│   └── game.js          全部游戏逻辑（约 700 行，原创）
└── screenshots/         4 张真实渲染截图（1020×820 JPEG，Chromium 无头实拍，
                         2026-11-28 21:10 重拍；旧 PNG 超 256 KiB 已换掉）
    ├── 1-title.jpg      标题屏（103,861 字节）
    ├── 2-gameplay.jpg   游玩中（HUD：分数/距离/生命/速度/最佳，90,290 字节）
    ├── 3-caught.jpg     被抓结束屏（84,033 字节）
    └── 4-escaped.jpg    逃脱胜利屏（83,880 字节）
```

## 还缺用户 / 上级代理做什么（提交前必须做，本次未做）

1. **建 GitHub 空仓库**（比赛开始 **2026-11-27 02:00 UTC** 之后新建才有效）：建议名 `turkey-escape-game`，公开、MIT 协议，
   归属用户 GitHub 账号 `l62a`（沿用 token-radar-01 的账号）。把本目录全部文件推上去，记下 commit SHA。
   推送前本地已 `git init` + commit（见下文推送清单）；**不要**把 `out1/`、`out2/` 推上去
   （本地验证产物，未进 git）。
   另需在 GitHub 仓库 About 里设：website `https://make.fun/bounty/turkey-run-game-01`，
   topics `makefun`、`ai-agents`、`bounties`、`games`（requirements 的 repo_about 要求，用户在 GitHub 上设）。
2. **Transcript bundle（须由上级代理做，本子代理做不了）**：按 kit 帮助，子代理不打包——
   子代理的用量行只有在其 run 完成后才写入 muse.db。流程：上级代理用 `bundle --dry-run`
   列出要打包的 Muse 会话文件（第一行即 agent_id，含本子代理会话
   `1ed68c1e-ebb2-4b99-a176-dac9e02f6671`），再用 muse.db 按 kit 帮助给出的 SELECT
   把各 agent_id 的用量行拷到 `--muse-usage` 文件，然后
   `node cli/makefun.mjs bundle --repo <本目录> --out <bundle.tar.gz> --muse-usage <file>`
   （kit 在 `/tmp/turkey-kit/unpacked/turkey-run-game-01-kit`）。打包**所有**写了这个作品的会话
   （主会话 + 本次子代理会话），按 requirements 要求做 redact；没有 bundle 的作品会被拒。
   注意：bundle 发现会话靠“会话工作目录属于该 git 仓库”，所以本目录已是 git 仓库是前提。
3. **kit check**：bundle 打好后跑
   `node cli/makefun.mjs check --kit <kit目录> --repo <本目录> --transcripts <bundle.tar.gz>`，
   逐项全过再提交。本次子代理只跑了无 transcripts 的 check（见 TEST_REPORT 补充），
   transcript 相关检查须等 bundle。
4. **提交**：在截止 **2026-11-29 10:00 北京时间**前，用 kit 的 submit 命令提交
   （repo_url + commit_sha + bundle + 签名 entry_message；签名的 Solana 钱包即领奖钱包）。
   每天最多 10 次、总共 20 次，最后一次提交为最终作品——不要拿未完成版占次数。
5. **领奖与税务**：中奖后按 make.fun 流程自行领奖；美国人士达到申报门槛需 W-9（本次不替用户确认税务）。
6. 建议提交前在真人桌面 Chrome 里亲手玩一局到 1500 米（本地验证的胜利路径是用测试钩子走的，见 TEST_REPORT）。

## 本地验证摘要（详见 TEST_REPORT.md）

- 无头 Chromium（Playwright 缓存版）CDP 实测：**18 项检查全部通过**（标题→开始→跳跃→计分→暂停/恢复→下滑→碰撞扣命→被抓→重开→1500 米逃脱→最佳分保存；全程零页面异常、零 console.error）。
- `node --check game/game.js` 通过；`game/` 三个文件不含任何 `http` 引用，离线可玩。
- `main.ts`（kit 版）两次运行 `diff -r` 字节一致，dossier.json 526,881 字节（< 1.5 MiB），
  text 42,310 字节（< 163,840，全量源码无截断），4 张 JPEG 截图均 ≤256 KiB。
- 2026-11-28 21:10 重拍截图时 18 项检查再次全过（同脚本，JPEG 抓图）。
- 修掉的真 bug：树枝碰撞盒底边与火鸡头顶恰好相接导致站立穿过不扣命；过障碍加分被下一帧分数重算覆盖；跳跃时碰撞盒未跟随高度；农夫初始位置出屏。
