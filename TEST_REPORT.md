# TEST_REPORT — Turkey Escape! 本地验证

验证时间：2026-11-28 21:00–21:10 北京时间（CST）。验证工具：Node v24.22.1、
Playwright 缓存的 Chromium（`~/.cache/ms-playwright/chromium-1255/`）无头模式，
经 CDP（WebSocket）驱动；`/opt/meta-chromium/chrome` 因域策略拒绝启动，未使用。
测试脚本在 `/tmp/turkey-test.mjs`、`/tmp/turkey-slide.mjs`、`/tmp/turkey-branch.mjs`
（临时脚本，不在仓库内）。

## 1. 自动化游玩测试（18 项，全通过）

| # | 检查 | 结果 |
|---|---|---|
| 1 | 页面加载，初始状态 title | PASS |
| 2 | canvas 存在 | PASS |
| 3 | 页面零外部请求（全部 resource 以 `file:` 开头） | PASS |
| 4 | 开始 → playing | PASS |
| 5 | 跳跃：火鸡离地（`turkey.jumping === true`） | PASS |
| 6 | 跑动计分：约 3.5 秒后分数 85–135、距离 80–86 m、玉米可拾取 | PASS（多次运行：85/130/135 分，机器人局） |
| 7 | 障碍生成 | PASS |
| 8 | 暂停 → paused | PASS |
| 9 | 暂停时距离冻结（93.90 m → 93.90 m） | PASS |
| 10 | 恢复 → playing | PASS |
| 11 | 下滑：地面状态下滑 `sliding === true`，0.55 秒后自动结束 | PASS |
| 12 | 1 命时撞烤箱 → caught | PASS |
| 13 | 被抓结束屏可见 | PASS |
| 14 | 重开 → playing | PASS |
| 15 | 距离设到 1495 m 后跑满 1500 m → escaped | PASS |
| 16 | 逃脱胜利屏可见 | PASS |
| 17 | 最佳分保存（best > 0） | PASS |
| 18 | 全程零页面异常、零 console.error | PASS |

另做专项验证：下滑穿树枝不扣命（lives 保持 3），站立撞树枝扣命（lives 3→2，
并进入 1.4 秒无敌）；`node --check game/game.js` 通过；`game/` 三文件
grep `http` 为 0 行；4 张截图均为 1020×820 JPEG（每张 84–104 KB，均 ≤256 KiB，
2026-11-28 21:10 重拍；旧 PNG 291,892 / 261,932 / 270,940 / 264,542 字节，
其中 3 张超 kit 的 262,144 上限，已换掉，旧图备份在 /tmp/turkey-shots-backup-20261128/）。

## 2. 发现并修掉的 bug

1. **树枝碰撞盒边缘相接（真 bug，测试发现）**：树枝盒底边 y=412 与站立火鸡盒顶边
   y=412 恰好相等，AABB 判定为无重叠，站立穿过树枝不扣命。修法：树枝下移 6 px
  （`o.y = GROUND_Y - 78`），站立必撞、下滑必过；复测站立扣命、下滑安全。
2. **过障碍 +5 分被覆盖**：`G.score` 每帧由距离重算，`score += 5` 下一帧即丢失。
   修法：改为独立的 `G.bonus` 累加进分数公式。
3. **跳跃时碰撞盒未跟随高度**：`turkeyBox()` 固定用地面 y，跳起后仍按地面判定。
   修法：盒子顶边改为 `tk.y - h`。
4. **农夫初始位置出屏**：`gap = 34 + lives*32` 时 3 命农夫 x=-10，几乎看不见。
   修法：`gap = 20 + lives*18`，3 命时农夫在 x≈46 清晰可见，命越少越逼近。

## 3. 测试中的偶发失败（已定位，非游戏 bug）

- 一次完整运行中“撞烤箱 → 被抓”失败：原因是烤箱生成瞬间火鸡正处于前一次随机
  撞击后的 1.4 秒无敌期内，烤箱从无敌的火鸡身上穿过。属设计的无敌机制，不是 bug。
  修测试为准：生成前等 `jumping === false && invuln <= 0` 再生成；之后连续两次
  运行 18 项全通过。
- 一次“下滑”检查失败：测试在机器人跳跃中途调用下滑，而设计上空中不能下滑。
  修测试为准：等落地再测；专项复测下滑正常。

## 4. 未覆盖 / 局限（诚实记录）

- **没有真人手玩通关整局**：1500 米胜利路径是用 `TurkeyGame.debug.setDistance(1495)`
  测试钩子验证的（钩子只改距离，不改玩法逻辑；正常游玩约需 45–60 秒连续跑酷）。
  机器人（自动跳/滑）连续跑约 3.5 秒、3 命全满、分数正常上涨，可玩性有基本保证，
  但长局手感（后期速度 640 px/s 下的难度）建议提交前真人玩一局确认。
- 音效未做听觉验收：WebAudio 合成调用在无头环境无报错，但人耳未听过；
  代码路径（跳跃/吃玉米/撞击/胜利）均有调用且可静音（M 键）。
- `main.ts` 的 dossier 生成已于 2026-11-28 21:10 换成 kit 的 `vendor/makefun-game.ts`
  的 `buildDossier`（vendor 原样复制，sha256 dc671875…6129；main.ts 按 kit starter
  的 caps：text_max_bytes 163840、截图 max 4 / max_bytes 262144、game 最多 993 文件 /
  48 MiB / 路径 ≤1000 字节）。两次运行 `diff -r` 字节一致，dossier.json 526,881 字节。
- 截图上限以 kit 为准（每张 ≤256 KiB、长边 ≤1280、短边 ≥480 px），见 README。
