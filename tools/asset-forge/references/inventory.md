# 仓库真实代码盘点

盘点对象：`HD2D_GeoGovernance` 仓库内的像素美术与场景资产生产代码。只记录代码里能直接读到的事实；代码里没有的环节标注“未核实 / 未实现”，不凭印象补写。

## 1. 真实存在且可复用的环节

### 1.1 位图绘制基元

文件：`tools/pixlib.py`

| 能力 | 位置 | 说明 |
|---|---|---|
| `Pix` RGBA 位图缓冲 | `class Pix`（约 L58） | 所有素材最终是 PNG 位图，尺寸即实际像素尺寸 |
| 逐像素写点 | `px`（约 L65） | 越界自动裁剪 |
| 矩形/横线/竖线 | `rect` / `hline` / `vline`（约 L78–91） | 基础块面 |
| 直线 | `line`（约 L93） | Bresenham |
| 椭圆/椭圆轮廓 | `ellipse` / `ellipse_outline`（约 L111–125） | 动物躯干、云、石堆 |
| 多边形填充 | `poly`（约 L127） | 屋顶、船体、三角形树冠 |
| 分形噪声 + 有序抖动填充 | `fill_noise`（约 L135） | 材质与有机体 |
| 投影明暗 | `shade_region`（约 L154） | 按到光源方向的线性投影，**不是**逐像素法线 |
| 外描边 | `outline`（约 L171） | 剪影外扩 1 px 深色描边 |
| Alpha 合成 | `blit`（约 L181） | 部件叠加 |
| 最近邻整数放大 | `scaled`（约 L201） | 预览/导出放大 |
| 保存 PNG | `save`（约 L204） | 自动建目录 |
| 值噪声 / fBM / 调色板量化 | `value_noise` / `fbm` / `quantize`（约 L212–257） | 可平铺贴图、抖动 |

可复用结论：整套绘制内核与项目无关，已整理为 `scripts/pixlib.py`。

### 1.2 精灵与道具原型

文件：`tools/gen_art.py`

- 贴图：`make_texture`（约 L33）、`build_textures`（约 L61），输出 64×64 可平铺地表贴图。
- 有机体：`organic_mask`（约 L85）、`blob`（约 L92）。
- 植物：`make_shrub`（约 L111）、`make_grass`（约 L138）、`make_reed`（约 L357）、`make_tree`（约 L259，树冠为多层 blob 堆叠，不是分枝骨架）、`make_deadtree`（约 L229）。
- 动物：`make_sheep`（约 L192）、`make_goat`（约 L204）、`make_camel`（约 L216）。这三者都是椭圆 + 直线腿 + 描边的静态小图，**没有部件分层、关节链、斑纹系统或动画帧**。
- 道具：`make_stone_pile`（约 L171）、`make_signpost`（约 L241）、`make_house`（约 L269）、`make_factory`（约 L325）、`make_fence`（约 L337）、`make_cloud`（约 L368）、`make_bird`（约 L376）、`make_pump`（约 L384）、`make_pipe`（约 L394）、`make_karst_rock`（约 L404）、`make_hyacinth`（约 L438）、`make_algae_bloom`（约 L447）、`make_red_tide`（约 L462）、`make_raft`（约 L477）、`make_buoy`（约 L497）、`make_boat`（约 L510）。
- 精灵注册：`build_sprites`（约 L527）把上述函数结果按名字写入 `public/art/sprite`。
- UI：`nine_slice`（约 L567）、`button`（约 L580）、`ICONS`（约 L591）、`build_ui`（约 L699）。
- 场景插画：`sky_gradient`（约 L757）、`mountain_band`（约 L777）、`ground_band`（约 L790）、`draw_scene`（约 L798）、`build_scenes`（约 L990）、`build_skies`（约 L1035）。
- 剖面/作业图：`build_profile`（约 L1072）、`build_ops_art`（约 L1114）。

可复用结论：这些函数已被整理为 `scripts/primitives.py`（保持位图绘制方式，去掉项目路径与叙事性命名）。

### 1.3 预览

文件：`tools/preview.py`

- 读取指定素材，最近邻放大 3×，输出到 `tools/_preview`，用于肉眼检查像素细节。
- 已整理为 `scripts/preview.py`，改为 `--src/--out/--scale` 参数。

### 1.4 3D 场景与像素化渲染

文件：`tools/blender/build.py`

- 无头 Blender 低模生成，导出 GLB：`main`（约 L1425），`BUILDERS`（约 L1420）。
- 地形高度场：`terrain`（约 L117）；贴地薄片：`patch`（约 L145）、`blob_patch`（约 L164）、`flat_blob`（约 L182）；露头岩：`boulder`（约 L197）；土垄/沟岸：`ridge`（约 L222）。
- 基础体：`mat`（约 L35）、`mesh_obj`（约 L66）、`box`（约 L85）、`cylinder`（约 L96）。
- 场景变体按对象名前缀 `A_ / B_ / C_ / D_` 分组，供运行时切换。

文件：`src/engine/hd2d.js`

- Blender 坐标 → three.js：`b2t`（L5）。
- 低分辨率渲染目标 480×270（`this.rtW=480; this.rtH=270`，约 L83），最近邻过滤、像素化输出。
- 移轴/暗角/颗粒后处理：`POST_FRAG`（约 L14）。
- 精灵加载与底部锚点：`addSprite`（约 L318）。
- 变体切换与生长/淡入：`setVariant`（约 L363）。
- 贴图最近邻缓存：`_tex`（约 L399）。
- 世界坐标标注：`addHotspot`（约 L415）。

### 1.5 场景数据与识别点

- `src/levels/level1.js`：`terrainH`（L15）与 Blender 地形高度函数保持一致；`at`（L25）把 (x,y) 映射到地表高度；`scene`（L424）声明 model/sky/fog/camera/light/npc/props；`props`（L440）按 `variant` 分组。
- `src/levels/level3.js`：两张对比图（L336–341）与页面坐标识别点 `hit`（L360）；识别点数据来自 `public/data/l3_compare.json`。
- `public/data/l3_compare.json`：`hotspots` 含 `id/type/real|fake/x/y/w/h/label/note`，是仓库里唯一可核实的“识别点标注”数据形状。

## 2. 仓库中未核实 / 未实现的环节

以下内容在代码中找不到对应实现，属于本 skill 的“整理补充”，不是从仓库复制：

| 环节 | 状态 | 本包的处理 |
|---|---|---|
| 物种核对流程与参考记录 | 未实现 | 定义为 manifest 的 `species` 必填块 + 验收警告 |
| 部件分层着色 | 未实现（`gen_art.py` 动物是一次性静态绘制） | `scripts/creature.py` 的 parts/layer/ramp |
| 逐像素法线体积着色 | 未实现（只有 `shade_region` 线性投影） | `creature.py` 高度场 + 有限差分法线 |
| 关节链 / pivot / parent | 未实现 | `creature.py` 的 pivot/parent 变换 |
| 特征斑纹（条纹/斑点/花斑/端部） | 未实现（仅有调查员虎纹的硬编码线段） | `creature.py` 的 markings |
| 动物呼吸待机动画 / 帧序列 / 序列图 | 未实现 | `creature.py` 的 `render_frames` / `save_frames` |
| 树木分枝结构逻辑 | 未实现（`make_tree` 是树冠 blob 堆叠） | `scripts/tree.py` 的递归分叉/轮生/多基干 |
| 批量 manifest 生成 | 未实现（`gen_art.py` 是硬编码函数调用） | `scripts/render_manifest.py` |
| 自动验收脚本 | 未实现 | `scripts/validate_assets.py` |
| 玩法弹窗观察图 / 与场景生物同源 | 未实现 | `render_manifest.py` 的 `build_observation`，按同一 sprite 定义合成 |
| 观察图多图分页 | 未实现 | manifest `features` + `pages`，验收强制 >4 特征分页 |
| 相片转像素（带背景、高精度） | 未实现 | `scripts/photo_pixel.py` |
| 生物识别点标注 | 未实现（只有场景找不同的矩形热点） | 观察图 `hotspots` + `space: sprite` 自动换算 |

## 3. 证据边界

- 本盘点只基于仓库源码；未运行 Blender，也未验证 GLB 在运行时的实际视觉结果。
- `tools/_dev.log` 为二进制日志，未作为事实来源。
- 代码中存在但本包未逐字移植的原型（如 `draw_karst_scene`、`build_book_art`、`build_ui_theme`）可在需要时按 `gen_art.py` 的同样方式扩展，不能假设本包已覆盖全部原型。
