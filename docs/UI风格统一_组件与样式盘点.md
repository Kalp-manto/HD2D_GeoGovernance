# UI 风格统一 · 组件与样式盘点

> 范围：基线 `d673973` + 共享补丁 `handbook-ui-cumulative.patch`（已应用到工作副本，未提交）。
> 产出：本文档。**未修改任何业务代码**，未执行 `git commit`。
> 工作分支：`trae/agent-24e307e7dd4ad777`（`main` 未改动）。

---

## 0. 结论摘要

1. **样式只有一个文件**：`src/style.css` 共 1739 行 / 88.5 KB（构建后 72.79 KB），承担 402 个 class 选择器、345 处十六进制色值、209 处 `rgba()`、19 档字号、36 处 `font-family`。它同时负责基础件、关卡主题、8 个小游戏皮肤与三个独立场景层，已经超出单文件可维护的边界。
2. **补丁把「作业台」从右侧浮层搬进了书页，但 CSS 与命名没有跟着收敛**：`.stage-panel` 仍保留 `position:absolute; right:16px; top:62px; width:348px`，靠 `.book-workbench .stage-panel`（`src/style.css:1634`）和 `body[data-theme] .book-workbench .stage-panel`（`src/style.css:1709`）两层覆盖强行"复位"。同一个组件现在有 **4 层覆盖链**，任何一处漏写就会把纸面撑回浮层。
3. **旧体系有大量样式残留，而新体系又有活引用**：
   - 已删但样式残留：`.iv-*`（除 `.iv-layer`）、`.manual*`、`.ops-grid/.op-btn/.op-result`、`.bag-*/.bp-*/.bc-*`、`.vn-chip*`、`.kbd`、`.stage-panel.min`、`marker.wrong`，以及旧 2D 揉面游戏的 `.knead-*/.roll-*/.cut-*/.boil-*` 一整套。
   - **旧选择器仍在被新代码使用的**：`.branch-card`。它有两份定义（`675` 与 `1022`），后一份来自已删除的 `branchHub.js`，带 `display:flex`，会把「成因分支 / 治理路线」卡片的 `.bh/.bd/.bw` 三个块级子元素压成一行。这是当前可直接观察到的样式冲突。
4. **层级靠 z-index 数字硬撑**：现网 z-index 取值 `14 / 20 / 22 / 38 / 48 / 50 / 50 / 60 / 90 / 50(boot)`，且 `.branch-layer { z-index: 50 }` 与 `body.village-open #hud .branch-layer { z-index: 60 }` 并存；后者作用的 `#hud` 作用域对访谈层已经失效（访谈层 `document.body.appendChild`，见 `src/game/interview.js:558`）。
5. **存在一批"样式缺位"与"样式越界"**：`.vn-note`（`src/game/interview.js:396`）、`.dough3d-host`（`src/games/dough3d.js:10`）、`.slider-wrap` 基类均无规则；反过来 `body.village-open #hud .toast { display:none !important }`（`src/style.css:808`）会把村庄内的线索提示吞掉。
6. **建议路线**：先做 tokens + 面板/按钮/标签三个基础件（P0，纯 CSS，收益最大、风险可控），再逐屏换皮（P1），最后删旧（P2）。**P0/P1 阶段不改 DOM 结构与模块接口**，只换 class 与样式，这样 6 关流程、旧存档、预览服务都不受影响。

---

## 1. 基线与验证环境

| 项 | 值 |
| --- | --- |
| 代码基线 | `d673973 feat: publish HD2D geography learning game` |
| 共享补丁 | `/trae/shared/…/handoff/ui/handbook-ui-cumulative.patch`（69 文件，+3006 / −920） |
| 应用方式 | `git apply`（`--check` 通过；仅 7 行尾随空格告警） |
| 工作分支 | `trae/agent-24e307e7dd4ad777` |
| 提交状态 | 未提交；`main` 与 `origin/main` 未改动 |
| 构建验证 | `npm ci` + `npm run build` 通过：`dist/assets/index-*.css 72.79 kB`、`index-*.js 876.89 kB`（单 chunk 体积告警为既有问题） |
| 截图 | 13 张（`final_l1_*` 4 张、`verify_*` 9 张），覆盖标题/关卡、取证、作业台、书页、人文手账、村庄、立绘对话、口弦小游戏 |

补丁带来的结构性变化（本文档的讨论前提）：

- 删除 `src/game/handbook.js`（`.hb-*` 手册）、`src/game/branchHub.js`（`.branch-layer` + 行囊面板）；
- 新增 `src/codex/*`、`src/ui/bookcase.js`、`src/ui/bookview.js`、`src/game/fieldbook.js`、`src/game/humanbook.js`、`src/game/anchors.js`、`src/game/branchRunner.js`、`src/game/npcState.js`、`src/game/npcVoice.js`；
- `src/style.css` 增补约 512 行（书柜/书页/入口锚点/立绘对话）；`.hb-*` 与 `.panel-toggle` 已随补丁删除，**无残留**（已 grep 确认）。

---

## 2. UI 表面清单

### 2.0 全局容器与层级总图

`index.html` 只提供 5 个容器，其余一切由 JS 运行时挂载：

```text
index.html
└── #app                    position:fixed; inset:0
    ├── #stage               Three.js canvas（无 z-index）
    ├── #markers             inset:0; pointer-events:none  → .marker / .entry-anchor
    ├── .village-stage       z-index:20   （villageHub 用 insertBefore 插到 #hud 之前）
    ├── .interior-stage      z-index:22   （interiorHub 同上）
    ├── #hud                 inset:0; pointer-events:none
    │   ├── .topbar / .dialog / .toast          （无 z-index，DOM 顺序）
    │   ├── .orbit-layer                        （取证时 append，无 z-index）
    │   ├── .guide                              z-index:38
    │   └── .bookcase                           z-index:14
    ├── #overlay             inset:0; pointer-events:none
    │   ├── .screen（#screen-title / #screen-result）      无 z-index
    │   ├── .modal-wrap                         z-index:90
    │   └── .game-layer                         z-index:60
    └── #boot                z-index:50（.hide 后 opacity:0）
```

**唯一脱离 `#app` 的层**：访谈立绘层 `.iv-layer.vn-layer`，挂在 `document.body`（`src/game/interview.js:558`），因此天然压在所有 `#app` 内容之上，`z-index:50` 实际只是层内排序。

| z-index | 选择器 | 位置 | 说明 |
| --- | --- | --- | --- |
| 14 | `.bookcase` | `src/style.css:1501` | 书签 + 抽屉，位于 `#hud` 内 |
| 20 | `.village-stage` | `791` | 独立村庄场景 |
| 22 | `.interior-stage` | `829` | 室内场景 |
| 38 | `.guide` | `746` | 虎子引导条 |
| 48 | `.iv-layer` | `853` | 旧访谈面板基类（现仅作 `.vn-layer` 基类） |
| 50 | `.iv-layer.vn-layer` | `1329` | 立绘对话层 |
| 50 | `.branch-layer` | `1002` | 已删模块遗留（当前无使用者） |
| 50 | `#boot` | `310` | 启动屏 |
| 60 | `.game-layer` | `1003` | 小游戏外壳 |
| 60 | `body.village-open #hud .iv-layer/.branch-layer` | `811-812` | **失效规则**（这两个层已不在 `#hud` 内） |
| 90 | `.modal-wrap` | `253` | 通用弹窗（`dom.js modal()`） |
| 2–8 | `.vn-shade/.vn-portraits/.vn-box/.vn-actions/.vn-close` | `1338-1478` | 对话层内部堆叠 |
| 2–6 | `.cook-chef/.cook-bowl-chips/.kitchen3d-host/.cut-guides` 等 | `1115-1222` | 小游戏内部堆叠 |
| 3 | `.village-top/.interior-top/.orbit-*` 内部 | `797/833` | 场景内文字层 |

结论：**层级不是由"层"定义的，而是由"DOM 父节点 + 局部数字"共同决定**。因此同一个 50 在不同父节点下含义完全不同，这是 P0 需要先立规则的地方。

---

### 2.1 标题页与启动屏

| 项 | 内容 |
| --- | --- |
| DOM 入口 | `src/main.js:33-72`（`showTitle()`）生成 `#screen-title.screen`，插入 `#overlay`；启动屏为 `index.html:16-22` 静态节点 |
| CSS | `.screen`(264)、`#screen-title`(268)、`.bg/.veil/.head/h1/.sub/.levels`(272-290)、`.lvcard*`(291-306)、`#screen-title .foot`(306)、`#boot/.boot-*`(309-322) |
| z-index | `#boot:50`；`#screen-title` 无（`#overlay` 内 DOM 顺序） |
| 主题 | **不设置** `data-theme`，始终用基础 token；`body[data-theme] .lvcard`(428) 只在关卡内生效 |
| 复用件 | `h()`、`loadProgress()` |
| 内联 | `card.style.opacity='0.5'`、`cursor='not-allowed'`（`main.js:60-61`）；缩略图用 `background-image` 内联 |

问题：`.screen` 与 `#screen-result` 共用 `.screen`，但两者的 `justify-content/align-items` 分别写在各自 ID 选择器里；标题页完全不复用 `.panel`/`.btn`，是唯一一套"无像素边框"的大面积排版。

### 2.2 HUD（顶栏 + 步骤 + 可信度）

| 项 | 内容 |
| --- | --- |
| DOM 入口 | `Runner.buildHud()`（`src/game/runner.js:127-154`）；`this.stepEls` 由 `lv.stages` 生成 |
| CSS | `#hud .topbar`(109)、`.lv/.region/.spacer`(115-120)、`.steps/.step/.step i/.on/.done`(121-133)、`.cred`(135-139) |
| z-index | 无；`#hud` 自身 `pointer-events:none`，靠 `.panel/.btn/.stage-panel/.marker` 白名单恢复 |
| 主题 | 未按关卡换色（只有 `.stage-panel` 用 `--panel-img`） |
| 复用件 | 无（纯手写 span/i） |
| 状态 | 步骤完成由 `runner.goto()` 直接重写 `className`（`runner.js:185-187`、`236`） |

注意：步骤数随关卡变化（L1/L2 六步，L5/L6 五步），`.steps` 无换行策略，窄屏会挤（仅 `@media (max-width:1100px)` 调过 `.stage-panel`，未处理 `.steps`）。

### 2.3 关卡面板 / 作业台（现为"书页内的纸面"）

| 项 | 内容 |
| --- | --- |
| DOM 入口 | `Runner.goto()`：`const ui = panel()`（`runner.js:196`）→ `bookcase.setStage({el: ui})`（`runner.js:227`）→ `BookView` 把 `ui` 放进 `.book-workbench`（`src/ui/bookcase.js:140-148`、`src/ui/bookview.js:107-115`） |
| CSS | `.stage-panel`(142)、`.stage-panel.min`(150-155 死)、`.panel-head`(156-164)、`.stage-panel .row .k/.v`(165-167)、`.panel`(38-45)、`.title-sm`(47)、`.hint`(52)；纸面皮肤 `.book-workbench .stage-panel`(1634-1666) 与 `body[data-theme] .book-workbench .stage-panel`(1709-1715) |
| z-index | 无（`.bookcase` 的 14 生效） |
| 主题 | `body[data-theme] .stage-panel`(399-406) 加 14px 像素边框 + `border-image: var(--panel-img)`；进书页后被 1709 清零 |
| 复用件 | `dom.js`：`panel/sectionTitle/button/row/slider/meter/statRow/modal/clear`；业务组件 `ops.fieldwork`、`branchStages.*`、`caseStudy.studyStage`、各关主线小部件 |
| 尺寸耦合 | `ops.js:321-347` 的工具环半径计算里硬编码了 `348`（旧右侧面板宽）与 `120/118/152` 等边距常量 |

**这是全项目最脆弱的表面**：同一个 `<div class="stage-panel panel">` 既要当"浮层"（历史语义），又要当"纸面上的内容块"（现状），并且纸面上还要反过来把 `.card/.ledger-row/.stat/.meter/.btn/input[range]` 全部改色（`1634-1661`）。

### 2.4 说话条（向导 / 虎子旁白）

| 项 | 内容 |
| --- | --- |
| DOM 入口 | `Runner.buildHud()` 中 `this.dialog`（`runner.js:148-150`），`Runner.say()` 写文本（`156-162`） |
| CSS | `.dialog`(170-176)、`.who`(177-180)、`.what`(181) |
| z-index | 无（`#hud` 内 DOM 顺序，早于 `.orbit-layer`/`.bookcase`） |
| 主题 | `body[data-theme] .dialog`(432-435) 叠 `--tex-img` 底纹 |
| 状态隐藏 | `body.focus-mode .dialog{opacity:0!important}`(464)、`body.village-open/interior-open/vn-open` 下 `display:none`(805/841/1334) |
| 内联 | `say()` 用 `style.opacity/transition` 做淡入（`runner.js:160-161`） |

### 2.5 提示 toast

| 项 | 内容 |
| --- | --- |
| DOM 入口 | `runner.buildHud()` 创建 `this.toastEl`（`runner.js:152-153`），`Runner.toast(msg, kind, ms)`（`164-169`） |
| CSS | `.toast`(325-331)、`.show`(332)、`.bad`(333)、`.good`(334) |
| z-index | 无；`top:78px` 固定，会与 `.toast` 同时出现的 `.bookcase` 书签（右侧）不重叠，但与 `.topbar`（54px 高）贴近 |
| 复用 | `ctx.toast` 贯穿 `runner/ops/interview/villageHub/interiorHub/branchRunner` |
| **缺陷** | `body.village-open #hud .toast{display:none!important}`(808) 使村庄内所有 toast 失效；`openNpc` 收集线索时的"记下线索：…"（`interview.js:439`）在村庄里看不到 |

### 2.6 手册 / 书柜（新体系主线）

| 项 | 内容 |
| --- | --- |
| DOM 入口 | `createBookcase()`（`src/ui/bookcase.js:13-33`）生成 `.bookcase > .bookcase-marks + .bookcase-drawer > .bookcase-book > .bookcase-spine + .book-frame > .book-host.field/.human`；追加到 `#hud`（`182`） |
| 书页渲染 | `BookView`（`src/ui/bookview.js:21-49`）：`.book-view > .book-paper(>.book-tabs/.book-body/.book-workbench) + .book-flip + .book-foot` |
| CSS | `.bookcase`(1499-1502)、`.bookcase-marks`(1503)、`.book-mark*`(1507-1527)、`.bookcase-drawer`(1529-1536)、`.bookcase-spine/.book-frame/.book-host`(1538-1548)、`.bookcase-close`(1550-1556)、`.book-view/.book-paper/.book-body/.book-workbench`(1558-1570)、页面块 `.book-cover/.book-chapter/.book-entry-head/.book-p/.book-facts/.book-quote/.book-source/.book-list/.book-empty`(1572-1601)、`.book-foot/.book-arrow/.book-no`(1603-1614)、`.book-flip` + keyframes(1616-1631)、`.book-tabs/.book-tab`(1718-1731) |
| z-index | `.bookcase:14`；层内 `.book-tabs:4`、`.book-flip:5` |
| 主题 | JS 运行时写 CSS 变量：`--book-frame`/`--book-paper`（`bookcase.js:73-74`）、`--flip-url`（`bookview.js:49`）；变量在 CSS 中分别被 `border-image-slice` 与 `.book-paper` 使用 |
| 复用件 | `BookView`（页面数据 → DOM，不认识关卡）、`fieldbook.buildFieldPages` / `humanbook.buildHumanPages`（state → 页面数据，不碰 DOM）、`BOOKS`（`src/codex/schema.js`） |
| 页面类型 | `cover` / `chapter` / `entry` / `workbench`；`humanbook` 还产出 `appendix`，但 `BookView.renderPage` 无该分支 → **隐式落到 `entry` 分支渲染**（字段恰好兼容），属于未写进契约的行为 |

问题：`.book-case` 的关闭按钮 `.bookcase-close`（30×30，`top:-14px`）在抽屉外沿，`#hud{overflow:hidden}` 下依赖抽屉不被裁切；抽屉 `width:min(500px,92vw)`，与 `ops.js` 的 `348` 假设不一致（取证时靠 `ctx.closeBook()` 回避）。

### 2.7 立绘对话层（NPC 访谈 / 虎子搭话）

| 项 | 内容 |
| --- | --- |
| DOM 入口 | `createInterviewHub()` 构造 `.iv-layer.vn-layer`（`src/game/interview.js:43-60`），`document.body.appendChild`（`558`） |
| CSS | 基类 `.iv-layer`(852-856，含 `padding:18px/背景`) → 覆盖 `.iv-layer.vn-layer`(1328-1332，`padding:0/透明/display:none/.on`)；`.vn-shade`(1338)、`.vn-portraits/.vn-npcs/.vn-pt[data-rank]/.vn-cut/.vn-pt img/.vn-pt span`(1346-1385)、`.vn-box`(1387-1397)、`.vn-box::before`(1398)、`.vn-name/.vn-text/.vn-caret`(1403-1419)、`.vn-extra/.vn-clue*`(1422-1434)、`.vn-actions/.vn-btn/.vn-key`(1436-1452)、`.vn-topics/.vn-topic`(1453-1465)、`.vn-close`(1477-1482)、`.vn-empty`(1483)、`@media 900`(1485-1496) |
| z-index | 层 50；`.vn-pt` 由 JS 写 `style.zIndex = 6-rank`（`interview.js:240`） |
| 主题 | 不复用 `--gold` 以外的 token，但大量使用 `--pixel` 字体（18 处之一） |
| 复用件 | 无共享组件：`button()` 是 `interview.js` 内部的局部实现（`579-584`），产出 `.vn-btn`，与 `dom.js` 的 `.btn` 并行 |
| 状态类 | `body.vn-open`、`.huzi-talk`、`.speaking`、`.dim`、`.you`、`.on`、`.empty` |
| 缺失 | `.vn-note`（`interview.js:396` 使用，CSS 无定义）；`.vn-chip/.vn-chip-tx`（1466-1476）已无引用；`--rank` 变量被写入但 CSS 只用 `[data-rank]`（`interview.js:238-239` 双写） |

### 2.8 村庄 hub

| 项 | 内容 |
| --- | --- |
| DOM 入口 | `createVillageHub()`：`.village-stage > #village-markers + .village-top`，`insertBefore(mount, #hud)`（`src/game/villageHub.js:20-33`） |
| CSS | `.village-stage`(791-794)、`#village-markers`(795)、`.village-top`(796-804)、`body.village-open` 隐藏组(805-810)、`.village-person-marker .tag`(813-816)、`.village-gate-marker`(817-821)、`.village-door-marker`(822-825)、`.village-person-marker .npc-badge`(1689-1693)、`npc-help` 呼吸动画(1694-1695) |
| z-index | 层 20；`.village-top:3`；`body.village-open` 下 `#hud .iv-layer/.branch-layer` 提到 60（**已失效**） |
| 复用件 | `Hd2dScene`、`addHotspot`（返回 `.marker` + `.tag`）、`npcState` 六态、`.tag` 皮肤 |
| 主题 | 不切主题（沿用当前关卡的 `data-theme`），但 `.tag` 用 `--pixel` |
| 内联 | `mount.style.display`（`villageHub.js:22/127/145`）、`badge.style.display`（`70`） |

### 2.9 室内 hub

| 项 | 内容 |
| --- | --- |
| DOM 入口 | `createInteriorHub()`：`.interior-stage > #interior-markers + .interior-top`（`src/game/interiorHub.js:41-53`） |
| CSS | `.interior-stage`(828-830)、`#interior-markers`(831)、`.interior-top`(832-837)、`.interior-gate-marker .tag`(838-840)、`body.interior-open` 隐藏组(841-845) |
| z-index | 层 22；`.interior-top:3` |
| 复用件 | 与村庄同构（热点 + 顶栏 + 返回点），但**没有把共用部分抽成组件**：两套 `-top` 样式几乎重复（`796-804` vs `832-837`） |
| 内联 | `mount.style.display`（`43/112/130`） |

### 2.10 小游戏

| 项 | 内容 |
| --- | --- |
| DOM 入口 | `createBranchRunner().openGame()`：`.game-layer > .game-box.panel > .game-head + .game-content`，插入 `#overlay`（`src/game/branchRunner.js:47-58`）；结果页 `showResult()` 生成 `.game-result`（`97-129`） |
| 外壳 CSS | `.branch-layer,.game-layer`(997-1001)、`.game-layer`(1003)、`.game-box`(1062)、`.game-head`(1063-1066)、`.game-hint`(1737-1739)、`.game-content`(1067)、`.game-result`(1068-1075) |
| 各游戏皮肤 | 口弦 `.rhythm*`(1078-1103)；蒿子面 `.cook*/.ing-*/.kitchen3d-host/.dough3d-host`(1106-1232)；面塑 `.clay*`(1235-1266)；收葵花 `.race*`(1269-1288)；主线草方格 `.checker*`(1291-1305)；渠系配水 `.salina*/.sf-*`(1308-1319) |
| z-index | 层 60；内部 `2/3/4/5/6`（`kitchen3d-host:2`、`cook-bowl-chips:5`、`cook-chef:6`） |
| 复用件 | `.btn`、`meter`、`sectionTitle`、`modal`；进度条各自实现（`.race-side .bar`、`.sf-meter`、`.cook-score-row`） |
| 内联 | `clayVoxel.js`(4 处)、`noodleCooking.js`(11 处)、`sunflowerRace.js`(2 处) 的 `style.*` |
| 废弃 | `.knead-dough/.knead-ring/.roll-flat/.roll-pin/.cut-flat/.cut-guides/.cut-mark/.boil-pot/.boil-steam/.rest-dough/.rest-cloth/.done-bowl/.ing-flour/.cook-bowl/.bowl-chip/.knead3d-wrap` 全部无引用；`src/games/dough3d.js` 整个模块已无引用 |

### 2.11 结算 / 复盘

| 项 | 内容 |
| --- | --- |
| DOM 入口 | `Runner.finish()`（`src/game/runner.js:245-307`）：`#screen-result.screen > .wrap.panel`，内含 `h2/.verdict/.result-top(radar + .parts)/.replay-wrap/.acts` |
| CSS | `#screen-result`(337)、`.wrap`(338 与 714 双定义)、`h2/.verdict`(339-340)、`.parts/.part`(341-345)、`.acts`(346)、`.result-top`(715)、`.radar-*`(716-722)、`.replay-wrap`(725)、`.tl-*`(726-740) |
| z-index | 无（`#overlay` 内） |
| 复用件 | `radarChart`（`src/ui/radar.js`）、`replayTimeline`（`src/ui/replay.js`）、`.btn` |
| 内联 | `runner.js:287-296`：`rv.style.marginTop`、每个设问块 `cssText = 'border-bottom:1px dashed rgba(92,114,108,.3);padding:7px 0;'`、`<p style="color:#e8be68;font-size:12px">` — 颜色与字号硬编码在 JS 字符串里 |

### 2.12 取证环绕层（作业交互的核心屏）

| 项 | 内容 |
| --- | --- |
| DOM 入口 | `ops.fieldwork().buildOrbit()`：`.orbit-layer > .orbit-title + .orbit-ring + .orbit-tools(×5 .orbit-tool) + .orbit-caption + .orbit-result + .orbit-exit`，追加到 `#hud`（`src/game/ops.js:285-303`） |
| CSS | `.orbit-layer`(466)、`.orbit-ring`(468-474)、`.orbit-title`(475-484)、`.orbit-tools/.orbit-tool*`(486-539)、`.orbit-caption`(543-553)、`.orbit-result*`(556-587)、`.orbit-exit`(589-600 与 764-767 双定义)、`.hinted`(983-984)、`@media 1100`(602-609) |
| z-index | 无。取证层虽后插入 `#hud`，但 `.bookcase` 带 `z-index:14`，因此书签始终压在取证层之上；`.orbit-result` 用 `border-image: panel.png` 自成一套 |
| 布局 | JS 运行时算半径与坐标（`322-347`），依赖 `window.innerWidth/innerHeight` 与硬编码面板宽 |
| 复用件 | 无；`.orbit-result .mini` 是第 6 套按钮样式；`askGuide()` 生成 `.guide` 引导条（`ops.js:240-260`） |

### 2.13 案例研习 / 虎子引导

| 项 | 内容 |
| --- | --- |
| DOM 入口 | `studyStage()`：`.study-list > .study-row`（`src/game/caseStudy.js:24-47`）；引导条 `.guide(.study-guide)`（`81-99`，同样逻辑在 `ops.js:243-259` 重复一份） |
| CSS | `.study-list/.study-row*`(770-784)、`.study-guide`(785)、`.guide*`(743-761) |
| z-index | `.guide:38` |
| 状态 | `body.studying` → `body.studying .stage-panel{width:296px}`（788，书页化后已无意义） |

### 2.14 场景标记与入口锚点

| 项 | 内容 |
| --- | --- |
| DOM 入口 | `Hd2dScene.addHotspot()`（`src/engine/hd2d.js:624-628`）：`el.className = isEntry ? 'entry-anchor' : 'marker'`；入口锚点另由 `src/game/anchors.js` 再 `classList.add('entry-anchor')` |
| CSS | `.marker*`(74-100)、`.marker .tag`(92-98)、`.marker.done/.wrong`(88-91)、`.marker.hinted`(981-982)、`.entry-anchor`(1664-1669)、`.anchor-icon`(1670-1674)、`.anchor-label`(1675-1681)、`anchor-bob`(1683-1686) |
| 层级 | `#markers` 内，`z-index` 由 `.entry-anchor:6` 与热点插入顺序决定 |
| 复用 | `--pixel` 字体、`.tag` 皮肤被村庄/室内覆盖 4 次 |
| 冲突 | `body.focus-mode #markers .marker{opacity:0}`(463) 只作用于 `.marker`，**入口锚点不隐藏** → 取证聚焦时仍可点村庄入口 |

---

## 3. 样式冲突与重复

### 3.1 同选择器多处定义（真实冲突）

| 选择器 | 定义位置 | 谁在用 | 判定 | 建议 |
| --- | --- | --- | --- | --- |
| `.branch-card` | `675-677`（块级，配 `.bh/.bd/.bw`）<br>`1022-1026`（`display:flex`，配 `.bc-main/.bc-h/.bc-go`） | `src/game/branchStages.js:85/164/217` 使用**块级结构** | **冲突已生效**：后定义者胜出，卡片变横向 flex，`.bh/.bd/.bw` 被排成一行 | 保留块级，删除 `1022-1039` 与 `.bc-*` |
| `.branch-card:hover` | `679` / `1027` | 同上 | 后定义带 `transform:translateY(-1px)`，覆盖前者 | 随上一条合并 |
| `.orbit-exit` | `589-600`（左上）<br>`764-767`（底部居中） | `ops.js:300` | 非冲突但**被拆成两处**，改版时极易只改一处 | 合并为单条（保留 `764` 的定位） |
| `#screen-result .wrap` | `338`（720px）<br>`714`（860px + `max-height`） | `runner.finish()` | 后者胜出，前者为死代码 | 删除 `338` |
| `#screen-result .parts` | `341`（`display:flex`）<br>`.result-top .parts` `723`（`display:grid` 2 列） | `runner.finish()` | 实际走 grid；`.parts` 单独存在时走 flex | 明确只保留一种 |
| `.stage-panel` | `142-148`（浮层）<br>`399-406`（主题边框）<br>`1634-1666`（纸面复位）<br>`1709-1715`（主题再复位） | `runner.goto()` → 书页 | **4 层覆盖链**，脆弱 | 拆成 `.ui-panel`（基础）+ `data-skin="paper"`（修饰） |
| `.iv-layer` → `.iv-layer.vn-layer` | `852-856` → `1328-1332` | `interview.js:43` | 基类带 `padding:18px/半透明底`，被完整覆盖 | 基类改为 `.ui-overlay`，去掉无用属性 |
| `body.village-open #hud .iv-layer/.branch-layer` | `811-812` | — | 目标均已不在 `#hud` 内 | 删除 |
| `.stage-panel` 隐藏 | `805-810`、`841-845`、`1334-1337`、`1698-1700` | 4 套 `body.xxx-open` | 语义重复（书柜已随 `body.*-open` 隐藏） | 收敛为 `body:is(.village-open,.interior-open,.vn-open) .bookcase` |
| `.marker .tag` / `.village-*-marker .tag` / `.interior-gate-marker .tag` / `.anchor-label` | `92/813/818/822/838/1675` | 场景热点 | 5 套"标签"实现 | 抽 `.ui-tag` + 3 个修饰 |
| `.card` | `200-236`（像素卡通）<br>`409-427`（主题底纹）<br>`1642-1649`（纸面反色） | 关卡内 58 处 | 3 层覆盖，纸面下需重设 `background/border/color` | 抽 `.ui-card` + `[data-skin]` |
| 进度条 5 套 | `.meter`(239) / `.sf-meter`(1313) / `.book-progress`(1585) / `.race-side .bar`(1273) / `.radar-row .bar`(720) | 各屏 | 语义相同、实现不同（高度 5/6/7/10/14px） | 统一 `.ui-meter`（size 修饰） |

### 3.2 已在 JS 中删除、但 CSS 残留的样式

按"整块可删"分组（均已确认 JS 无引用）：

| 组 | 选择器 | 行范围 | 来历 |
| --- | --- | --- | --- |
| 旧作业手册 | `.manual`、`.manual > summary`、`.manual-row*` | `442-460` | 被书页取代 |
| 旧"作业方式"弹窗 | `.ops-grid`、`.op-btn*`、`.op-result*`、`.quote-sm` | `615-640` | 被工具环取代 |
| 旧访谈面板 | `.iv-panel/.iv-head/.iv-tabs/.iv-tab/.iv-close/.iv-body/.iv-npcs/.iv-npc*/.iv-main/.iv-person*/.iv-intro/.iv-sec/.iv-topics/.iv-topic*/.iv-note/.iv-dialog/.iv-lines/.iv-line/.iv-acts/.iv-next/.iv-clue-*/.iv-book-*/.iv-empty` | `857-995`（含 `@media 900` 的 `989-993`） | 被立绘层取代；**`.iv-layer` 必须保留** |
| 旧"搭把手"面板与行囊 | `.branch-layer/.branch-panel/.branch-head/.branch-title/.branch-tabs/.branch-tab/.branch-close/.branch-body/.branch-lead/.branch-sec/.branch-tip`、`.bag-*`、`.bp-*`、`.bc-*` | `997-1059` | `branchHub.js` 已删；**`.branch-card/.branch-cards` 仍被 `branchStages.js` 使用** |
| 旧 2D 揉面 | `.knead-dough/.knead-ring/.rest-dough/.rest-cloth/.roll-flat/.roll-pin/.cut-flat/.cut-guides/.cut-mark/.boil-pot/.boil-steam/.done-bowl/.ing-flour/.cook-bowl/.bowl-chip/.knead3d-wrap*` | `1124-1129`、`1164-1176`、`1198-1223` | 被 `kitchen3d` 取代 |
| 旧"立绘选择" | `.vn-chip/.vn-chip-tx` | `1466-1476` | 无引用 |
| 其他 | `.kbd`(349)、`.stage-panel.min` 与 `.min > *`(150-155)、`.marker.wrong`(90-91)、`.marker.wrong::after`(91)、`.study-guide` 之外的 `.guide` 复本 | — | — |

统计口径：`style.css` 共 **402** 个 class 选择器，其中 **87** 个在 `src/**/*.js` 中完全无引用（脚本比对，误报已人工排除 `index.html` 的 `.boot-*`）。

### 3.3 仍在使用、但名字属于旧体系的样式

| 类 | 现使用者 | 风险 |
| --- | --- | --- |
| `.stage-panel` | `src/ui/dom.js:22`（`panel()`）、`runner.js:196` | 语义已变（浮层 → 纸面内容），名字误导 |
| `.branch-card` | `branchStages.js` | 与已删模块同名 + 冲突定义 |
| `.branch-cards` | `branchStages.js` | 可保留 |
| `.iv-layer` | `interview.js:43`（`iv-layer vn-layer`） | 旧前缀 + 新前缀叠加 |
| `.guide` | `ops.js:243`、`caseStudy.js:81` | 与"引导"逻辑绑定的皮肤 |
| `.ledger-row` | `ops.js:205`、`interview`（进台账） | 名字沿用"台账"，语义 OK |
| `.tag` | `hd2d.js` 所有热点 | 需 `.marker` 父级才有样式 |

### 3.4 内联样式与 JS 动态注入

`style.css` 之外没有 `<style>` 注入、没有 `insertRule`、没有 `adoptedStyleSheets`（已 grep 确认），但内联样式分布很广：

| 文件 | `style.*` 处数 | `cssText` | 典型用途 |
| --- | --- | --- | --- |
| `src/levels/level2.js` | 19 | 8 | 剖面复原的 `flex` 布局、`thumb()` 里 `background:url(...)` |
| `src/game/interview.js` | 15 | 0 | 打字机光标 `display`、`--rank`、`zIndex`、立绘位移 |
| `src/game/ops.js` | 15 | 1 | 工具环 `left/top/width/height/margin`、`display` |
| `src/games/noodleCooking.js` | 11 | 0 | 步骤遮罩、精灵位置 |
| `src/ui/puzzles.js` | 9 | 9 | 配对/排序玩法全部布局内联（`display:flex;gap:8px` …） |
| `src/levels/level1.js` | 6 | 0 | 草方格网格、按钮 `marginTop` |
| `src/levels/level3.js` | 5 | 5 | 影像判读的定位框 `left/top/width/height` + `border:2px solid #8cc47f/#d4695a` |
| `src/engine/hd2d.js` | 5 | 0 | 标记/锚点的屏幕坐标 `left/top/display` |
| `src/game/runner.js` | 6 | 1 | 对话框淡入、复盘段落分隔线 |
| `src/ui/bookcase.js` | 5 | 0 | `display` 切换 + `--book-frame/--book-paper` |
| `src/game/villageHub.js` / `interiorHub.js` | 4 / 4 | 0 | 场景层 `display`、徽章 `display` |
| `src/main.js` | 3 | 0 | 未开放关卡 `opacity/cursor`、缩略图 |
| `src/ui/radar.js` / `bookview.js` / `dom.js` / `anchors.js` | 2 / 2 / 3 / 1 | 0 | canvas 尺寸、进度条宽度、`--bob` |
| `src/games/clayVoxel.js` / `sunflowerRace.js` | 4 / 2 | 0 | 画布与条宽 |

其中**必须保留**的是"运行时计算值"（坐标、宽度、进度、`zIndex`）；**应当回收**的是"静态视觉"：`puzzles.js` 的 9 处 `cssText`、`level2.js` 的 8 处布局 `cssText`、`level3.js` 的 6 处、`runner.js:292-294` 的复盘分隔线与文字颜色。

另外，模板字符串里还有内联样式：`main.js:51`（缩略图背景）、`level2.js:340`（`thumb()`）、`level3.js:341-355`（判读框与标签）。

### 3.5 缺失样式（JS 有类、CSS 无规则）

| 类 | 使用处 | 现状 |
| --- | --- | --- |
| `.vn-note` | `interview.js:396` | 无任何规则 → 未加样式的裸文本 |
| `.dough3d-host` | `dough3d.js:10` | 无规则；且 `mountDough3D` 已无调用方，模块整体可删 |
| `.slider-wrap` | `dom.js:47` | 只在 `.book-workbench .stage-panel .slider-wrap`(1645) 被"顺带"设色，基类无间距/布局 |
| `.vn-typed` | `interview.js:56` | 无规则（作为 `.vn-text` 子 span，可接受） |
| `.tag`（脱离 `.marker`） | `village-gate-marker` 等加了 `.tag` 但是 `.marker` 的子级，实际可用 | 依赖父级选择器，不可独立复用 |

### 3.6 由补丁引入、需确认的视觉变化

1. **`.branch-card` 变横向**（见 3.1）——补丁带进 `branchHub` 的 flex 规则，未同步 `branchStages`。
2. **纸面上的深色小部件**：`.checker-board/.checker-cell`(1291-1305)、`.salina-card/.sf-*`(1308-1319)、`.study-row`(771-784)、`.event/.ledger-row` 之外的深色块，都在 `.book-workbench` 的换色白名单（1634-1661）之外 → 在米色纸面上呈深色方块。
3. **`.hint` 的左边框色**：`1641` 设置了 `border-left-color`，但 `.hint` 无 `border-left` 定义 → 该声明无效。
4. **`.book-body` 与 `.book-workbench` 的高度分配**：`has-workbench` 时 `.book-body{flex:0 0 auto}`（1570），作业页只显示一行标题（`bookview.js:112` 写 `dataset.stage`），视觉上是"纸面上一行小字 + 表单"。
5. **`.stage-panel` 的 `panel-head` 被隐藏**（1639）：阶段名只出现在 `.book-lead`，顶栏步骤条仍显示编号名。

---

## 4. 统一实现方案

### 4.1 设计原则（受像素风约束）

1. **像素风不允许"柔和化"**：不给圆角、模糊阴影、渐变半透叠加新增；现有 `border-image` 九宫格（`panel.png` / `btn.png` / `hb_nat_page_base.png`）是主要质感来源，必须保留并可换图。
2. **一套皮肤，两种底**：深色地（场景浮层）与纸面（书页）是仅有的两种底色域。所有组件通过 `data-skin="dark|paper"` 切换色值，**不再逐个覆盖子元素**。
3. **字号只收敛、不缩小**：像素字体在非整数 px 下会发虚，收敛目标是"整数档 + 字距变量"，不是把 10.5px 凑成 11px 了事（需要同步 `letter-spacing`）。
4. **不改 DOM 结构优先**：P0/P1 只换 class 与样式，保持 `mount(ctx)` 契约、`ui` 元素身份、事件绑定位置不变，这样 6 关与小游戏零改动即可验证。

### 4.2 Design tokens

保留现有变量名（已被 107 处引用），新增语义变量。目标文件 `src/styles/00-tokens.css`。

```css
:root {
  /* ---- 色：深色域（现状取值，勿随意改） ---- */
  --ink: #0e1315;
  --panel: #161b1e;
  --panel-2: #1b2426;
  --line: #5c726c;
  --line-soft: rgba(92, 114, 108, .35);
  --gold: #e8be68;
  --gold-dim: #b08a44;
  --gold-bright: #fff3d6;
  --text: #e6eade;
  --text-2: #cfd8cc;          /* 正文次级，替代散落的 #c2cdc4/#b9c6bd/#d3dccc */
  --dim: #9fb0a8;
  --muted: #7b8c85;
  --good: #8cc47f;
  --warn: #e0b45c;
  --bad: #d4695a;

  /* ---- 色：纸面域（书页里的反色） ---- */
  --paper-bg: rgba(255, 250, 232, .5);
  --paper-ink: #33240f;
  --paper-text: #3a2a14;
  --paper-dim: #6b5137;
  --paper-muted: #8a6a44;
  --paper-line: rgba(90, 66, 40, .45);
  --paper-accent: #7a5a12;

  /* ---- 关卡主题（保持现有 6 组） ---- */
  --panel-img: url("/art/ui/panel.png");
  --tex-img: none;
  --accent: var(--gold);

  /* ---- 字体 ---- */
  --font-ui: "Microsoft YaHei", "PingFang SC", "Noto Sans SC", system-ui, sans-serif;
  --font-pixel: 'Fusion Pixel 12px Mono latin', 'Fusion Pixel 12px Mono', 'Microsoft YaHei', monospace;
  --fs-cap: 10px;      /* 角标、编号 */
  --fs-sm: 11px;       /* 次要说明、表格 */
  --fs-body: 12.5px;   /* 正文 */
  --fs-lead: 17px;     /* 面板标题 */
  --fs-title: 22px;    /* 结果页大标题 */
  --fs-display: 46px;  /* 标题页 */
  --ls-tight: .5px;
  --ls: 1px;
  --ls-wide: 3px;

  /* ---- 间距 / 边框 ---- */
  --sp-1: 2px; --sp-2: 4px; --sp-3: 6px; --sp-4: 8px; --sp-5: 12px; --sp-6: 16px;
  --bd-panel: 10px;   /* border-image 切片，panel.png */
  --bd-btn: 8px;      /* btn.png */
  --bd-frame: 24px;   /* 书页 frame */

  /* ---- 层级（唯一真源） ---- */
  --z-world: 0;        /* #stage canvas */
  --z-markers: 10;     /* #markers */
  --z-scene: 20;       /* 村庄 / 室内独立场景 */
  --z-veil: 25;        /* 场景内遮罩 */
  --z-hud: 30;         /* #hud 内容 */
  --z-drawer: 40;      /* 书柜抽屉、书签 */
  --z-focus: 50;       /* 取证环绕层、虎子引导 */
  --z-dialog: 60;      /* 立绘对话层 */
  --z-game: 70;        /* 小游戏外壳 */
  --z-modal: 80;       /* 通用弹窗 */
  --z-boot: 90;        /* 启动屏 */
}
```

配套 `z-index` 映射（旧 → 新）：

| 旧值/位置 | 新变量 |
| --- | --- |
| `.bookcase:14` | `--z-drawer` |
| `.village-stage:20` / `.interior-stage:22` | `--z-scene`（嵌套层用 `calc(var(--z-scene) + 2)`） |
| `.guide:38` | `--z-focus` |
| `.iv-layer.vn-layer:50` | `--z-dialog` |
| `.game-layer:60` | `--z-game` |
| `.modal-wrap:90` | `--z-modal` |
| `#boot:50` | `--z-boot` |
| `.entry-anchor:6`、`.vn-*:2~8`、`.cook-*:2~6` | 层内局部，保留为原始数字，但注释说明"仅在父层内部排序" |

> 落地时**不引入 `@layer`**。理由：`@layer` 一旦不被支持，整块规则会被丢弃（硬失败），而本项目面向桌面 Chromium/Edge 内嵌与 VNC 预览，没必要冒这个险；用"文件顺序 + 命名前缀 + 一处 `z-index` 真源"即可获得 90% 的收益。

### 4.3 共享组件契约

只在 `src/ui/` 内新增**样式契约**（不改现有 JS 结构，先以"并存 + 别名"方式落地）：

| 组件 | 类名 | 变体 | 替代对象 |
| --- | --- | --- | --- |
| 面板 | `.ui-panel` | `data-skin=dark\|paper`、`data-size=sm\|md` | `.panel`、`.stage-panel`、`.game-box`、`.modal`、`.iv-panel`(删) |
| 按钮 | `.ui-btn` | `data-variant=default\|primary\|ghost\|mini`、`data-size` | `.btn`、`.mini`、`.vn-btn`、`.gnext`、`.book-arrow`、`.orbit-exit`、`.clay-mode`、`.op-btn`(删) |
| 标签页 | `.ui-tabs > .ui-tab` | `data-variant=text\|image` | `.book-tab`（图像）、`.branch-tab`/`.iv-tab`(删) |
| 选择片 | `.ui-chip` | `data-state=off\|on\|done` | `.branch-card.picked`、`.vn-topic`、`.clay-swatch`、`.cook-dot`、`.sf-state` |
| 对话框 | `.ui-dialog` | `data-size`，结构 `head/body/actions/close` | `.modal`、`.vn-box`、`.guide` |
| 提示条 | `.ui-toast` | `data-kind=good\|bad\|''` | `.toast` |
| 悬浮说明 | `.ui-tip` | `data-place=top\|bottom` | `.orbit-caption`（悬停说明）、`.marker .tag`（常显标签） |
| 书 | `.ui-book` | `data-book=field\|human` | `.bookcase` + `.book-view` |
| 列表行 | `.ui-row` | `data-kind=ledger\|evidence\|study\|timeline` | `.ledger-row`、`.ev-row`、`.study-row`、`.tl-row` |
| 进度条 | `.ui-meter` | `data-size=xs\|sm\|md`、`data-state` | `.meter`、`.sf-meter`、`.book-progress`、`.race-side .bar`、`.radar-row .bar` |
| 角标 | `.ui-badge` | `data-kind=tag\|dot\|pill` | `.tl-tag`、`.npc-badge`、`.cook-dot`、`.bid` |
| 关闭键 | `.ui-close` | — | `.bookcase-close`、`.vn-close`、`.game-close`、`.iv-close`(删)、`.branch-close`(删) |

**契约约束（写进 `src/ui/README` 或 DEVELOPMENT.md）**：

- 组件样式只允许出现在 `src/styles/03-components/*.css`；
- 组件不得依赖父级 ID（禁止 `#hud .stage-panel` 这类写法），改由 `data-skin` 显式声明；
- 表面样式（`src/styles/04-surfaces/*.css`）只能设置布局与摆放，不得改组件内部配色；
- 任何"因为父级不同所以要改色"的需求，一律用 `data-skin`，不再新增后代选择器覆盖。

### 4.4 样式分层与加载顺序

`index.html` 继续只引一个入口，保持预览与构建不变：

```text
src/style.css                  ← 唯一入口，内容全部是 @import（Vite 会内联为单个 CSS）
src/styles/
├── 00-tokens.css              变量、6 组主题、字号/间距/层级
├── 01-base.css                reset、html/body、#app 五层容器、字体基线
├── 02-primitives.css          文字色类(.gold/.good/.bad/.hint/.mono)、.title-sm
├── 03-components/
│   ├── panel.css              .ui-panel + skin(dark/paper)
│   ├── button.css             .ui-btn（含 mini/ghost/primary）
│   ├── tabs.css               .ui-tabs、.ui-tab
│   ├── chip.css               .ui-chip
│   ├── dialog.css             .ui-dialog、.ui-toast、.ui-close
│   ├── meter.css              .ui-meter
│   ├── row.css                .ui-row
│   ├── tag.css                .ui-tag、.ui-badge、热点标记 .marker
│   └── book.css               .ui-book（书柜外壳 + 书页 + 翻页）
├── 04-surfaces/
│   ├── title.css              标题页、启动屏
│   ├── hud.css                顶栏、步骤、可信度、说话条
│   ├── workbench.css          纸面作业台（原 .stage-panel 内容 + 各关小部件）
│   ├── orbit.css              取证环绕层
│   ├── interview.css          立绘对话层
│   ├── village.css            村庄 + 室内（合并 -top 重复）
│   ├── minigame.css           小游戏外壳
│   ├── minigame-kitchen.css   蒿子面
│   ├── minigame-clay.css      面塑
│   ├── minigame-race.css      收葵花
│   ├── minigame-rhythm.css    口弦
│   └── result.css             结算、雷达、回放
└── 05-states.css               body.*-open、focus-mode、studying、reduced-motion
```

顺序即层叠顺序：tokens → base → primitives → components → surfaces → states。构建产物仍是单个 CSS（当前 72.79 KB，拆分后体积基本不变）。

### 4.5 迁移顺序（为什么按这个顺序）

1. **tokens 先行**：所有后续替换都基于变量，先做可以一次性把 345 处 hex 收敛到变量里，后续每屏改动量骤减。
2. **组件其次**：面板/按钮/标签是 12 个表面的公共分母，先做覆盖面积最大。
3. **表面按"风险从低到高"**：标题页（独立、无状态）→ 结算（一次性渲染）→ HUD → 书柜/书页 → 作业台纸面 → 对话层 → 村庄/室内 → 小游戏。
4. **清理最后**：只有确认新组件完全接管后，才删旧块，避免"删了又加回来"。

### 4.6 兼容性说明

| 关注点 | 结论 |
| --- | --- |
| 6 关流程 | P0/P1 不改 `runner.goto()`、`mount(ctx)`、`ctx` 字段（`ui/scene/state/book/closeBook/toast/say/credibility/done/explain`），6 关代码零改动。阶段数 5–6 步只影响 `.steps` 换行，改为 `flex-wrap` 即可 |
| 旧存档 | 样式改造不触碰 `localStorage`：`geo4.progress.v1`（`runner.js:336`）与 `longline` 账户保持不变。若后续加入"减少动画"等偏好，新开 `geo4.ui.v1` 并带默认值 |
| 预览服务 | 端口 `5183`、`strictPort`、单 HTML 入口均不变；CSS 拆分通过 `@import` 内联，不新增网络请求，VNC 预览无需改配置 |
| 构建 | `npm run build` 已通过；拆分后需复跑并确认 CSS 体积与 chunk 告警（JS 单 chunk 876 KB 属既有问题，不在本次范围） |
| 调试入口 | `?lv=&stage=&branch=&variant=` 全部保留 |
| 资源路径 | 全部 `/art/...` 绝对路径不变；书页新增的在 `public/art/book/`，由补丁提供 |
| 截图回归 | 13 张截图即基线，P0 后需逐张比对"是否只差色值、不变布局" |

---

## 5. 分阶段实施清单（文件级）

> 标记：`⚠️布局` = 会改变既有布局；`⚠️交互` = 会改变交互行为；其余为纯样式/清理。

### P0 基础件（不改 DOM 结构）

| # | 步骤 | 涉及文件 | 风险 | 验证 | 标记 |
| --- | --- | --- | --- | --- | --- |
| P0-1 | 抽出 tokens；`:root` 迁出；新增纸面色域/字号/间距/z-index | 新建 `src/styles/00-tokens.css`；`src/style.css` 仅保留 `@import` 与 `body[data-theme]` 6 组主题 | 中：全局色值全部生效，任何误改都是全屏级 | 13 张截图逐张比对；`grep -c '#[0-9a-f]\{6\}'` 应从 345 降到 <120；`npm run build` | ⚠️布局（色值/字距微调） |
| P0-2 | 面板组件：`.ui-panel` + `data-skin` 取代 `.panel/.stage-panel` 的 4 层覆盖 | 新建 `03-components/panel.css`；改 `src/ui/dom.js:20-23`（`panel()` 输出 `ui-panel` 并同时保留 `stage-panel` 兼容类）；`src/game/runner.js:196` | 中：`ops.js:321-347` 依赖 `ui` 尺寸；`.book-workbench` 的复位规则需一并迁移 | 6 关每关进入"作业取证"阶段，确认纸面内边距、滚动、卡片排版；取证工具环位置不偏移 | ⚠️布局（纸面内边距会统一） |
| P0-3 | 按钮组件：`.ui-btn` 收编 `.mini/.vn-btn/.gnext/.book-arrow/.orbit-exit` | 新建 `03-components/button.css`；`src/ui/dom.js:29-34`、`src/game/interview.js:579-584`、`src/game/ops.js:373-375`（`.mini`）、`src/game/caseStudy.js:85` | 低：视觉统一，尺寸可能 ±1px | 每个按钮点一次，确认 hover/disabled/primary 三态；对话层按钮不溢出 `.vn-actions` | ⚠️布局（按钮内外边距） |
| P0-4 | 标签组件：`.ui-tag` 统一 5 套场景标签 | 新建 `03-components/tag.css`；`src/style.css:92-98/813-825/838-840`；`src/game/anchors.js`（`.anchor-label`） | 低 | 关卡主场景、村庄、室内各看一次标签位置（`top:27px` 偏移） | ⚠️布局 |
| P0-5 | 进度条统一 `.ui-meter`（5 套 → 1 套 + size） | 新建 `03-components/meter.css`；`src/ui/dom.js:69-84`；`src/style.css:239-243/1313-1315/1585-1586/1273-1274/720-721` | 中：各处高度不同（5/6/7/10/14px），统一后视觉会变 | 取证时段条、盐分/水位条、书页进度、赛跑条、雷达条逐处看 | ⚠️布局 |
| P0-6 | z-index 归位：全部改用 `--z-*`；删除失效的 `body.village-open #hud .iv-layer/.branch-layer` | `src/style.css:253/310/746/792/812/829/853/1002-1003/1329/1668` | 中：会改变书柜、取证层、引导条的覆盖关系 | 取证时打开书签 → 检查遮挡；村庄内打开访谈 → 检查层序；小游戏内 toast | ⚠️交互（遮挡顺序） |
| P0-7 | 修复两处确定性缺陷：`.branch-card` 冲突、村庄内 toast 被隐藏 | `src/style.css:1022-1039`（删）、`808`（把 `.toast` 移出隐藏组） | 低 | 进入"成因分支/治理路线"，卡片应纵向堆叠；村庄内问 NPC 取线索应出现 toast | ⚠️布局 + ⚠️交互（修复型） |

### P1 重点屏

| # | 步骤 | 涉及文件 | 风险 | 验证 | 标记 |
| --- | --- | --- | --- | --- | --- |
| P1-1 | 标题页 / 启动屏统一 | `src/styles/04-surfaces/title.css`；`src/main.js:33-72`（仅换 class）；`src/style.css:264-322` | 低：首屏观感变化明显，需一次确认 | 截图对比 `#screen-title`；未开放关卡仍为半透明不可点 | ⚠️布局（首屏） |
| P1-2 | HUD 与说话条 | `04-surfaces/hud.css`；`src/game/runner.js:127-169`；`src/style.css:109-181` | 低 | L1/L5 两种步骤数；1440×900 与 1280×720 两档 | ⚠️布局（`.steps` 允许换行） |
| P1-3 | 书柜 / 书页 | `03-components/book.css`；`src/ui/bookcase.js`、`src/ui/bookview.js`（仅 class 与 `data-skin`）；`src/style.css:1499-1735` | 中：抽屉位移、翻页动画 `steps(4)` 与 280ms 必须同步（`bookview.js:10/86`） | 打开两本书、翻到首页/末页、点图像标签跳转；`Escape`/方向键 | ⚠️交互（翻页节奏若改需重测） |
| P1-4 | 作业台纸面 | `04-surfaces/workbench.css`；`src/style.css:142-167/399-406/1634-1666/1709-1715`；`src/ui/dom.js:20`；`src/game/runner.js:196-228` | **高**：4 层覆盖链归一，纸面内边距/行高会变；`ops.js:321-347` 的 348px 假设需复核 | 6 关各进入一次作业取证；拖动滑块；台账滚动；长文本溢出 | ⚠️布局（明确会变） |
| P1-5 | 各关主线小部件纸面化 | `04-surfaces/workbench.css`；`src/levels/level1.js:700-702`（草方格）、`level2.js:324-357/422`（剖面/配水）、`level3.js:328-355`（判读）、`level4/5/6` 滑块区 | 中：深色块在米色纸上对比过强 | L1 草方格、L2 剖面复原 + 渠系配水、L3 影像判读各走一遍 | ⚠️布局（对比度） |
| P1-6 | 立绘对话层 | `04-surfaces/interview.css`；`src/game/interview.js`（class 与位置，不改状态机）；`src/style.css:1327-1496` | 中：`.vn-pt` 缩放用 `--pt-h`、`data-rank` 与 JS 内联 `zIndex` 三处耦合（`1360/1375/240`） | 首次见面、已聊、可帮忙、已完成、虎子搭话 5 种状态各看一次；窄屏 900px | ⚠️布局 |
| P1-7 | 村庄 / 室内合并 | `04-surfaces/village.css`；`src/game/villageHub.js`、`src/game/interiorHub.js`；`src/style.css:791-850` | 中：两套 `-top` 合并后标题字号/位置统一 | 进村 → 访 NPC → 进治沙站 → 返回；`npc-help/done` 角标 | ⚠️布局 |
| P1-8 | 小游戏外壳与 4 套皮肤 | `04-surfaces/minigame*.css`；`src/game/branchRunner.js`；`src/style.css:997-1075/1078-1325` | 中：各游戏内部有硬编码坐标（`kitchen3d-host`、`clay-canvas`），只改外壳不动内部 | 4 个小游戏各完成一次，含重开与"回村里" | ⚠️布局（外壳尺寸） |
| P1-9 | 结算 / 复盘 | `04-surfaces/result.css`；`src/game/runner.js:259-306`；`src/ui/radar.js`、`src/ui/replay.js`；`src/style.css:337-346/714-740` | 低：`#screen-result .wrap` 双定义需合并（860px 为准） | 完成一关看结算；含无 axes（无雷达）的分支 | ⚠️布局 |
| P1-10 | 内联静态样式回收 | `src/ui/puzzles.js:11-99`、`src/levels/level2.js:324-357`、`src/levels/level3.js:328-355`、`src/game/runner.js:287-296`；新增 `03-components/puzzle.css` | 中：`puzzles.js` 被多个关卡复用，改类名要同步所有调用点 | 逐个谜题玩法走通（配对/排序/多选/判定盘） | ⚠️布局 |

### P2 清理

| # | 步骤 | 涉及文件 | 风险 | 验证 | 标记 |
| --- | --- | --- | --- | --- | --- |
| P2-1 | 删除 `.iv-*` 面板残块，`.iv-layer` 改名 `.ui-overlay` | `src/style.css:857-995`；`src/game/interview.js:43` | 低：无引用；**唯一风险是改名漏改** | `grep -rn 'iv-' src/` 应为 0 | — |
| P2-2 | 删除 `.branch-*`（保留 `.branch-cards`/`.branch-card` 或改名为 `.pick-card`） | `src/style.css:997-1059`；`src/game/branchStages.js` | 中：`.branch-card` 是活类，改名要同步 3 处 | 成因分支/治理路线两屏 | ⚠️布局（若改名同时改结构） |
| P2-3 | 删除旧 2D 揉面样式与 `dough3d.js` | `src/style.css:1124-1129/1164-1176/1198-1223`；`src/games/dough3d.js`（整文件，已无引用） | 低 | `grep -rn 'dough3d\|knead-dough\|roll-flat'` 应为 0；蒿子面小游戏仍可完成 | — |
| P2-4 | 删除 `.manual*`、`.ops-*`、`.op-btn`、`.quote-sm`、`.kbd`、`.stage-panel.min`、`.marker.wrong`、`.vn-chip*` | `src/style.css` 对应行 | 低 | 同上 grep + 全流程 | — |
| P2-5 | 补齐缺失样式 `.vn-note`、`.slider-wrap`；移除 `bookview` 的 `appendix` 隐式回退（或显式支持） | `src/style.css`、`src/ui/bookview.js:120-148` | 低 | 人文手账"行囊与徽章"页正常 | ⚠️布局（新增样式） |
| P2-6 | 字号/字距收敛（19 档 → 7 档），响应式断点统一（620/720/900/1100 → 900/1100） | 全 `src/styles/*` | 中：像素字体在变档后可能发虚 | 逐屏截图 + 实机看"数据台账"小字 | ⚠️布局 |
| P2-7 | 回写规范：`docs/DEVELOPMENT.md` 增补"UI 组件与样式分层"小节，`src/ui/` 增补组件说明 | `docs/DEVELOPMENT.md` §8 | 低 | 文档审查 | — |

### 需要产品/团队确认后再动的项

| 项 | 现状 | 若改动的后果 |
| --- | --- | --- |
| 取证聚焦时是否隐藏入口锚点 | `.entry-anchor` 不受 `body.focus-mode` 影响，仍可点 | 隐藏会**减少一条交互路径**（取证中直接进村） |
| 村庄内是否应显示 toast | 当前被 `display:none` 吞掉 | 恢复会**增加反馈**，但也可能遮挡村庄顶部标题 |
| `.branch-card` 现行横向排列是否确认为缺陷 | 见 3.1 | 修复会**改变两屏排版**（成因分支、治理路线） |
| 是否允许修改 `index.html` | 当前只引一个 CSS | 允许后可多入口、可按屏懒加载 CSS；不允许则必须走 `@import` 内联 |
| 半像素字号（10.5/11.5/12.5px）是否合并 | 像素字体模糊风险 | 合并会**改变所有说明文字的行高与截断位置** |

---

## 6. 验收与回归清单

每次合并 P0/P1 步骤后执行：

```bash
npm run build          # 必须通过；关注 CSS 体积变化
npm run dev            # 5183 端口，配合 ?lv= / &stage= 逐段验收
```

- [ ] 6 关主流程：`?lv=1..6&stage=0` 起，逐阶段走到结算。
- [ ] 每个阶段至少要看的 4 件事：纸面内容可滚动、滑块可拖、按钮三态正常、顶栏步骤高亮正确。
- [ ] 书柜：两本书 × 首页/末页/图像标签跳转/翻页动画/Escape。
- [ ] 访谈：5 种 NPC 状态 + 虎子搭话 + 窄屏 900px。
- [ ] 村庄与室内：进入/返回、NPC 角标、场景入口锚点、`toast` 可见。
- [ ] 4 个小游戏：完成、重开、回村里。
- [ ] 结算：有/无雷达两种分支。
- [ ] 旧存档：带 `geo4.progress.v1` 的浏览器打开标题页，星级徽章正常。
- [ ] 截图对比：13 张基线截图逐张比对，标出"仅色值变化"与"布局变化"。

---

## 7. 附：本次盘点的口径与已知局限

- 选择器引用统计基于 `src/**/*.js` 的静态文本匹配，**动态拼接的类名**（如 `'card ' + tier`、`'ledger-row ' + r.tier`、`'orbit-result ' + r.tier`）按前缀人工核对过，未计入死类。
- `.hb-*`（旧手册）在补丁中已整段删除，`src/style.css` 无残留；`public/art/book/` 下的 `hb_*` 是**当前书柜使用的资源**，与旧类名无关，不可按名字误删。
- 13 张截图未覆盖：室内场景、草方格、渠系配水、结算页、面塑/收葵花小游戏。这些表面的结论来自代码与 CSS，落地时需补截图。
- 本文档只给方案，不含任何代码改动。
