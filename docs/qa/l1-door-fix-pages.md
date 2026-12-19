# 第一关开场：门洞穿模修复 + GitHub Pages 部署准备

分支 `feat/l1-story`。本次只动第一关开场与构建配置：不改第 2–6 关、不改存档键
（`geo4.story.v1` / `geo4.progress.v1`）、不改 timeline 时序。

## 一、门洞横条是什么

不是列车模型互相穿模，而是**站台雨棚太低**：

| 量 | 值（three 坐标） |
| --- | --- |
| 车内眼位（车门相位） | y 8.6 |
| 门洞上沿 | y 9.6（z −14.1） |
| 视线穿过洞口上沿后继续上扬 | z −17.3 处 y≈10.1；z −23.6 处 y≈11.2 |
| 雨棚最低处 `canopy_roof_2`（前沿板） | y 9.64，z −17.36..−17.22 |
| 雨棚底面 `canopy_roof_1` | y 9.92，z −23.60..−17.20 |

所以从车内往外看，门洞上方那一条横带 = 雨棚前沿板 + 棚底（背光，呈暗色）。
另外两组构件也落在洞口投影里：

- `canopy_column_3`（x −14，z −20.5，高 2.72..10.16）：投影到洞口左侧，像一根柱子立在门里；
- `lamp_post_2` / `lamp_head_2`（x −12）：正对门洞中线，像一根黑杆插在洞口正中；
- 站外电线杆原本间距 10，必然有一根投影落在洞口正中（同一类问题，一并处理）。

## 二、定位方法（可重复）

1. 调试入口：`?prologue=1` 直达第一关开场，`?cut=<phase>` 等价于 `?storyhold=<phase>`，
   冻结在指定分镜。门洞用 `?prologue=1&cut=door`（车门已开 95°）。
2. 射线枚举：把相机摆到车门相位眼位 `DOOR_EYE = (−12, 8.6, −8.0)`、`fov 52`，
   在门洞开口平面（x −13.05..−10.95 / y 4.55..9.45）打网格射线，
   输出「首个命中网格名 + 距离」。修复前（节选，`|` 后为距离）：

```
y=9.45  canopy_roof_2|9.4  canopy_roof_2|9.4  ...  canopy_roof_2|9.4   ← 整行都是雨棚横条
y=9.10  canopy_column_3|12.4  ·  ·  ·  ·  ·  ·
y=8.40  canopy_column_3|12.4  outdoors|296.7  outdoors|295.3  ...  outdoors|30.0
y=6.30  canopy_column_3|13.2  platform_slab|17.1  ...
y=5.60  platform_slab|13.8  ...
y=4.55  car_step_post_r1|8.1  platform_slab|10.9  ...
```

细分网格（0.08 × 0.1，共 1500 条）统计修复前的非背景命中：
`canopy_roof_2` 77 条、`canopy_column_3` 133 条、`canopy_column_base_3` 4 条、
`lamp_head_2` 6 条、`lamp_post_2` 1 条。

> 注意：AABB 净空盒判据在修复前后都是 0 —— 横条在洞口**外**的雨棚上（z −17.3），
> 并不占门洞体积。所以单靠 AABB 抓不到这类「横在门口」的穿模，必须补视线判据。

## 三、修复内容

**已写回源模型**（艺术总监 `l1-prologue-canopy-fix.patch`，SHA-256
`8c11d37b7df824f31a55bcf51ef89c0de5f0fc3f69dada2ccf1487676bbd453b`）：

| 改动 | 源模型 `tools/blender/build_prologue.py` | 结果 |
| --- | --- | --- |
| 雨棚抬升 | `LIFT = 1.9`，`canopy_roof` / `canopy_ribs`（棚板、檐板、肋条）整体 +1.9 | 棚底 9.64 → 11.54，高过视线在棚底远端的高度 11.2 |
| 立柱左移 | `COL_DX = -1.5`，6 根立柱与柱础 x −30+8k → −31.5+8k | 3 号立柱 −14 → −15.5，投影移出洞口左边界 −13.2 |
| 立柱接棚 | 柱身 z 顶 10.16 → 10.16+LIFT，柱帽 +LIFT | 仍与棚底相接，等间距 8 不变 |
| 吊牌吊杆 | 底端锚定 7.9，顶端拉到 11.95 | 牌面高度不变，吊杆接到新棚底 |
| 2 号灯柱 | x −12 → −16.6 | 让开门洞中线 |

新 `public/models/prologue/prologue1.glb`：206,220 B，SHA-256
`ad08027b32fc5937ea877181882a22bf0912bea8c20c4c49378d9480d92e3383`。

**运行时补偿已全部删除**（`openDoorSightline` / `stretchFromBottom` / `CANOPY_LIFT` /
`COLUMN_DX` / `LAMP_DX` 均已移除），否则会在已修正的模型上二次抬升。
站外电线杆仍是游戏侧程序化杆件，保留间距 10 → 20（x −44..26，最近一根相对门洞中线
偏移 8 单位）。

## 四、验收检查（可重复，验收值 0）

`src/story/level1.js` → `doorClearance(refs, opts)`；DEV 下 `buildPrologue1` 暴露
`window.__l1DoorCheck()`，调用后自动还原相机，不影响正在播的演出。

两条判据：

1. **净空（AABB）**：门洞内缩盒 `x −13.15..−10.85, y 4.55..9.50, z −14.35..−13.99`
   （随 `train.matrixWorld` 变换）与场景所有**可见**网格求交（父级隐藏的也排除），
   排除门板/车梯/门洞面板自身（`DOOR_SELF = /^(door_car_[lr]|step_car_r|car_step_post_r|car_doorway)/`）。
   内缩 0.05–0.15 是为了避开「门框/腰线贴着洞口边」的浮点贴合误报。
2. **视线**：把相机摆到车门相位（`DOOR_EYE` / `DOOR_LOOK` / fov 52），从门洞开口打
   25 × 39 = 975 条射线，首个命中只允许：天空（无命中）、`outdoors`（室外地面与沙丘）、
   `platform_slab` / `platform_joints`（站台地面）、门洞自身构件；其余一律算「横在门口」。

复检结果（`docs/qa/l1-first-person/door-check.json`）：

```json
{
  "pass": true,
  "aperture": "x -13.15..-10.85 y 4.55..9.50 z -14.35..-13.99",
  "clipped": [],
  "sightline": [
    "Mesh@outdoors  374  ray 28.6",
    "platform_slab  274  ray 11.1",
    "sky  177  ray ∞",
    "door_car_r_1  111  ray 6.3",
    "platform_joints  35  ray 11.0",
    "car_step_post_r1  4  ray 8.0"
  ],
  "blockedBy": [],
  "samples": { "rays": 975, "blocked": 0 }
}
```

复现：

```
npm run dev
# 浏览器打开 http://localhost:5183/?prologue=1&cut=door
# DevTools 控制台执行：__l1DoorCheck()
```

## 五、截图

目录 `docs/qa/l1-first-person/`：

| 文件 | 内容 |
| --- | --- |
| `door-before-bar.png` | 修复前：门洞上方那条雨棚暗带（对照） |
| `door-inside.png` | 修复后：车内向外看，门洞干净 |
| `door-close.png` | 修复后：门洞正视特写（含踏板、门槛） |
| `door-platform.png` | 修复后：站台侧 3/4，门洞、车梯、腰线正常 |
| `flow-natural-end.png` | 自然播完的落点（第一章卡片，0 console error） |

## 六、GitHub Pages 部署准备

### 新增 `vite.config.js`

- `base` 取值顺序：`VITE_BASE` > CI 的 `GITHUB_REPOSITORY`（自动取仓库名）> `/`。
  即 Actions 里无需额外配置就是 `/HD2D_GeoGovernance/`，本地 `npm run dev` / `npm run build`
  仍是根路径，调试习惯不变。
- `rebasePublicPaths` 插件（`apply: 'build'`，`generateBundle`）：把产物 JS/CSS 里
  `'/art/…'`、`'/models/…'`、`'/audio/…'`、`'/fonts/…'` 这类绝对字面量统一加上 base 前缀
  （src/ 里有上百处，含模板字符串拼接，逐个改成 `import.meta.env.BASE_URL` 不现实）。
  本次产物改写命中 300 处，改写后剩余未加前缀的绝对资源路径为 0。
- `index.html` 的 `/fonts/...`、`/src/...` 由 Vite 按 base 自动改写。

### 新增 `.github/workflows/deploy.yml`

`npm ci` → `npm run build` → `actions/configure-pages@v5` → `actions/upload-pages-artifact@v3`
→ `actions/deploy-pages@v4`；权限 `contents: read` / `pages: write` / `id-token: write`；
`concurrency: pages` 串行化；触发为 push 到 `main` 与手动 `workflow_dispatch`。
首次使用需在仓库 Settings → Pages → Source 选 “GitHub Actions”。

### 本地子路径实测

`VITE_BASE=/HD2D_GeoGovernance/ npm run build`，用静态服务器模拟仓库子路径
（`/tmp/pages/HD2D_GeoGovernance -> dist`，`python3 -m http.server`）：

| URL | 状态 |
| --- | --- |
| `/HD2D_GeoGovernance/` | 200 |
| `/HD2D_GeoGovernance/fonts/fusion-pixel/fusion-pixel.css` | 200 |
| `/HD2D_GeoGovernance/art/scene/thumb_desert.png` | 200 |
| `/HD2D_GeoGovernance/models/prologue/prologue1.glb` | 200 |
| `/HD2D_GeoGovernance/models/prologue/train_loco.glb` | 200 |
| `/HD2D_GeoGovernance/models/prologue/train_car.glb` | 200 |
| `/HD2D_GeoGovernance/audio/kouxian_loop.wav` | 200 |
| `/HD2D_GeoGovernance/audio/kouxian_chart.json` | 200 |

同子路径下用 Chrome 跑三个场景（`/`、`?lv=1&cut=door`、`?lv=2`）：
4xx/5xx = 0，console error = 0，画面正常（标题页六张缩略图、像素字体、开场门洞均正常加载）。

`npm run build`（默认根路径）同样通过，仅有既有的「单 chunk 超过 500 kB」告警。

## 七、改动文件

```
src/story/level1.js                 doorClearance 检查 + 节点命名 + 电线杆间距（运行时补偿已删除）
src/game/story.js                  ?cut=<phase> 作为 ?storyhold=<phase> 的别名
src/main.js                        ?prologue=1 直达第一关开场
vite.config.js                     新增：base + 构建期公共路径改写
.github/workflows/deploy.yml       新增：GitHub Pages 构建与部署
public/models/prologue/prologue1.glb   雨棚修复后的重新导出（206,220 B）
tools/blender/build_prologue.py    源模型：雨棚 LIFT/COL_DX、吊杆拉伸、2 号灯柱 −16.6
docs/qa/l1-first-person/           截图与 door-check.json
```
