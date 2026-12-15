# Pixel Art Asset Forge

一个可直接安装的像素美术资产流水线 skill：用 JSON manifest 批量生成贴图、精灵、树木、UI、场景插画、相片像素图、待机动画、观察图与识别点标注，并在交付前自动验收。

- 只依赖 Python 3 + Pillow + NumPy。
- 所有输入输出通过命令行参数指定，不含项目私有绝对路径。
- 3D 场景部分提供 Blender 模板与运行时衔接说明，不包含任何具体项目场景数据。

## 安装

### 方式 A：安装到当前项目

把整个 `pixel-art-asset-forge/` 目录放到项目的：

```
<project>/.trae/skills/pixel-art-asset-forge/
```

### 方式 B：安装到用户级 skill 目录

Windows：

```
C:\Users\<你的用户名>\.trae-cn\skills\pixel-art-asset-forge\
```

macOS / Linux：

```
~/.trae-cn/skills/pixel-art-asset-forge/
```

解压 zip 后确认顶层目录就是 `pixel-art-asset-forge/`，且 `SKILL.md` 位于该目录根部。

## 依赖

```bash
python -m pip install pillow numpy
```

检查：

```bash
python -c "import PIL, numpy; print(PIL.__version__, numpy.__version__)"
```

## 快速开始

```bash
cd pixel-art-asset-forge
python scripts/render_manifest.py --manifest manifest.example.json --out out
python scripts/validate_assets.py --manifest manifest.example.json --out out
python scripts/preview.py --src out --out out_preview --scale 4 --keep-tree
```

示例会生成 3 张贴图、6 个精灵（含 3 只带 6 帧呼吸待机的动物）、2 棵树、3 个 UI、2 张场景缩略图、1 组两页观察图与标注 JSON。

先看这几张：

```
out/sprite/sheep.png
out/sprite/idle/sheep_sheet.png
out/sprite/poplar.png
out/observe/sheep_observe_p1.png
out/observe/sheep_observe_p2.png
out/data/sheep_observe.json
```

## Manifest 结构

顶层字段：

| 字段 | 类型 | 说明 |
|---|---|---|
| `defaults` | object | `seed` 默认随机种子 |
| `textures` | array | 可平铺地表贴图 |
| `sprites` | array | 精灵、动物、道具、UI 图标 |
| `trees` | array | 结构树（等价于 `kind: "tree"` 的精灵） |
| `ui` | array | 9-slice 面板、按钮、图标 |
| `scenes` | array | 场景缩略图 |
| `photos` | array | 相片转像素 |
| `observations` | array | 观察图分页 + 识别点标注 |

### 贴图

```json
{
  "name": "sand",
  "colors": ["#ead4a8", "#dfc798", "#d2ba8a", "#c4ab7c"],
  "seed": 11,
  "freq": 5,
  "ripple": [0.2, 11, 0.18],
  "cracks": 0,
  "specks": 36,
  "size": 64
}
```

`ripple` 为 `[强度, 周期, 倾斜]`；`cracks`/`specks` 为裂缝/斑点数量。

### 精灵

通用字段：`name`、`kind`、`seed`、`size`、`palette`、`opaque`、`max_colors`。

支持的 `kind`：

```
shrub, grass, rock, stone_pile, deadtree, signpost, tree_blob,
house, factory, fence, reed, cloud, bird, pump, pipe,
karst_rock, hyacinth, algae_bloom, red_tide, raft, buoy, boat,
shadow, creature, tree
```

`creature` 使用部件系统：

```json
{
  "name": "sheep",
  "kind": "creature",
  "size": [32, 26],
  "species": {
    "common_name": "绵羊",
    "scientific_name": "Ovis aries",
    "references": ["https://en.wikipedia.org/wiki/Sheep"],
    "verified_by": "TODO",
    "verified_date": "TODO"
  },
  "idle": { "frames": 6, "fps": 6, "breath": 0.045 },
  "parts": [
    {
      "id": "body",
      "shape": "ellipse",
      "center": [16, 14],
      "radius": [8, 5.6],
      "ramp": ["#c8bfa8", "#ded6c2", "#f2ecdc", "#fbf8ee"],
      "pivot": [16, 18],
      "breath": 0.045,
      "layer": 3,
      "markings": [
        { "type": "patches", "freq": 4, "threshold": 0.6,
          "color": "#f6f1e2", "opacity": 0.55 }
      ]
    }
  ]
}
```

部件字段：

| 字段 | 说明 |
|---|---|
| `shape` | `ellipse` / `rect` / `poly` / `limb` |
| `center` + `radius` | 椭圆；`angle` 为局部旋转角度 |
| `rect` 或 `center`+`size` | 矩形；`angle` 同上 |
| `points` | 多边形顶点或肢体折线 |
| `width` / `width_end` | 肢体根/梢宽度 |
| `ramp` | 由暗到亮的色带，驱动法线体积着色 |
| `shade` | `false` 时使用色带中间色（眼球等） |
| `pivot` | 关节/变换中心 |
| `parent` | 父部件 id，形成关节链 |
| `breath` / `bob` / `sway` / `phase` | 待机动画通道 |
| `layer` | 绘制顺序（小的先画） |
| `markings` | `stripes` / `spots` / `patches` / `band` / `tip` |

`idle.frames` 默认 6；每只动物都会输出 `sprite/idle/<name>_00.png ...` 与 `<name>_sheet.png`。

### 树木

```json
{
  "name": "poplar",
  "kind": "tree",
  "seed": 108,
  "size": [40, 56],
  "habit": "broadleaf",
  "palette": ["#a8bc74", "#86a058", "#648044", "#44602f", "#2c4428"],
  "trunk": ["#a88463", "#8a6e50", "#6a5238"],
  "species": { "...": "..." }
}
```

`habit`：`broadleaf` / `conifer` / `shrub` / `dead`。

### UI

```json
[
  { "name": "panel", "kind": "nine_slice", "size": 48, "border": 12 },
  { "name": "btn", "kind": "button" },
  { "name": "search", "kind": "icon" }
]
```

`icon` 可选：`search, beaker, scale, tool, check, cross, star, arrow, lock, book`。

### 场景

```json
{ "name": "thumb_desert", "kind": "scene", "scene": "desert", "size": [160, 90] }
```

`scene`：`desert` / `saline` / `river` / `lake` / `sea`。

### 相片像素图

```json
{
  "name": "photo_site",
  "source": "photos/site.jpg",
  "size": [128, 128],
  "palette_size": 24,
  "dither": true,
  "background": "#202020",
  "fit": "cover"
}
```

`background` 必填；`size` 长边建议 ≥ 96；`palette_size` ≥ 16。

### 观察图

```json
{
  "name": "sheep_observe",
  "size": [128, 96],
  "features": ["羊毛", "头部", "耳", "眼", "四肢"],
  "background": {
    "type": "sky_ground",
    "sky": ["#b7d3e0", "#efe6c8"],
    "horizon": 0.72,
    "ground": "#c9c2a8"
  },
  "pages": [
    {
      "sprite": "sheep",
      "scale": 3,
      "at": [64, 86],
      "anchor": "bottom",
      "hotspots": [
        { "id": "wool", "type": "real", "space": "sprite",
          "x": 7, "y": 8, "w": 18, "h": 12,
          "label": "体表羊毛", "note": "覆盖躯干的卷曲毛被" }
      ]
    },
    {
      "sprite": "sheep",
      "crop": [18, 4, 16, 14],
      "scale": 5,
      "at": [64, 48],
      "anchor": "center",
      "hotspots": []
    }
  ]
}
```

- `sprite` 必须引用 `sprites`/`trees` 中已有的名字；观察图复用该定义，保证与场景一致。
- `hotspots` 默认页面坐标；`space: "sprite"` 时按精灵坐标自动换算。
- `features` 超过 4 个时至少 2 页（验收脚本强制）。
- 背景类型：`sky_ground`（默认）、`color`、`image`。

## 输出目录

```
out/
  tex/<name>.png
  sprite/<name>.png
  sprite/idle/<name>_00.png ... <name>_sheet.png
  scene/<name>.png
  ui/<name>.png
  observe/<name>_p1.png ...
  data/<name>.json
```

## 命令行

```bash
# 全量
python scripts/render_manifest.py --manifest m.json --out out

# 只生成部分资产
python scripts/render_manifest.py --manifest m.json --out out --only sheep,poplar

# 只检查不写文件
python scripts/render_manifest.py --manifest m.json --out out --dry-run

# 验收（有 error 时退出码 1）
python scripts/validate_assets.py --manifest m.json --out out --report out/validate.json

# 严格模式（warning 也算失败）
python scripts/validate_assets.py --manifest m.json --out out --strict

# 最近邻放大目检
python scripts/preview.py --src out --out out_preview --scale 4 --keep-tree
```

## 3D 场景

```bash
blender -b -P scripts/blender_scene_template.py -- \
  --out out/models/scene.glb --name scene --seed 1
```

模板包含地形高度场、贴地薄片、体块与 `A_/B_/C_` 变体组，导出参数与仓库一致。详见 `references/3d-scene-pipeline.md`。

## 真实代码来源与整理补充

**来自仓库真实代码并已整理：**

- `scripts/pixlib.py`：位图核、调色板、噪声/抖动、描边、blit、最近邻放大。
- `scripts/primitives.py`：贴图、灌木/草/岩石/石堆、枯木/路牌、房屋/工厂/围栏/芦苇、云/鸟、泵/管、喀斯特岩/水葫芦/藻斑/赤潮、筏/浮标/船、阴影、9-slice/按钮/图标、场景缩略图。
- `scripts/preview.py`：最近邻预览（原 `tools/preview.py`）。
- `scripts/blender_scene_template.py`：Blender 几何/材质/地形/贴地薄片/导出参数（原 `tools/blender/build.py` 的通用部分）。

**仓库中未找到、由本 skill 整理补充：**

- `scripts/creature.py`：部件分层、逐像素法线体积着色、关节链、斑纹、呼吸待机帧。
- `scripts/tree.py`：阔叶递归分叉、针叶轮生、灌木多基干、枯木骨架。
- `scripts/render_manifest.py`：manifest 批处理、同源观察图、分页、标注换算。
- `scripts/photo_pixel.py`：相片转像素（带背景、调色板量化）。
- `scripts/validate_assets.py`：自动验收。
- `manifest.example.json` 与 `references/` 中的规范/清单。

证据边界与逐条代码位置见 `references/inventory.md`。

## 限制

- 3D 模板只生成通用底板，不包含任何项目场景数据；首次在 Blender 中运行需目检 GLB。
- `primitives.py` 中部分原型是固定尺寸（如房屋 56×46、船 40×22），manifest 的 `size` 只对可缩放原型生效。
- 相片像素图不做语义分割，主体与背景的取舍由源图和 `background`/`fit` 参数决定。
- 自动验收能查结构性问题，不能替代人工的物种特征与 1x 辨识度检查。
