# 3D 场景底板流水线

本文件记录仓库里可核实的 HD2D 3D 场景生产方式，并说明模板脚本的用法。模板只包含通用几何与导出设置，不含任何项目场景数据。

## 1. 真实流程（来自仓库代码）

```
像素贴图 (public/art/tex/*.png)
        ↓
Blender 无头脚本 tools/blender/build.py
        ↓  GLB（贴图内嵌）
public/models/*.glb
        ↓  three.js GLTFLoader
src/engine/hd2d.js（480×270 渲染目标 + 最近邻 + 移轴/暗角/颗粒）
        ↓
画面
```

关键事实：

- Blender 侧材质用 `ShaderNodeTexImage`，插值设为 `Closest`，`extension='REPEAT'`，UV 通过 Mapping Scale 平铺（`tools/blender/build.py` 的 `mat`，约 L35）。
- 地形是规则网格高度场（`terrain`，约 L117），所有贴地物件用同一个 `height(x,y)` 函数取高度；`patch` / `blob_patch` / `flat_blob` / `boulder` / `ridge` 都依赖它。
- 运行时要放置精灵/热点时，JS 侧必须复制同一套高度函数，否则会悬空或埋地。仓库在 `src/levels/level1.js` 的 `terrainH`（L15）重复实现了 Blender 的高度函数，并用 `at(x,y,lift)`（L25）换算。
- 场景变体通过对象名前缀 `A_` / `B_` / `C_` / `D_` 分组；运行时 `Hd2dScene.setVariant`（`src/engine/hd2d.js` 约 L363）按前缀切换可见性并播放生长/淡入。
- 导出设置：GLB、`export_apply=True`、`export_yup=True`、`export_texcoords=True`、`export_normals=True`、`export_materials='EXPORT'`（`tools/blender/build.py` 的 `main`，约 L1425）。
- 运行时渲染目标固定 270 行高，宽度按窗口比例计算；纹理 `NearestFilter` / `NearestMipmapNearestFilter`；后处理含移轴景深、S 曲线、暗角与轻颗粒（`src/engine/hd2d.js` 的 `POST_FRAG`，约 L14）。

## 2. 模板脚本

文件：`scripts/blender_scene_template.py`

```bash
blender -b -P scripts/blender_scene_template.py -- \
  --out out/models/scene.glb --name scene --seed 1
```

包含：

- `mat` / `mesh_obj` / `box` / `cylinder` / `terrain` / `smoothstep` / `patch` / `blob_patch` / `ridge`。
- 一个示例地形高度函数与 `A_ / B_ / C_` 三个变体组。
- 与仓库一致的 GLB 导出参数。

使用要求：

- 贴图放在脚本同级 `art/tex/` 下（脚本会读取 `../art/tex/<name>.png`）；也可以改成绝对路径参数。
- 生产场景时，把 `build()` 里的示例高度函数替换为你的地形函数，并确保 JS 侧用同一函数。
- 本模板未在缺少 Blender 的环境中验证导出；首次使用请在 Blender 内检查 GLB 尺寸、贴图与法线。

## 3. 与像素资产的衔接

- 地表贴图由 `render_manifest.py` 的 `textures` 生成，放到 `art/tex/`。
- 场景中的近景植被/道具可用像素精灵，运行时以 `THREE.Sprite` 放置，底部锚点贴地（`addSprite`，约 L318）。精灵图放在 `art/sprite/`。
- 3D 场景负责地形、道路、水体、建筑体块；像素精灵负责近景植被、动物、仪器、人物。两者共用同一套配色与光照方向。
- 运行时精灵尺寸按 `size` 换算，底部锚点默认贴地；空中物件用 `anchor: 'center'`（`addSprite`，约 L318–330）。

## 4. 验收要点

- [ ] GLB 能加载，贴图内嵌，无紫色缺失材质。
- [ ] 地形无破面，贴地物件不悬空/不埋入。
- [ ] JS 高度函数与 Blender 完全一致。
- [ ] 变体前缀正确，切换时只显示目标组。
- [ ] 270 行渲染目标下像素边缘清晰，无插值糊边。
- [ ] 精灵底部锚点与地面接触，阴影贴地。
