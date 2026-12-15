# UI 风格统一 · 视觉规范与诊断（六关版）

> 基线：`d673973`（`feat: publish HD2D geography learning game`）
> 工作副本：本地分支 `ui/handbook-unify-review`（从 `d673973` 拉出），已用 `git apply` 打入共享补丁
> `/trae/shared/agv2_4b6b35e232a600cc1cae669ff27219564b8a2bb1/handoff/ui/handbook-ui-cumulative.patch`，
> **未改动 main、未提交 Git**（补丁带来 31 项变更，加上本文档共 32 项，全部未 staged）。
> 本文只做诊断与规范，**不含业务代码改动**；所有"改哪里"都写成给开发工程师的施工条目。
> 审查素材：13 张运行截图（1248×631）+ `src/style.css`(1739 行) + `src/ui/*` + `src/game/*` +
> 已交付的《视觉规范_双手册.md》。
>
> 视口推断：截图内容与 `--window-size=1024,518` 的渲染结果一致，1248×631 = 1024×518 CSS × 1.21875
> （即浏览器 125% 缩放）。这一点很关键——**当前截图的"糊"有一半来自 125% 缩放**，见 §2.4。

---

## 0. 结论摘要

1. **当前不是"一套 UI + 若干变体"，而是 8 套并行视觉**：暗色 HUD、像素硬控件、关卡主题面板、手册纸面、
   立绘对话、弹层（访谈/分支/小游戏各一套）、结算页、标题页。它们各自有自己的字号、边框、阴影、动效。
2. **字体是最大断层**：`body` 用系统无衬线（`"Microsoft YaHei", "PingFang SC", "Noto Sans SC"`）13px，
   并关闭了字体平滑（`-webkit-font-smoothing: none`）；像素字体 `--pixel` 只在立绘对话、村庄标题、
   少数弹层标题里出现，且用了 15/17/16/13/11/10 等**非 12 的整数倍**字号 → 同一屏里既有锯齿系统字，
   又有被拉糊的像素字。全书共 **20 档字号、9 档字距**。
3. **颜色失控**：`style.css` 里 **196 个十六进制色值 + 209 处 rgba()**，近黑有 8 套
   （`#080b0c`/`#0b0e0c`/`#0a0f10`/`#101517`/`#141a16`/`#0e1315`/`#161b1e`/`#080c0d`），
   描边灰绿有 10 套（`#3d5148`/`#46564f`/`#3c4c47`/`#3e5049`/`#374a43`/`#34463f`/`#35473f`/`#466055`/`#45554f`/`#5c726c`）。
4. **9-slice 与像素网格没有对齐**：`panel.png`(48×48, slice 12) 被用在 `border:10px`；
   `panel_desert.png`(96×96, slice 20) 被用在 `border:14px`；`iv-panel` 用 slice 14 配 `border:12px`；
   按钮图 `btn.png` 只有 48×20、中心仅 4px 高，被 `fill stretch` 撑到 32–40px 高 → 垂直方向 6–10 倍拉伸。
   唯一完全对齐的是新手册内页（96×96 / slice 24 / border 24）。
5. **场景像素比 UI 像素粗 2 倍以上**：3D 场景渲染到 **270p** 再放大（`rtH = 270*3/pixelScale`），
   在 518 高的窗口里 1 场景像素 ≈ 1.92 CSS px；而 UI 的线、点、图标按 1 CSS px 画。
   世界观是 2px 颗粒、UI 是 1px 颗粒，观感上"UI 浮在画面之上而不是画在画面里"。
6. 本规范把上述收敛为 **1 套 token（28 色 / 3 字号 / 5 动效档 / 12 层级）+ 5 类组件**，
   并给出 P0/P1/P2 施工清单与可机检的验收标准（§9）。

---

## 1. 审查口径

| 项 | 说明 |
|---|---|
| 截图 | `final_l1_map` / `final_l1_workbench` / `final_l1_chapter` / `final_l1_human` / `verify_records_page` / `verify_village` / `verify_npc_first` / `verify_npc_ready` / `verify_game` / `verify_human_entry` / `verify_level2` / `verify_level5` / `verify_level6` |
| 无截图、只按代码审查 | 标题页 `#screen-title`、启动屏 `#boot`、结算页 `#screen-result`、分支弹层 `.branch-*`、其它 4 个小游戏（蒿子面/面塑/收葵花/草方格、渠系配水） |
| 命名核对 | `verify_human_entry.png` 与 `verify_game.png` 像素差仅 2.35%（同一"修口弦"小游戏界面），**并非人文入口屏**；人文页实际以 `final_l1_human.png` 为代表。本文按"实拍内容"归类，不按文件名归类。 |
| 数字来源 | 色值/字号/边框/动效均由 `src/style.css` 统计得出；组件行为以 `src/ui/*.js`、`src/game/*.js` 为准 |

---

## 2. 现状量化盘点

### 2.1 字体与字号

| 维度 | 现状 | 证据 |
|---|---|---|
| 正文字体 | `"Microsoft YaHei", "PingFang SC", "Noto Sans SC", system-ui, sans-serif`，13px | `style.css` L17-23 |
| 字体平滑 | `-webkit-font-smoothing: none`（关掉抗锯齿） | L24 |
| 像素字体 | `var(--pixel)` = `'Fusion Pixel 12px Mono latin'`（12px 设计字号） | L12 |
| 像素字体使用面 | 仅 `.village-top b`(17) / `.interior-top b`(17) / `.village-*-marker .tag`(11-12) / `.vn-name`(15) / `.vn-text`(17) / `.vn-btn`(13) / `.vn-topic`(12) / `.vn-close`(17) / `.ing-detail-hd b`(16) / `.cook-chef b`(11) | L802-839, L1403-1482, L1134, L1162 |
| 本该用像素字却 inherit 的地方 | `.book-tab`(9.5) / `.book-mark span`(10) / `.anchor-label`(10) / `.btn`(12.5) / `.branch-tab`(11) | L1722-1724, L1513-1518, L1676, L63, L1011 |
| 手册正文 | **系统字**，12px / 1.85 | `.book-body` L1566 |
| 字号档位 | **20 档**：9 / 9.5 / 10 / 10.5 / 11 / 11.5 / 12 / 12.5 / 13 / 13.5 / 14 / 15 / 16 / 17 / 18 / 20 / 22 / 24 / 30 / 46 | `grep -o 'font-size: *[0-9.]*px'` |
| 字距档位 | **9 档**：.5 / 1 / 2 / 3 / 4 / 5 / 6 / 10 / 14 px | `grep letter-spacing` |

**断层表现**：同一屏里 `#hud .lv`(15px 系统字)、`.step`(11px 系统字)、`.marker .tag`(10.5px 系统字)、
`.dialog .what`(12.5px 系统字)、`.village-top b`(17px 像素字)、`.vn-text`(17px 像素字) 并存。
系统字在 125% 缩放下必然灰阶模糊，像素字因为 17px≠12×n 也会被重采样 → **两种都是糊的，且糊法不同**。

### 2.2 颜色

| 类别 | 现状 | 建议 |
|---|---|---|
| 十六进制色值 | 196 个 | ≤ 24 个（token 内） |
| rgba() | 209 处 | ≤ 30 处，且只用 token 变量 |
| 近黑 | 8 套（见 §0.3） | 4 套 |
| 描边灰绿 | 10 套 | 2 套 |
| 金色 | `--gold #e8be68` / `--gold-dim #b08a44` / `#f2e6c8` / `#f0dfae` / `#ffe6a6` / `#c49646` / `#e4ba68` / `#d8b46c` / `#cbbd9a` / `#fff3d6` … | 3 套（gold / gold-hi / brass） |
| 纸色 | `#f6eed8`（手册）与 `#f8eed6`（人文册美术） | 统一 `#F6EED8` |
| 关卡强调色 | 6 套 `--accent`：`#d9b26a` `#cfe0d6` `#a8c0a0` `#9fc2cf` `#96d2b2` `#84c2e0`，并各自配一套 `panel_*.png` + `tex_*.png` 面板边框 | 收敛为 1 个 `--c-accent`，只作用于"关卡名色条 + 当前阶段 chip" |

### 2.3 边框、圆角、阴影

| 项 | 现状 | 证据 |
|---|---|---|
| 边框宽度 | **8 档**：1px×75、2px×29、3px×8、4px×2、8px×1、10px×2、12px×1、14px×1、24px×1 | `grep 'border.*px'` |
| 9-slice 边宽 vs slice | `.panel` 10/12、`.stage-panel`(主题) 14/20、`.iv-panel` 12/14、`.btn` 8/8、`.book-frame` 24/24 | L38-45 / L399-405 / L863-864 / L61-62 / L1543-1545 |
| 圆角 | 只有 3 处：`.marker` 50%、`.cook-bowl` 46%、`.knead-ring` 50% | L77 / L1167 / L1202 |
| 阴影 | 三类混用：①硬投影 `0 4px 0 #070a0b` ②模糊投影 `0 6px 26px rgba(0,0,0,.55)` ③发光 `0 0 18px rgba(255,217,122,.55)` / `drop-shadow(0 0 16px …)` | L204-231 / L404 / L99 / L1383 |
| 描边风格 | "粗黑 2px + 内 2px 高光 + 硬投影"（`.card`/`.mini`/`.gnext`）与"1px 细线"（`.branch-tab`/`.study-row`/`.cred`）并存 | L200-231 vs L1010-1013 |

### 2.4 像素网格与缩放

| 层 | 现状数值 | 问题 |
|---|---|---|
| 3D 场景 | `renderer.setPixelRatio(1)`；RT 高 `rtH = round(270*3/pixelScale)`，默认 `pixelScale=3` → **270p**；RT 宽按窗口比例 | 518 高窗口：518/270 = **1.919** CSS px/场景像素；631 高：**2.337**。都不是整数 → 像素块大小在屏幕上不均匀，移动时闪烁 |
| HUD/DOM | 1 CSS px = 1 px 设计 | 比场景细 2 倍以上 |
| UI 像素美术 | 全部 1x 资源，`image-rendering: pixelated` | 在 125% 缩放下 1 资源像素 = 1.25 CSS px → 每个像素宽度在 1~2px 之间跳变 |
| 全屏缩放 | 无统一缩放策略；用户 125% 缩放时整屏走非整数放大 | 像素字、1px 线、9-slice 全部失真 |
| 字体渲染 | `-webkit-font-smoothing: none` | 10–12px 中文失去抗锯齿后笔画粘连；放大看是"脏"而不是"像素风" |

### 2.5 图标

| 现状 | 位置 | 问题 |
|---|---|---|
| 标记点 = CSS 圆 + `clip-path` 菱形 + 发光 | `.marker` / `.marker::after` L75-98 | 唯一的"矢量圆"混在像素世界里；与美术图标不同源 |
| 阶段点 = 8×8 纯色方块 | `#hud .step i` L126-129 | 无描边细节，与图标体系无关 |
| 字符当图标 | `‹` `›`（翻页）、`×`（5 处关闭）、`▸ ▾`（`.manual`）、`▲`、`★☆`、`✓`、`—` | 字形依赖系统字，跨平台不一致 |
| 已有美术图标未用 | `public/art/ui/icon_arrow.png`、`icon_check.png`、`icon_cross.png`、`icon_star.png`、`icon_lock.png` | 资源闲置 |

### 2.6 按钮（8 套并存）

| 类 | 尺寸/样式 | 位置 | 参考截图 |
|---|---|---|---|
| `.btn` | 9-slice `btn.png`，border 8，12.5px | 全局 `dom.js#button` | final_l1_workbench |
| `.btn.primary` | 同上换 `btn_active.png`，字 `#2a1e0c` 700 | 结算页 | — |
| `.book-workbench .btn` | 完全重画：`#e4d3a8` 底 + 2px `#6b5137` 边 + 内 2px 高光 + `0 2px 0` | 手册作业页 | final_l1_workbench |
| `.mini` / `.gnext` / `.orbit-exit` | 2px 墨边 + 内 2px 高光 + 3px 硬投影，字 10.5–11.5 | 取证 HUD | final_l1_map |
| `.vn-btn` | 2px `#3d5148`，字 13px 像素字体 | 对话 | verify_npc_ready |
| `.iv-tab` | 2px 墨边 + 内 2px `#44524c`，字 11.5 | 室内访谈 | — |
| `.book-arrow` / `.book-tab` | 纸色 2px 边 或 整图背景（拉伸） | 手册页脚/页签 | final_l1_workbench |
| `.branch-tab` / `.clay-mode` | 1px 边，无投影，字 11/10.5 | 分支、面塑 | — |

同一枚"继续"按钮，在向导条（`.gnext`）、立绘对话（`.vn-btn`）、手册（`.btn` 重绘）里是三种外观。

### 2.7 两套对话框

| | `.dialog`（向导条） | `.vn-box`（立绘对话） |
|---|---|---|
| 位置/尺寸 | `left:18 bottom:16 width:min(660,100%-400)` | 全宽，`min-height:206`，`padding:16 196 20 34` |
| 背景 | `linear-gradient` + 3px 金左边框 | 渐变 + 2px 金顶边 + `backdrop-filter: blur(7px)` |
| 人名 | 11px 系统字，金底墨字标签 | 15px 像素字，金字 + 2px 阴影 |
| 正文 | 12.5px 系统字 / 1.75 | 17px 像素字 / 1.95 |
| 结论 | 两条完全不同的对话语言，玩家一天内要来回切换 | |

### 2.8 手册（新引入）内部的四处自我冲突

1. **纸面里塞进深色控件**：`.book-workbench .stage-panel .card` 只改了 `background` 和 `border-color`
   （L1642-1649），`box-shadow: inset 0 0 0 2px #54635a, 0 4px 0 #070a0b`（L207）仍然生效 →
   纸页上的卡片带着**墨绿内环 + 近黑硬投影**（`final_l1_workbench` 可见）。
2. **页签被拉伸**：`.book-tab` 58×24，`background-size:100% 100%` 加载的是 **32×96 的竖标签**
   （L1722-1728）→ 横向拉伸 1.8 倍、纵向压缩 4 倍，图标窗变成模糊色块（`final_l1_workbench` 右上角）。
3. **纸页里的深色 chrome**：页码 `#3b2a16` 底 + 金边（`.book-no` L1611-1614）、关闭按钮深棕（L1550-1555）、
   翻页箭头浅纸色（L1604-1608）——三种材质在同一页脚。
4. **滚动条不一致**：`.book-body` 隐藏滚动条（L1566-1567），`.book-workbench` 只写 `overflow-y:auto`
   → 纸页里出现**系统白色滚动条**（`final_l1_workbench` 纸页右缘可见）。

### 2.9 面板与层级

`z-index` 现有 **15 个不同取值**：1、2、3、4、5、6、8、14、20、22、38、48、50、60、90
（其中 1/2/4/5 用于盒内分层，其余 11 个充当层叠层级），无命名、无文档。
关键冲突：`.dialog` **没有 z-index**，`.village-stage` 是 20、`.iv-layer` 48、`.vn-layer` 50；
`body.village-open` 时又把 `.iv-layer/.branch-layer` 抬到 60。层级靠"哪里不对补一个"维护。

### 2.10 动效

**26 种 transition 写法**，时长 0.06 / 0.08 / 0.1 / 0.12 / 0.15 / 0.16 / 0.18 / 0.2 / 0.22 / 0.25 / 0.26 /
0.28 / 0.3 / 0.4s，曲线 `linear` / `ease` / `ease-out` / `cubic-bezier(.2,.8,.2,1)` 混用；
另有 `pulse`（box-shadow 呼吸）、`toolShake`（旋转抖动）、`badge-breathe`（缩放）、`mark-dot-blink`、
`book-flip`（steps(4) 280ms，唯一符合像素规范的动效）。

---

## 3. 逐屏断层

> "断层"= 与统一语言不一致、且玩家能直接感知的差异。归因见 §4。
> 过渡动画与层级是横向项，差异如下表，逐屏只列该屏特有的问题。

### 3.0 横向项：过渡与层级

| 项 | 各屏现状 | 断层 |
|---|---|---|
| 手册抽屉 | `transform .3s cubic-bezier(.2,.8,.2,1)` | 全站最慢的 UI 过渡 |
| 手册翻页 | `steps(4) 280ms` | ✅ 唯一像素化过渡 |
| 访谈弹层 | `evin .18s ease-out`（位移 4px + 淡入） | 与抽屉的"横向滑入"语义不同 |
| 小游戏弹层 | 无入场动画（直接显示） | 与访谈弹层不一致 |
| 立绘对话 | 立绘 `opacity .28s + translateY 22px`、对话框 `.26s` | 唯一"从下往上"的入场 |
| 阶段面板 | 无动画（`goto()` 直接替换） | 阶段切换最频繁却最生硬 |
| Toast | `opacity .2s + translateY 4px` | — |
| 标记点 | `pulse 2.4s ease-in-out`（box-shadow） | 平滑呼吸 vs 像素框架 |
| 层级 | 手册 14、村庄 20、室内 22、访谈 48、分支 50、立绘 50、启动屏 50、小游戏 60、modal 90 | 见 §2.9；村庄/室内打开时 HUD 被整体 `display:none`，层级靠隐藏而非分层 |

### 3.1 `final_l1_map`（关卡主场景 HUD）

| # | 观察 | 断层 |
|---|---|---|
| 1 | 左上 `LV.01 沙进人退` 15px 系统字 + 11.5px 地区行，金色 `#e8be68` | 与右侧手册的 24px 像素字标题不是一套；15px 不是任何倍数 |
| 2 | 顶部阶段导航 6 组：8×8 方块 + 11px 文字，未激活色 `#6d7f79` 对比度低 | 无像素边框，也不像按钮；6 组总宽 482px，右端贴着"数据质量" |
| 3 | "数据质量 —" 82×29 的 1px 细边框盒子，数值 13px | 关键指标用了最小的字号；1px 边与画面其它 2px 边不同 |
| 4 | 点位标记 26px **圆** + 菱形 + 外发光 + 脉冲 | 唯一的圆形 + 唯一的发光动画；标签 10.5px |
| 5 | 底部向导条：660×38，3px 金左边，无边框 | 与立绘对话（206px 高、2px 金顶边）差异过大 |
| 6 | 入口锚点 40×48 图标 + 10px 双行标签（`进村/沙漠村庄`） | 标签字号 10、边框 2px `#6d5527`，与标记标签（10.5px、1px 金边）又是两套 |

### 3.2 `final_l1_workbench`（手册 · 作业页）

| # | 观察 | 断层 |
|---|---|---|
| 1 | 纸页正文 12px 系统字，灰阶模糊 | 与 96×96 像素边框、48px 纸纹不同介面 |
| 2 | 4 张判断卡：纸色底 + 墨绿内环 + 近黑投影 | 硬投影在浅纸上是纯黑块，像贴纸贴歪 |
| 3 | 卡片文字 11.5px，一行 28 字被裁（"我初步怀疑：自然条件主导（干旱、大风、沙源）"） | 行宽没有按纸面宽度约束 |
| 4 | "调查时段 0/6 时段" 与灰色进度条 | 进度条被纸色覆盖成"麻布条"，看不出进度 |
| 5 | 页签"作业/判读"来自 32×96 竖标被压成 58×24 | 图标窗糊成色块；选中态只靠图片本身颜色 |
| 6 | 关闭 `×` 30×30 深棕盒悬在页角，与"研究手册"书签、页签三者叠在同一角 | 三套控件抢同一位置 |
| 7 | 页脚：深棕色码盒 `02 / 03` + 浅色箭头 | 同一页脚两种材质 |
| 8 | 右侧出现系统滚动条 | 纸页里出现浏览器原生控件 |

### 3.3 `final_l1_chapter`（手册 · 章节页）

| # | 观察 | 断层 |
|---|---|---|
| 1 | 插图 112×72 以 224 宽显示（2x，正确） | ✅ 保留 |
| 2 | 标题"风与沙" 17px，正文 12px | 17px 断档 |
| 3 | "环境问题 土地荒漠化 已记录 0 / 10"两列 meta | 字号 10.5，虚线分隔 1px，与 facts 行（11px）不同 |
| 4 | 进度条 6px 高 + 绿色填充 | 与 HUD 的 `.meter`(14px) 又是两种进度条 |
| 5 | 页面 80% 是空白 | 信息密度低，视觉重量压在边框上 |

### 3.4 `final_l1_human`（人文手账 · 封面）

| # | 观察 | 断层 |
|---|---|---|
| 1 | 封面 144×192 居中，1:1 显示 | ✅ 保留（唯一与美术规范完全一致的页面） |
| 2 | "风物与日子" 10px + "人文手账" 22px + "第 1 章 · 村里的声音" 10.5px | 10 / 10.5 / 22 三个断档字号 |
| 3 | 纸面几乎空置，封面上方 100px 空白 | 版心没有建立 |

### 3.5 `verify_records_page`（台账摘录）

| # | 观察 | 断层 |
|---|---|---|
| 1 | 标题 24px（正文层级里最大）| ✅ 方向正确，但只有这一页用了 24px |
| 2 | 数据行 "6.8m ±15%·中"：值 12.5px 粗体、精度 9.5px | 9.5px 读不清 |
| 3 | 分隔虚线 1px `rgba(90,66,40,.4)` | 与章节页 meta 的虚线一致，✅ |

### 3.6 `verify_village`（村庄）

| # | 观察 | 断层 |
|---|---|---|
| 1 | 左上"沙漠村庄" 17px 像素字 + 11px 系统副标 | 像素字 17px → 非 12 倍数，糊 |
| 2 | 6 个 NPC 标记：26px 圆 + 菱形 + 10.5px 标签 | 与主场景一致 ✅，但与像素场景的比例偏细 |
| 3 | 右上关闭 `×` 26×26 深绿 1px 边 | 与手册的 30×30 深棕 2px 边不同 |
| 4 | 无 HUD（`body.village-open` 全部 `display:none`） | 玩家丢失"当前阶段/数据质量"上下文 |

### 3.7 `verify_npc_first` / `verify_npc_ready`（立绘对话）

| # | 观察 | 断层 |
|---|---|---|
| 1 | 立绘 300–318px 高，像素风，金名牌 12px 像素字 | ✅ 方向正确 |
| 2 | 对话框 206px 全宽，2px 金顶边 + `blur(7px)` | 模糊背景与像素风冲突（HD-2D 里模糊只用于景深） |
| 3 | 正文 17px 像素字 / 1.95，行宽 900 | 17px 非整数倍；行宽 900 → 52 字/行，过长 |
| 4 | 右下 `继续 ▶`（`.vn-btn` 13px）+ `[空格]` 提示（10px 1px 边） | 按钮字号 13、提示 10，两套 |
| 5 | 右上 `×` 28×28 | 第三种关闭按钮尺寸 |

### 3.8 `verify_game`（小游戏 · 修口弦；`verify_human_entry` 实为同屏）

| # | 观察 | 断层 |
|---|---|---|
| 1 | 外框 ~890×520，来自 `.panel` 的 `panel.png` 9-slice（border 10 / slice 12），内部再叠 1px `#3d5148` 分隔线（`src/game/branchRunner.js` L50：`h('div','game-box panel')`） | 9-slice 边宽不匹配，角花被压 0.83 倍；与手册的 24/24 不是一套 |
| 2 | 标题 16px 金 + 副 10.5px | 16px 断档 |
| 3 | 正文 11.5px 系统字（关 AA）——看起来像"另一种像素字" | 同一屏标题与正文是两种渲染 |
| 4 | 键帽 `D F J K`：1px 金边 10px 字 | 无键帽美术，纯 CSS |
| 5 | 主按钮"接上这段调子"：金褐实心块，~130×30 | 与 `.btn`/`.vn-btn` 第三套 |
| 6 | 舞台区纯黑，无像素网格、无 2px 内框 | 与场景 270p 的颗粒感断开 |

### 3.9 `verify_level2` / `verify_level5` / `verify_level6`（第 2/5/6 关 HUD）

| # | 观察 | 断层 |
|---|---|---|
| 1 | 顶栏结构与第 1 关一致，但阶段数量不同（第 2/5/6 关 6 项，文案长度差异大） | 阶段 chip 无固定宽度 → 右端对齐随关卡跳动 |
| 2 | 同名元素颜色随关卡变：第 5 关强调色偏青、第 6 关偏蓝，但**纸纹与边框**也换成了 `panel_lake/panel_sea`（96×96 slice 20 → 14px 显示，0.7 倍缩放） | 面板角花被压扁；6 套边框让"同一个游戏"看起来像 6 个游戏 |
| 3 | 底部向导条宽度随文字长短变化不明显，但第 5/6 关字幕更长，容易贴到右缘 | 无最大宽度/断行规则 |

---

## 4. 归因：谁引入的

### 4.1 历史遗留（首版 HUD + 单册手册时代）

| 选择器 / 区块 | 行号 | 说明 |
|---|---|---|
| `:root` 变量、`body` 字体与 `font-smoothing` | L1-26 | 全站字体/底色根源 |
| `.panel`（border 10 / slice 12）、`.btn`（border 8 / 48×20 图） | L37-72 | 9-slice 边宽从未与 slice 对齐 |
| `.marker`（圆 + 发光 + pulse） | L74-106 | HUD 里唯一非像素件 |
| `#hud .topbar/.steps/.cred` | L108-139 | 11–15px 系统字 |
| `.stage-panel` 348px | L141-167 | 固定宽度，手册化后靠 16 条覆盖规则"擦掉" |
| `.dialog` | L169-181 | 第一代对话框 |
| `.card` / `.meter` / `.stat` | L197-249 | 硬投影 + 墨绿内环，手册化后残留 |
| `#screen-title h1` 46px / `.lvcard` 186px | L263-306 | 标题页与像素体系无关 |
| `#boot` / `.toast` / `#screen-result` | L308-349 | 30px / 12.5px / 24px 三个断档 |
| `@media 1100 / 620` | L351-364 | 无设计基准的随手断点 |
| `.orbit-*`（含二次覆盖 `.orbit-exit` L589 与 L764） | L462-609, L742-767 | 同一选择器定义两次，后定义改位置 |
| `.branch-card` 定义两次（L675 竖排卡 / L1022 横排卡） | L674-692, L1022-1030 | **真实冲突**：两套布局合并生效 |
| `.iv-*`（室内访谈） | L852-995 | 940×640 + border 12/slice 14 |
| `.game-box` / `.rhythm-*` / `.cook-*` / `.clay-*` / `.race-*` | L1061-1288 | 每个小游戏自带一套外壳 |
| `.vn-*`（第二代对话） | L1327-1496 | 像素字但非整倍字号 |
| `.checker-*` / `.salina-*` | L1290-1325 | 第 1/2 关专属控件，直接写死在全局 CSS |

### 4.2 新手册引入（本补丁）

| 选择器 / 组件 | 行号 | 评价 |
|---|---|---|
| `.bookcase` / `.book-mark` / `.bookcase-drawer` / `.book-frame` / `.bookcase-spine` | L1498-1556 | ✅ 9-slice 24/24 正确；书签文字 10px 偏小 |
| `.book-paper` / `.book-body` / `.book-kicker` / `.book-p` / `.book-fact` / `.book-quote` / `.book-source` | L1558-1601 | ✅ 纸色体系自洽；字号 9.5–12 偏碎 |
| `.book-foot` / `.book-arrow` / `.book-no` | L1603-1614 | ⚠ 深色页码盒混进纸页 |
| `.book-flip`（steps(4) 280ms） | L1616-1631 | ✅ 唯一符合像素动画规范的实现，应作为全站动效基准 |
| `.book-workbench` 作用域覆盖（16 条） | L1633-1661, L1708-1715 | ⚠ 靠"再写一条更高优先级"来抹掉旧样式，是技术债的显影 |
| `.book-tab`（58×24 拉伸 32×96） | L1717-1731 | ❌ 资源误用 |
| `.entry-anchor` / `.anchor-*` | L1663-1686 | ⚠ 10px 双行标签 + 2px 金边，自成一套 |
| `codex/*` + `bookview.js` + `fieldbook/humanbook` | — | ✅ 页面模型干净，渲染块（p/facts/quote/source/list）语义清楚，可直接被规范约束 |

### 4.3 关卡各自其是

| 选择器 / 组件 | 影响 | 处理建议 |
|---|---|---|
| `body[data-theme="saline|karst|river|lake|sea"]` 的 `--panel-img/--tex-img/--accent`（6 套） | 面板边框 + 卡面纹理 + 强调色三处同时变 | 只保留 `--c-accent`，删除面板/纹理替换 |
| `.iv-panel` 940×640 / border 12 | 访谈弹层与手册/小游戏三套尺寸 | 统一弹层规格 |
| `.game-box` 1080×760 / 1px 边框 | 小游戏外壳 | 统一 976×536 + panel_lg |
| `.cook-side` 300px / `.clay-side` 286px | 两个小游戏侧栏宽度不同 | 统一 288（=288 是 2 的倍数） |
| `.village-top` 17px、`.interior-top` 17px | 场景标题字号 | 24px |
| `.branch-tab` 11px / `.clay-mode` 10.5px / `.cook-dot` 9px | 小游戏内控件 | 12px |
| `.salina-fields` / `.checker-board` | 第 1/2 关专属棋盘/田块 | 保留布局，改 token |

---

## 5. 统一 UI 视觉规范（v1）

### 5.1 设计基准与网格

| 项 | 规定 |
|---|---|
| 逻辑画布 | **1024 × 576**（16:9）。所有尺寸以逻辑 px 书写，不再出现"这个屏写 348、那个屏写 300" |
| UI 网格 | **G = 2 CSS px**。边框、内距、间距、图标尺寸、行高一律取 G 的整数倍：2 / 4 / 6 / 8 / 12 / 16 / 24 / 32 / 48 |
| 场景像素 | **SP = 2 逻辑 px（固定整数）**。`rtH = floor(视口高 / 2)`，`rtW = floor(视口宽 / 2)`，canvas 以 2× 最近邻铺满；奇数像素差用 1px 墨色 letterbox 吃掉 |
| 美术显示倍率 | 只允许 ×1 / ×2 / ×3；禁止 `background-size:X%`、禁止非整数缩放 |
| 圆角 | **0**（UI 全域，含标记点、按钮、弹层） |
| 字体 | UI 全域使用 `Fusion Pixel 12px`（唯一字族），字号只允许 **12 / 24 / 36** |
| 禁用 | `-webkit-font-smoothing:none`、`filter: drop-shadow()` 用于 UI、`box-shadow` 带模糊半径、`backdrop-filter` 用于对话框、字符图标 |

> 缩放策略：整屏不做 `zoom`。用户 100% 缩放时 UI 1:1、场景 2:1；200% 缩放时全部 ×2 仍然整数；
> **125% / 150% 这类缩放下无法保证像素精确，应在启动页提示"建议 100% 或 200% 缩放"，并在检测到
> `devicePixelRatio` 为 1.25/1.5 时只降级（关闭 glow、强制整数字号），不试图补偿。**

### 5.2 调色板（28 token）

| Token | HEX | 用途 | 替代现状 |
|---|---|---|---|
| `--c-shadow` | `#07090A` | 硬投影、1px 最外描边 | `#070a0b` `#06090a` `#080c0d` |
| `--c-void` | `#0B0E0F` | 舞台底、遮罩、标题页底 | `#080b0c` `#0b0e0c` `#0a0f10` `#101517` |
| `--c-ink` | `#12181A` | HUD / 弹层面板底 | `#161b1e` `#0e1315` |
| `--c-ink-2` | `#1B2325` | 控件底、输入框 | `#1a2223` `#171a1c` `#202a2c` |
| `--c-ink-3` | `#27312F` | hover / 选中底 | `#2a302d` `#2c3634` `#3a2c18` |
| `--c-line` | `#3E4F4A` | 内部线（2px） | `#3d5148` `#3c4c47` `#3e5049` `#374a43` `#34463f` `#35473f` |
| `--c-line-2` | `#5C726C` | 外框、分隔（2px） | `#5c726c` `#46564f` `#466055` `#45554f` |
| `--c-text` | `#E6EADE` | 正文 | `#e6eade` `#dbe2d6` `#f0e7cf` |
| `--c-dim` | `#9FB0A8` | 次要文字 | `#9fb0a8` `#b9c6bd` `#c2cdc4` `#d4dccf` |
| `--c-mute` | `#6E827B` | 禁用、未激活阶段 | `#6d7f79` `#7b8c85` `#7f9189` |
| `--c-paper` | `#F6EED8` | 手册纸面 | `#f6eed8` `#f8eed6` |
| `--c-paper-hi` | `#FBF6E4` | 纸面高光、引用底 | `#fbf2d8` `#fcf7e8` |
| `--c-paper-lo` | `#E6D9BE` | 纸面暗部、选中卡 | `#e6d9be` `#e8d8a8` `#e4d3a8` |
| `--c-paper-edge` | `#CBBA98` | 纸边、压印线 | `#cbba98` `#ceba98` |
| `--c-brown` | `#33240F` | 纸上正文 | `#33240f` `#3a2a14` |
| `--c-brown-2` | `#5B452C` | 纸上次级 | `#5b452c` `#6b5137` `#6d4c1e` |
| `--c-brown-3` | `#8A6A44` | 纸上注释、页码 | `#8a6a44` |
| `--c-brown-line` | `#B08A5C` | 纸上分隔线（虚/实） | `#b08a4a` `#8a7a4a` |
| `--c-brass` | `#B08442` | 黄铜、金属边 | `#b08a44` `#846030` |
| `--c-brass-hi` | `#C49646` | 金线、书脊烫印 | `#c49646` `#e4ba68` |
| `--c-gold` | `#E8BE68` | 主强调（暗底） | `--gold` 沿用 |
| `--c-gold-hi` | `#F4D494` | 高光、hover | `#f4d494` `#ffe6a6` `#fff3d6` |
| `--c-good` | `#8CC47F` | 完成、正确、自然线索 | `--good` 沿用 |
| `--c-warn` | `#E0B45C` | 警告 | `--warn` `#e0b45c` `#d8b46c` |
| `--c-bad` | `#D4695A` | 错误、风险 | `--bad` `#c45e48` `#8f3a25` |
| `--c-info` | `#7096A6` | 自然/水文类标签 | `#7fa88a` `#7fa06a` `#9fc4d8` |
| `--c-human` | `#C48A58` | 人文/生计类标签 | `#c79a5a` `#c48a58` |
| `--c-accent` | `var(--c-gold)` | 关卡强调色（仅两处作用面，见下） | 6 套 `--accent` |

> 关卡气质只允许通过 **`--c-accent`**（默认 `var(--c-gold)`）表达，作用面仅限两处：
> ① 关卡名左侧 4×24 色条；② 当前阶段 chip 的 2px 描边。**不再替换面板图与纸纹。**

### 5.3 字号阶梯

| 级别 | 字号/行高 | 字距 | 使用场景 | 旧值映射 |
|---|---|---|---|---|
| Display | 36 / 44 | 8 | 标题页主标题、结算"调查完成" | 46→36、30→24（启动屏） |
| Title | 24 / 34 | 4 | 关卡名、书页 h2/h3、对话框人名、小游戏标题、面板标题 | 15/16/17/18/20/22/24 → 24 |
| Body | 12 / 20 | 1 | 正文、列表、按钮、标签、页码、提示、表格 | 9/9.5/10/10.5/11/11.5/12/12.5/13/13.5/14 → 12 |

- 字距只允许 **0 / 1 / 2 / 4 / 8**（Title 以上才用 4 与 8；Body 用 1）。
- **禁止 0.5px 字距**（半像素必然模糊）。
- 层级只用"颜色 + 字重 + 前置 2px 色条"表达，不再靠 0.5px 的字号差。
- 数字强调：Body 场景内用 24px（数据质量、关键实测值），列表内用 12px 粗体。

### 5.4 9-slice 面板

| 部件 | 资源 | 资源尺寸 | slice | border-width | 备注 |
|---|---|---|---|---|---|
| 小面板 / HUD 卡 | `art/ui/panel.png` | 48×48 | 12 | **12** | 现状 10 → 改 12；`fill` 保留 |
| 大弹层（访谈/小游戏/结算） | `art/ui/panel_lg.png`（新增，72×72） | 72×72 | 24 | **24** | 角花可容纳 2px 细节 |
| 按钮 | `art/ui/btn.png`（重出） | 48×32 | 8 | **8** | 中心 16px 可拉伸；最小高 32（8+16+8） |
| 输入框 | `art/ui/input.png`（新增） | 24×24 | 6 | **6** | 高 32，聚焦 2px gold |
| 手册内页 | `art/book/*/hb_*_page_base.png` | 96×96 | 24 | **24** | ✅ 现状已正确 |
| 纸纹 | `hb_*_paper_tile.png` | 48×48 | — | — | `background-size:48px 48px` |

**硬规则**：`border-width == border-image-slice`，资源 1x，`image-rendering: pixelated`，
`border-image-repeat: stretch` 只允许单向拉伸。
**当前违规**：`.panel` 10/12、`body[data-theme] .stage-panel` 14/20、`.iv-panel` 12/14、`btn.png` 48×20 中心仅 4px。

### 5.5 按钮 / 标签 / 输入

| 类型 | 尺寸 | 样式 |
|---|---|---|
| Primary | 高 32（≥128 宽）/ 高 40（双行） | 底 `--c-gold`，字 `--c-brown` 12px，2px `#7A5A12` 边，底 2px `--c-shadow` 硬投影；hover 底 `--c-gold-hi` 上移 2px；press 下移 2px 去投影 |
| Default | 高 32 | 底 `--c-ink-2`，2px `--c-line-2` 边，字 `--c-text`；hover 边 `--c-gold` |
| Ghost | 高 32，内距 8 | 透明底，2px 透明边；hover 出 2px `--c-line-2` |
| Danger | 高 32 | 底 `--c-bad`，字 `--c-paper` |
| 标签 / chip | 高 24，内距 8 | 未选：`--c-ink-2` + 2px `--c-line`；选中：`--c-gold` 底 + `--c-brown` 字；完成：2px `--c-good` 边 |
| 键帽 | 24×24 | 底 `--c-ink-3`，2px `--c-line-2`，12px `--c-gold-hi`，下缘 2px `--c-shadow` |
| 输入 | 高 32 | `input.png` 9-slice，12px `--c-text`，聚焦 2px `--c-gold` |

统一后：`.btn` / `.mini` / `.gnext` / `.orbit-exit` / `.vn-btn` / `.iv-tab` / `.branch-tab` / `.clay-mode` /
`.book-arrow` / `.book-tab` **十个类合并为 `.btn` 的四个变体**，全部走 `dom.js#button`。

### 5.6 HUD

| 区块 | 规格 |
|---|---|
| 顶栏 | 高 56；`linear-gradient(180deg, rgba(11,14,15,.92), transparent)`；内距 24 |
| 关卡名 | 24/34 `--c-gold`；左侧 4×24 色条用 `--c-accent`；地区行 12/20 `--c-dim`，距上 4 |
| 阶段导航 | chip 96×24，间距 8，从右往左排列；8×8 方块（未到 `--c-line-2`、当前 `--c-gold`、完成 `--c-good`）；总宽固定 616，不随文案伸缩 |
| 数据质量 | 96×32，2px `--c-line-2`，标签 12 `--c-dim`，数值 24 `--c-gold`，右缘 24 |
| 点位标记 | 32×32 像素图标（新增 `icon_marker.png` 三态：默认/已完成/异常），标签 12/20，2px `--c-shadow` 边 + `rgba(11,14,15,.86)` 底；禁用发光与 box-shadow 脉冲，脉冲改为 `steps(2)` 的 32/34px 交替 |
| 入口锚点 | 图标 48×56（2x 显示 24×28 资源），标签 12/20 单行，距图标 2 |
| 向导条 | 576×72，`left:24 bottom:24`；`--c-ink` 92% + 2px `--c-gold` 左边；人名牌 48×20；正文 12/20 最多 2 行；右下句序 `03/12` 12px |

### 5.7 对话框

统一为 `.dlg` 一个组件，两个变体：

| | `.dlg--stage`（立绘对话） | `.dlg--guide`（向导单行） |
|---|---|---|
| 容器 | 全宽 × 200，内距 40（左）/ 24（下）/ 240（右，让开按钮） | 576×72，左 24 底 24 |
| 框 | 顶边 2px `--c-gold`，底 `--c-ink` 96%，**取消 backdrop-filter** | 左边 2px `--c-gold`，底 92% |
| 人名 | 24/34 `--c-gold`，前置 24×24 头像槽（无则留空 24） | 人名牌 48×20（`--c-gold` 底 + `--c-brown` 12px） |
| 正文 | 24/34 `--c-text`，最大宽 600（≈25 字/行），最多 3 行 | 12/20 `--c-text`，最多 2 行 |
| 按钮 | 右下：主 96×32 + 次 96×32，间距 12 | 无 |
| 快捷键提示 | `空格` 键帽 48×24，位于主按钮上方 8 | 无 |
| 选项 | 右侧列宽 320，按钮高 32，间距 8，最多 4 项滚动 | 无 |

### 5.8 手册页

| 区块 | 规格 |
|---|---|
| 抽屉 | 宽 **480** = 书脊 24 + 内页框 24×2 + 纸面 384；进出 180ms `cubic-bezier(.2,.8,.2,1)` |
| 书签 | 32×96 美术原件（×1），竖排 12px（现 10px），未读点 8×8；间距 12 |
| 页签 | 两枚 **72×24 纯 CSS**（删除 32×96 背景图）：未选 `--c-paper-lo` + 2px `--c-paper-edge`；选中 `--c-paper-hi` + 上缘 2px `--c-brass` |
| 版心 | padding 26 / 20 / 16 / 14；正文宽 338（≈28 字/行） |
| 页眉 | kicker 12/20 `--c-brown-3` 字距 2；h3 24/34 `--c-brown`；下缘 2px dashed `--c-brown-line` |
| 正文 | 12/20 `--c-brown`，段距 10，首行缩进 2 字 |
| facts 行 | 24 高，标签 12 `--c-brown-2`，值 12 粗体 `--c-brown`，单位 12 `--c-brown-3`，下缘 2px dotted `--c-brown-line` |
| quote | 左 4px `--c-brass`，底 `--c-paper-hi`，12/20 |
| 页脚 | 高 40，上缘 2px `--c-paper-edge`；`‹ ›` 32×32 纸色按钮；页码 12/20 `--c-brown-3` **去掉深色底盒** |
| 关闭 | 32×32，位于抽屉右上角外侧（`right:-40; top:8`），与页签不同列，2px `--c-shadow` + `--c-gold` × |
| 作业页卡片 | 纸面卡：底 `rgba(251,246,228,.85)`，2px `--c-paper-edge`，**`box-shadow:none`**；选中 `--c-paper-lo` 底 + 2px `--c-brass`；序号 chip 20×20 |
| 滚动 | 全书统一隐藏滚动条（`.book-body` 与 `.book-workbench` 同一规则），页脚上方加 24px 纸色渐隐遮罩提示"还有内容" |

### 5.9 图标规范

| 项 | 规定 |
|---|---|
| 栅格 | 24×24 画布，内容安全区 20×20，1px `#1A1614` 墨边，左上光源 |
| 显示 | 24（正文内）/ 48（工具、锚点、标记 2x）；禁止其它尺寸 |
| 三态 | 同一图标提供 `default / active / done` 三张，不做 CSS 变色 |
| 新增资源 | `icon_marker.png` 三态 32×32、`icon_arrow_down.png`、`icon_dot.png`、`icon_star_full/half/empty.png` 24×24 |
| 复用 | `icon_arrow.png`（翻页）、`icon_check.png`（完成）、`icon_cross.png`（关闭）、`icon_lock.png`（未解锁）、`icon_star.png`（星级） |
| 禁止 | `clip-path` 图形、字符图标（`‹ › × ▸ ▾ ▲ ★ ☆ ✓`）、1px 纯 CSS 方块当图标 |

### 5.10 动效

| Token | 时长 | 曲线 | 用途 |
|---|---|---|---|
| `--t-press` | 80ms | `linear` | 按下位移、键帽反馈 |
| `--t-hover` | 140ms | `steps(2, end)` | hover 状态切换、阶段 chip |
| `--t-panel` | 180ms | `cubic-bezier(.2,.8,.2,1)` | 面板/抽屉/立绘入场 |
| `--t-flip` | 280ms | `steps(4)` | 手册翻页（沿用 `book-flip`，作为全站动效基准） |
| `--t-scene` | 420ms | `cubic-bezier(.2,.8,.2,1)` | 场景切换、结算入场 |

- 禁止：`box-shadow` 过渡、`filter: drop-shadow` 动画、`backdrop-filter` 渐变、任何 >600ms 的 UI 过渡。
- 循环提示动画只允许 `steps(2, end)`，周期 ≥1.2s，且最多 2 个元素同时闪。

### 5.11 层级

| Token | 值 | 层 |
|---|---|---|
| `--z-scene` | 0 | 3D 场景 |
| `--z-marker` | 10 | 点位标记、入口锚点 |
| `--z-hud` | 20 | 顶栏、面板、向导条 |
| `--z-toast` | 30 | Toast、提示气泡 |
| `--z-book` | 40 | 手册抽屉 |
| `--z-village` | 50 | 村庄场景层 |
| `--z-interior` | 52 | 室内场景层 |
| `--z-vn` | 60 | 立绘对话 |
| `--z-modal` | 70 | 分支弹层、访谈弹层、通用 modal |
| `--z-game` | 80 | 小游戏 |
| `--z-boot` | 90 | 启动屏、全屏遮罩 |

现状 15 个取值（1/2/3/4/5/6/8/14/20/22/38/48/50/60/90）全部映射进上表，`.dialog` 补 `--z-hud`。

### 5.12 响应式

| 断点 | 规则 |
|---|---|
| ≥1280 | 设计基准 1024×576 居中；场景 SP=2；手册抽屉 480 |
| 1024–1279 | 同上；面板 348→320；抽屉 480→440；HUD 阶段 chip 96→88 |
| 900–1023 | 手册改浮层（92vw 居中）；阶段导航折叠为"当前项 + 3/6"；向导条 576→calc(100%-48) |
| <900 | 竖屏：场景 16:9 顶部 + UI 底部；小游戏侧栏改底部 40%；对话框内距 40→24 |

只保留 **900 / 1024 / 1280** 三个断点，删除 620 / 720 / 1100。

---

## 6. Before / After 对照

### 6.1 Token 级

| 项 | Before | After |
|---|---|---|
| 字号档位 | 20 档（9–46） | 3 档（12/24/36） |
| 字距档位 | 9 档（.5–14） | 5 档（0/1/2/4/8） |
| 色值 | 196 hex + 209 rgba | 28 token + ≤30 rgba |
| 近黑 | 8 套 | 4 套 |
| 描边灰绿 | 10 套 | 2 套 |
| 关卡强调色 | 6 套 + 6 套面板图 | 1 个 `--c-accent`，2 处作用面 |
| 边框宽度 | 8 档 | 2 档（1px 仅限纸上虚线，其余 2px）+ 9-slice 边宽 |
| 9-slice 对齐 | 4 处不匹配 | 全部 `border == slice` |
| 圆角 | 3 处（marker/bowl/ring） | 0 |
| 阴影 | 硬投影/模糊/发光混用 | 硬投影 + 2px 焦点环，二选一 |
| 按钮样式 | 8 套 | 1 组件 × 4 变体 |
| 关闭按钮 | 5 个类 / 3 种尺寸（26/28/30）/ 4 种边 | 1 类 32×32 |
| 对话框 | 2 套 | 1 组件 × 2 变体 |
| 动效 | 26 种 transition / 14 档时长 | 5 档 token / 3 条曲线 |
| 层级 | 15 个取值 / 11 个层级 | 11 个命名层 |
| 断点 | 4 个（620/720/900/1100，900 重复两次） | 3 个（900/1024/1280） |

### 6.2 组件级

| 组件 | Before | After | 参考截图 |
|---|---|---|---|
| 阶段 chip | 8×8 方块 + 11px 文字，无框，宽随文案 | 96×24 chip，2px 边，固定宽 | final_l1_map |
| 数据质量 | 82×29 1px 盒，数值 13px | 96×32，2px 边，数值 24px | final_l1_map |
| 点位标记 | 26px 圆 + 菱形 + 发光脉冲，标签 10.5 | 32×32 像素图标三态，标签 12，无发光 | final_l1_map |
| 向导条 | 660×38，3px 金左边，12.5px | 576×72，2px 金左边，12/20，人名牌 48×20 | final_l1_map |
| 立绘对话框 | 200 高 + blur + 17px 像素 + 13px 按钮 | 200 高无 blur + 24/34 正文 + 96×32 按钮 | verify_npc_first |
| 手册页签 | 58×24 拉伸 32×96 图，9.5px | 72×24 纯 CSS，12px | final_l1_workbench |
| 手册页码 | 深棕底盒 + 金边 + 10.5px | 无底盒，12px `--c-brown-3` | final_l1_workbench |
| 手册卡片 | 纸色底 + 墨绿内环 + 黑投影 | 纸色底 + 2px 纸边，无投影 | final_l1_workbench |
| 作业进度条 | 麻布色 12px 条，进度不可辨 | 12 高，`--c-brass` 填充 + 24px 数值 | final_l1_workbench |
| 小游戏外壳 | 890×520，`.panel` 10/12 边框，16px 标题 | 976×536，panel_lg 24/24，56 标题栏 + 32 状态栏 + 48 按钮条 | verify_game |
| 村庄标题 | 17px 像素字 + 11px 系统字 | 24/34 + 12/20 | verify_village |

### 6.3 屏级

| 屏 | Before 观感 | After 观感 |
|---|---|---|
| 关卡 HUD | 细线 + 系统字 + 发光圆点，浮在场景上 | 2px 像素框 + 像素字 + 像素标记，与 270p 场景同颗粒 |
| 手册作业页 | 纸页里贴 4 张黑边卡 | 纸页 + 纸卡 + 一条可读进度条 |
| 手册章节页 | 大量留白，17px 标题 | 24px 标题 + 12px 正文 + 2x 插图，版心稳定 |
| 人文封面 | 封面居中 + 三档小字 | 封面 + 24px 书名 + 12px 章节，上与纸边留 24 |
| 台账摘录 | 24px 标题孤例 | 24px 成为书页统一标题级 |
| 村庄 | 像素场景 + 系统字副标 | 像素标题 + 像素标记 + 统一对话框 |
| 立绘对话 | 大字 + 模糊底 + 三种按钮 | 24px 正文 + 实底 + 统一按钮/键帽 |
| 小游戏 | 黑面板 + 系统字 + 实心按钮 | panel_lg 外框 + 标题/状态/动作三段 + 统一按钮 |

---

## 7. 保留 / 改造 / 删除清单

> 优先级：**P0** 统一基础件（先落地，否则后面每屏都要返工）；**P1** 重点屏；**P2** 细节。
> 每项写明文件 / 选择器 / 参考截图。

### 7.1 保留（不改，只纳入规范）

| # | 对象 | 文件 / 选择器 | 理由 |
|---|---|---|---|
| K1 | 手册内页 9-slice | `.book-frame`、`book_frame` 系列（96×96 / slice 24 / border 24） | 唯一完全对齐的资源 |
| K2 | 纸纹平铺 | `.book-paper` 48px 平铺 | 无缝、1:1 |
| K3 | 翻页动画 | `.book-flip` + `@keyframes book-flip-*`（steps(4) 280ms） | 作为全站动效基准 |
| K4 | 手册页面模型 | `src/ui/bookview.js`、`fieldbook.js`、`humanbook.js`、`codex/schema.js` | 数据与渲染分离，块类型清楚 |
| K5 | 双册抽屉结构 | `.bookcase` / `.bookcase-book` / `.bookcase-spine` / `.book-mark` | 结构合理，仅调数值 |
| K6 | 立绘尺寸与压暗逻辑 | `.vn-pt`（318/252/208）、`.vn-pt.dim/.speaking` | 表现正确 |
| K7 | 场景 RT 270p 的低分辨率策略 | `hd2d.js` `rtH` | 方向正确，只改"整数倍" |
| K8 | 3D 场景与美术资源本身 | `public/models`、`public/art/scene`、`public/art/book` | 不在本次范围 |

### 7.2 改造（P0）

| # | 对象 | 文件 / 选择器 | 动作 | 参考截图 |
|---|---|---|---|---|
| P0-1 | Token 层 | `src/style.css` L1-13 `:root` | 建立 28 色 + 3 字号 + 5 动效 + 11 层级变量；全文件十六进制替换为 `var()`（建议新建 `src/ui/tokens.css` 并在 `index.html` 先于 `style.css` 引入） | 全部 |
| P0-2 | 字体栈 | `body` L17-26 | 删除 `-webkit-font-smoothing:none`；`font-family: var(--font-ui)`（= Fusion Pixel 12px + 系统兜底）；`font-size:12px; line-height:20px` | final_l1_workbench |
| P0-3 | 字号收敛 | 全文件 20 档 → 3 档 | 按 §5.3 映射表批量替换；重点：`.book-tab` 9.5→12、`.book-mark span` 10→12、`.marker .tag` 10.5→12、`.anchor-label` 10→12、`.branch-tab` 11→12、`.cook-dot` 9→12 | final_l1_map / final_l1_workbench |
| P0-4 | 9-slice 对齐 | `.panel`(L38)、`body[data-theme] .stage-panel`(L399)、`.iv-panel`(L863)、`.game-box`(L1062) | `.panel` 10→12；主题面板删除边框替换；`.iv-panel`/`.game-box` 改用 `panel_lg.png` 24/24 | final_l1_workbench / verify_game |
| P0-5 | 按钮合并 | `.btn` L59-72、`.mini` L575、`.gnext` L755、`.orbit-exit` L589/764、`.vn-btn` L1441、`.iv-tab` L876、`.branch-tab` L1010、`.clay-mode`、`.book-arrow` L1604 | 合并为 `.btn` + `.btn--primary/--default/--ghost/--danger`，统一 32 高 / 2px 边 / 硬投影；重出 `btn.png` 48×32 slice 8 | final_l1_map / verify_npc_ready |
| P0-6 | 页签重做 | `.book-tab` L1717-1731、`bookview.js` L37 | 删除 `background-image`，改 72×24 纯 CSS；`bookview.js` 去掉 `b.style.backgroundImage` 赋值 | final_l1_workbench |
| P0-7 | 手册卡片去投影 | `.book-workbench .stage-panel .card` L1642-1649 | 增加 `box-shadow:none`；纸面 2px `--c-paper-edge`；选中 `--c-brass` 2px + `--c-paper-lo` | final_l1_workbench |
| P0-8 | 滚动条统一 | `.book-workbench` L1568 | 加 `scrollbar-width:none` + `::-webkit-scrollbar{display:none}`，与 `.book-body` 一致 | final_l1_workbench（可见系统滚动条） |
| P0-9 | 删除重复定义 | `.branch-card` L675 与 L1022；`.orbit-exit` L589 与 L764 | 各保留一处，删掉另一处 | — |
| P0-10 | 关闭按钮统一 | `.branch-close/.game-close`(26)、`.vn-close`(28)、`.iv-close`(30)、`.bookcase-close`(30) | 统一 32×32、2px 边、`icon_cross.png`；`bookcase-close` 移到 `right:-40;top:8` | verify_npc_first / verify_game |
| P0-11 | 图标化 | `.marker`(L75-98)、`#hud .step i`(L126)、`.manual summary::before`、`.book-arrow` 字符 | 用 `icon_marker/icon_arrow/icon_check/icon_cross/icon_star/icon_lock` 替换 CSS 图形与字符 | final_l1_map |
| P0-12 | 动效 token | 全文件 26 处 transition | 归并到 5 档；删除 `pulse`/`toolShake`/`badge-breathe` 的 box-shadow 与旋转动画，改 `steps(2)` | final_l1_map |
| P0-13 | 层级归位 | L253/310/746/792/829/853/1002/1003/1329/1501 等 | 换成 `--z-*`；`.dialog` 补 `--z-hud` | 全部 |
| P0-14 | 场景整数缩放 | `src/engine/hd2d.js` `resize()` L274-288 | `SP=2`：`rtH=floor(h/2)`、`rtW=floor(w/2)`；删除 `270*3/pixelScale` 公式与 `pixelScale` 字段 | final_l1_map |

### 7.3 改造（P1）

| # | 对象 | 文件 / 选择器 | 动作 | 参考截图 |
|---|---|---|---|---|
| P1-1 | 标题页 | `#screen-title` L268-306、`main.js` L39-70 | h1 46→36 / 字距 14→8；`.lvcard` 186→224×136；3×2 网格 gap 16；`.badge` 改像素徽章 48×20；hover 上移 4px + 2px 金边 | 无截图（按代码） |
| P1-2 | HUD 顶栏 | `#hud .topbar` L109-139 | 高 54→56；`.lv` 15→24；`.region` 11.5→12；`.step` 改 96×24 chip；`.cred` 82×29→96×32，数值 13→24，间距 16→8 | final_l1_map / level2 / level5 / level6 |
| P1-3 | 向导条 | `.dialog` L170-181 | 660×38 → 576×72；3px 左金边 → 2px；正文 12.5→12/20；补人名牌 48×20 | final_l1_map |
| P1-4 | 立绘对话 | `.vn-box` L1387-1412、`.vn-actions`、`.vn-key` | 去掉 `backdrop-filter`；正文 17→24/34 且 `max-width:600`；按钮 96×32；键帽 48×24；人名 15→24 | verify_npc_first / verify_npc_ready |
| P1-5 | 手册排版 | `.book-paper` L1559、`.book-body h2/h3` L1574-1575、`.book-foot` L1603、`.book-no` L1611 | 版心 26/20/16/14；h2/h3 → 24/34；正文 12/20；页脚 40；页码去底盒 | final_l1_chapter / final_l1_human / verify_records_page |
| P1-6 | 小游戏外壳 | `.game-box` L1062、`.game-head` L1063-1066、`.rhythm-*` L1078-1103 | 976×536；panel_lg；标题 16→24；状态栏 32；动作条 48；主按钮 160×32 | verify_game |
| P1-7 | 访谈/分支弹层 | `.iv-panel` L857-867、`.branch-panel` L1004 | 与 `.game-box` 同规格（976×536 + panel_lg 24） | — |
| P1-8 | 村庄/室内标题与标记 | `.village-top` L796-804、`.interior-top` L832-837、`.village-*-marker` | 17→24；副标 11→12；标记 26→32；标签 10.5→12 | verify_village |
| P1-9 | 删除关卡主题面板 | `body[data-theme]` 6 组 `--panel-img/--tex-img` L366-439 | 保留 `--c-accent`，删除面板/纹理替换与 `panel_*.png` 在 UI 的使用 | level2 / level5 / level6 |
| P1-10 | 结算页 | `#screen-result` L337-346、`.result-top` L715-723 | h2 24→36；`.part` 1px→2px；`.s` 20→24；`.radar-row` 10→12 | 无截图（按代码） |
| P1-11 | 进度条统一 | `.meter` L239-243、`.book-progress` L1585、`.sf-meter` L1313、`.race-side .bar` L1273 | 统一 12 高、2px 边、`--c-brass` 填充；`.meter .target` 保留 2px | final_l1_workbench |
| P1-12 | 启动屏 | `#boot` L309-322 | 标题 30→24；bar 240×6→320×8 | — |

### 7.4 删除

| # | 对象 | 位置 | 理由 |
|---|---|---|---|
| D1 | `-webkit-font-smoothing: none` | L24 | 制造脏字 |
| D2 | `.marker` 的 `border-radius:50%` / `clip-path` / 发光 / `pulse` | L75-106 | 与像素体系冲突 |
| D3 | 字符图标 `‹ › × ▸ ▾ ▲ ★ ☆ ✓` | `.book-arrow`、5 处 close、`.manual`、`.lvcard`、`.vn-topic` | 跨平台不一致 |
| D4 | 6 套 `panel_*.png` + `tex_*.png` 在 UI 上的使用 | L366-439 | 关卡各自其是的根源 |
| D5 | `.book-tab` 的 `background-image` 拉伸用法 | L1722-1728 | 资源误用 |
| D6 | `.book-no` 深色底盒 | L1611-1614 | 纸页里的深色 chrome |
| D7 | `.dialog` 与 `.vn-box` 二选一（保留 `.dlg` 两变体） | L170-181 / L1387 | 两套对话语言 |
| D8 | `.branch-card` 重复定义中的一套（L675 或 L1022） | 同上 | 真实冲突 |
| D9 | `.orbit-exit` 重复定义（L589 或 L764） | 同上 | 同选择器两处定位 |
| D10 | 断点 620 / 720 / 1100 | L352、L602、L987、L1227、L1261、L1320、L1702 | 收敛为 3 档 |
| D11 | `filter: drop-shadow()` 用于 UI 控件 | `.orbit-tool`、`.vn-pt.speaking`、`.book-cover-art` 等 | 与硬投影体系冲突 |
| D12 | `backdrop-filter: blur(7px)` 于对话框 | L1393 | HD-2D 中模糊只用于景深 |

### 7.5 执行顺序（建议）

1. **P0-1 → P0-2 → P0-3**（token / 字体 / 字号）——一次改动影响全站，先做，后做会反复返工。
2. **P0-4 → P0-5 → P0-6 → P0-10**（9-slice / 按钮 / 页签 / 关闭）——基础件外观到位。
3. **P0-7 → P0-8 → P0-9 → P0-11 → P0-12 → P0-13**（清残留）——把"历史遗留"从视觉上拔掉。
4. **P0-14**（场景整数缩放）——独立，可与上面并行，但必须与美术资源倍率一起验收。
5. **P1-2 → P1-3 → P1-5 → P1-4**（HUD / 向导 / 手册 / 对话）——玩家感知最强的四屏。
6. **P1-6 → P1-7 → P1-8 → P1-9**（弹层 / 小游戏 / 村庄 / 主题面板）。
7. **P1-1 → P1-10 → P1-12**（标题 / 结算 / 启动）。
8. **P1-11 → P2 全部**（进度条与细节）。

---

## 8. 三张关键屏 · After 布局

> 全部按 **1024×576 逻辑画布**书写；数值均为 CSS px，且都是 2 的倍数。
> 坐标为 `[x, y, w, h]`，原点左上。

### 8.1 标题页 / HUD

#### 标题页 `#screen-title`

| 元素 | 位置 / 尺寸 | 规格 |
|---|---|---|
| 背景 | 全屏 | `title_grid.png` cover，`brightness(.42)`（保留）+ veil radial（保留），底色 `--c-void` |
| 主标题"治理者·六地" | `[360, 72, 304, 44]` 居中 | 36/44，字距 8，`--c-gold`，`text-shadow: 0 4px 0 --c-shadow`（无发光） |
| 副标题 | `[212, 124, 600, 20]` | 12/20，字距 4，`--c-dim`："荒漠 · 盐碱 · 石漠 · 河污 · 水华 · 赤潮" |
| 关卡网格 | `[160, 176, 704, 288]` | 3 列 × 2 行，单元 224×136，gap 16 |
| 单元 · 缩略图 | 单元内 `[4, 4, 216, 88]` | 1x 资源 cover，底部 24px 渐隐 |
| 单元 · 编号 | `[12, 96, 80, 20]` | 12/20，字距 2，`--c-brass-hi`："LV.01" |
| 单元 · 标题 | `[12, 116, 200, 34]` | 24/34，`--c-gold` |
| 单元 · 说明 | `[12, 150, 200, 20]` | 12/20，`--c-dim`，单行省略 |
| 星级徽章 | 单元内 `[168, 8, 48, 20]` | 2px `--c-shadow` 边，`--c-ink` 88% 底，`icon_star` 16 + 12px 分数 |
| 页脚 | `[0, 496, 1024, 20]` | 12/20，`--c-mute`，居中 |
| 交互 | — | hover：单元上移 4、外框 2px `--c-gold`；未解锁：整单元 40% 亮度 + `icon_lock` 24 居中 |

#### HUD（关卡内）

| 元素 | 位置 / 尺寸 | 规格 |
|---|---|---|
| 顶栏 | `[0, 0, 1024, 56]` | 渐变 `rgba(11,14,15,.92) → transparent`，内距 24 |
| 关卡色条 | `[24, 16, 4, 24]` | `--c-accent` |
| 关卡名 | `[36, 8, auto, 34]` | 24/34，`--c-gold`："LV.01 沙进人退" |
| 地区行 | `[36, 42, auto, 20]` | 12/20，`--c-dim` |
| 阶段导航 | `[384, 16, 616, 24]` | 6 × 96×24，gap 8；从右往左与数据质量对齐 |
| 阶段 chip 内 | 方块 `[8,8,8,8]` + 文字 | 未到 `--c-line-2` / 当前 `--c-gold` / 完成 `--c-good`；当前 chip 2px 金边 + `--c-ink-2` 底 |
| 数据质量 | `[880, 8, 96, 32]`（右缘 24） | 2px `--c-line-2`；"数据质量" 12 `--c-dim`；数值 24 `--c-gold` 右对齐 |
| 点位标记 | 32×32，锚点居中 | `icon_marker` 三态；标签 32 下方 y+2，12/20，2px `--c-shadow` 边 + `rgba(11,14,15,.86)` |
| 入口锚点 | 48×56 + 标签 | `icon_entry` ×2 显示；标签 12/20 单行 |
| 向导条 | `[24, 480, 576, 72]` | `--c-ink` 92%；2px `--c-gold` 左边；人名牌 `[24,488,48,20]`；正文 `[24,516,528,20]` 12/20，最多 2 行；句序 `[568,548,16,12]` |
| Toast | 居中，宽 auto ≤480，高 40，y=72 | 2px `--c-gold` 边 + 2px `--c-shadow` 硬投影，12/20 |

### 8.2 对话与手册

#### 立绘对话 `.dlg--stage`（全屏层）

| 元素 | 位置 / 尺寸 | 规格 |
|---|---|---|
| 立绘区 | `[34, 0, 956, 376]` | 主立绘 318 高（保留），副立绘 252/208；压暗 `.dim` 保留 |
| 名牌 | 立绘底 `[x, 300, 96, 24]` | 2px `--c-shadow`，`--c-gold` 底，`--c-brown` 12/20 |
| 对话框 | `[0, 376, 1024, 200]` | `--c-ink` 96%，2px `--c-gold` 顶边，**无 blur** |
| 人名 | `[40, 400, auto, 34]` | 24/34，`--c-gold`；前置 24×24 头像槽 |
| 正文 | `[40, 440, 600, 102]` | 24/34，`--c-text`，最多 3 行；`max-width:600` |
| 继续按钮 | `[856, 512, 96, 32]` | Primary（金底墨字） |
| 次按钮 | `[748, 512, 96, 32]` | Default |
| 键帽提示 | `[904, 480, 48, 24]` | "空格"，12/20 |
| 选项列 | `[672, 296, 320, auto]` | 每项 320×32，gap 8，最多 4 项 |
| 关闭 | `[968, 24, 32, 32]` | 2px 边 + `icon_cross` |

#### 手册抽屉

| 元素 | 位置 / 尺寸 | 规格 |
|---|---|---|
| 抽屉 | `[544, 56, 480, 496]`（右侧贴边） | 书脊 24 + 内页框 24×2 + 纸面 384 |
| 书脊 | `[544, 56, 24, 496]` | `hb_*_spine.png` repeat-y 1:1 |
| 纸面 | `[592, 80, 384, 448]` | 纸纹 48 平铺 |
| 页签 | `[792, 80, 72, 24]` + `[868, 80, 72, 24]` | 纯 CSS；选中 `--c-paper-hi` + 上缘 2px `--c-brass` |
| 页眉 kicker | `[618, 104, 332, 20]` | 12/20 `--c-brown-3` 字距 2 |
| 页眉 h3 | `[618, 124, 332, 34]` | 24/34 `--c-brown` |
| 页眉分隔 | `[618, 164, 332, 2]` | dashed `--c-brown-line` |
| 正文 | `[618, 176, 338, auto]` | 12/20 `--c-brown`，段距 10 |
| facts 行 | 高 24 | 标签 12 `--c-brown-2`，值 12 粗，下缘 2px dotted |
| 页脚 | `[592, 488, 384, 40]` | 上缘 2px `--c-paper-edge`；箭头 32×32；页码 12/20 `--c-brown-3` |
| 关闭 | `[984, 64, 32, 32]` | 抽屉右上外侧，2px `--c-shadow` + `icon_cross` |
| 书签 | `[992, 96, 32, 96]`、`[992, 204, 32, 96]` | 美术原件 1:1，竖排 12px，未读点 8×8 |
| 翻页 | 覆盖纸面 | `steps(4)` 4 帧 280ms（保留） |

### 8.3 村庄与小游戏

#### 村庄 `.village-stage`

| 元素 | 位置 / 尺寸 | 规格 |
|---|---|---|
| 标题 | `[24, 24, auto, 34]` | 24/34 `--c-gold`："沙漠村庄" |
| 副标 | `[24, 58, auto, 20]` | 12/20 `#D6C9A8` |
| NPC 标记 | 32×32 + 标签 | 与 HUD 同款；状态角标 16×16 于 `[+22,-10]` |
| 机位控制条 | `[24, 512, 240, 40]` | 2px 边，两个 96×32 Ghost 按钮"左转/右转" |
| 底部对话 | `[0, 376, 1024, 200]` | 与 `.dlg--stage` 同规格 |
| 返回按钮 | `[24, 328, 112, 32]` | Default："回到现场" |
| 关闭 | `[968, 24, 32, 32]` | 统一 |

#### 小游戏 `.game-box`

| 元素 | 位置 / 尺寸 | 规格 |
|---|---|---|
| 外框 | `[24, 20, 976, 536]` | `panel_lg.png` 24/24，内衬 4 `--c-shadow` |
| 标题栏 | `[48, 44, 928, 56]` | 左：标题 24/34 `--c-gold` + 副题 12/20 `--c-dim`（基线对齐，gap 12）；右：关闭 32×32 |
| 标题栏分隔 | `[48, 100, 928, 2]` | `--c-line` |
| 状态栏 | `[48, 110, 928, 32]` | 三组：标签 12 `--c-dim` + 数值 24 `--c-gold`，组距 24；右端说明 12 `--c-dim` |
| 舞台 | `[48, 150, 928, 386]` | `--c-void` 底，2px `--c-line` 内框；canvas 1:1 逻辑像素 |
| 动作条 | `[48, 544, 928, 48]` | 右对齐：主 160×32 + 次 120×32，gap 12；左端状态文案 12 |
| 结果面板 | `[312, 188, 400, 200]` 居中 | 2px 边；标题 24/34；正文 12/20；得分 36/44 |

---

## 9. 验收标准（可机检）

### 9.1 静态检查（改完后在仓库根执行）

| # | 检查 | 通过条件 |
|---|---|---|
| A1 | `grep -oE 'font-size: *[0-9.]+px' src/style.css \| sort -u` | 结果集合 ⊆ {12px, 24px, 36px}（`9.5px` 等一律为 0 处） |
| A2 | `grep -oE 'letter-spacing: *[0-9.]+px' src/style.css \| sort -u` | ⊆ {0,1,2,4,8}，且不含 `.5px` |
| A3 | `grep -c 'font-smoothing' src/style.css` | 0 |
| A4 | `grep -cE '#[0-9a-fA-F]{6}' src/style.css` | 0（十六进制只允许出现在 `src/ui/tokens.css`） |
| A5 | `grep -c 'border-radius' src/style.css` | 0 |
| A6 | `grep -cE 'mp/panel_|mp/tex_' src/style.css` | 0（关卡面板/纹理不再用于 UI） |
| A7 | `grep -c 'backdrop-filter' src/style.css` | 0 |
| A8 | `grep -c 'drop-shadow' src/style.css` | 0（UI 层；3D 内不算） |
| A9 | hover 位移量 | 只允许 −4 / −2 / 0 / +2 |
| A10 | `.branch-card` / `.orbit-exit` 各自定义次数 | 各 1 处 |

### 9.2 运行时检查（DevTools / 自动化）

| # | 断言 | 期望值 |
|---|---|---|
| B1 | `getComputedStyle(document.body).fontFamily` | 以 `"Fusion Pixel 12px"` 开头 |
| B2 | `.book-tab` 的 `backgroundImage` | `none`；`getBoundingClientRect()` = 72×24 |
| B3 | `.book-workbench` 的 `scrollbarWidth` | `none` |
| B4 | `.book-workbench .card` 的 `boxShadow` | `none` |
| B5 | `.panel` 的 `borderTopWidth` 与 `borderImageSlice` | `12px` / `12` |
| B6 | `.iv-panel` / `.game-box` 的 `borderTopWidth` 与 slice | `24px` / `24` |
| B7 | `#stage canvas` 的 `width`/`clientWidth` | 比值恰为 2（±0） |
| B8 | `.marker` 的 `borderRadius` 与 `boxShadow` | `0px` / 仅硬投影或无 |
| B9 | 所有关闭按钮的 `getBoundingClientRect()` | 32×32 |
| B10 | `.dialog` 与 `.vn-box` 的 `zIndex` | 均为 `var(--z-hud)` / `var(--z-vn)`，且无 `auto` |
| B11 | 125% 缩放截图：像素字体笔画边缘灰阶 | 中间灰阶像素占比 < 5%（当前约 30%+） |
| B12 | 每屏截图 | 10–12 个 UI 元素的高度/宽度均为偶数 |

### 9.3 视觉验收（复拍 13 屏）

复拍清单与判定：

| 屏 | 必须满足 |
|---|---|
| final_l1_map | 顶栏无发光圆点；阶段 chip 等宽；向导条 576×72 |
| final_l1_workbench | 页签无拉伸；卡片无黑投影；系统滚动条消失；进度条可读 |
| final_l1_chapter | 标题 24px；插图 2x；页面纵向节奏 20 的倍数 |
| final_l1_human | 书名 24px；封面 1:1；三行文字只用 12/24 |
| verify_records_page | 数值 12 粗体，精度不低于 12px |
| verify_village | 标题 24px；标记 32px；无系统字副标 |
| verify_npc_first | 正文 24/34；无 blur；按钮 96×32 |
| verify_npc_ready | 选项 320×32；键帽 48×24 |
| verify_game | panel_lg 外框；标题 24；动作条 48 高 |
| verify_level2/5/6 | 顶栏结构一致；面板边框不再随关卡换图；仅色条与当前 chip 变色 |

---

## 10. 边界、风险与未覆盖

1. **本文不改业务代码**：所有条目是给开发工程师的施工单；`ui/handbook-unify-review` 分支上只有"补丁入副本"这一件事，未提交。
2. **无截图的三屏**（标题、结算、启动）按代码审查给出建议值，落地前需要一次实拍复核。
3. **`verify_human_entry.png` 与 `verify_game.png` 为同一界面**（像素差 2.35%），人文入口屏未进入本批截图；
   若该屏实际存在，需补拍后再纳入 §3 逐屏表。
4. **125%/150% 缩放无法做到像素精确**：规范选择"100/200% 清晰、其它比例只降级不补偿"，
   并建议在启动屏与 README 提示；这是产品决策，需与玩法/关卡确认。
5. **12px 正文的可读性**需一次可用性验证（尤其是手册长段落与复盘答案）；若不达标，
   P2 引入第二字体（子集化中文无衬线，≤400KB），但**不允许改变字号阶梯**。
6. **删除 6 套关卡面板图**会影响第 2–6 关的"地域气质"，若关卡设计师坚持保留，
   只能在面板**内部纹理**上叠加 ≤8% 色调，不得再替换边框与 9-slice 参数。
7. **`public/art` 多数素材由 `tools/gen_art.py` 生成**：`btn.png`/`panel_lg.png`/`input.png`/图标需同步改生成脚本，
   否则下次生成会被覆盖（先改脚本再出图，见仓库规则）。
