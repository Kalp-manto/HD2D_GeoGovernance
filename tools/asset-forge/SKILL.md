---
name: pixel-art-asset-forge
description: 当用户给出物种、植物、道具、场景、UI 或“相片转像素”等关键词，要求批量生成像素美术资产，或要求搭建 HD2D/3D 场景底板、补齐待机动画、观察图分页、识别点标注与验收时使用。读取 manifest 后按需批量出图，并强制核对真实物种、解剖结构、树木分枝逻辑与场景/观察图一致性。
---

# Pixel Art Asset Forge

把“关键词 → 像素资产”整理为可复用流水线：物种核对 → manifest → 批量绘制 → 待机动画 → 观察图/标注 → 验收。脚本只依赖 Pillow 与 NumPy，不含任何项目私有路径。

## 何时使用

- 用户给出一批物种、植物、道具、场景或 UI 名称，希望一次生成多张像素图。
- 需要给动物补“呼吸感”待机动画（帧序列 + 序列图）。
- 需要玩法弹窗/图鉴用的观察图，且必须与场景里的同一只生物完全一致。
- 需要识别点标注 JSON（真实/干扰项、坐标、说明）。
- 需要把相片转成带背景的高精度像素图。
- 需要搭建 3D 场景底板（地形高度场、贴地薄片、变体组、GLB 导出）并与像素精灵衔接。
- 需要在交付前跑自动验收（尺寸、透明、描边、配色数、动画、分页、标注越界）。

## 工作流

1. **确认真实物种**：先查公开资料，填 `species` 块（学名、公开参考链接、核对人）。模板中的 `TODO` 必须替换；无法确认时标注“未核实”，不要凭印象编造。
2. **写 manifest**：以 `manifest.example.json` 为模板，声明贴图、精灵、树木、UI、场景、相片、观察图。
3. **批量生成**：

```bash
python scripts/render_manifest.py --manifest manifest.json --out out
```

4. **自动验收**：

```bash
python scripts/validate_assets.py --manifest manifest.json --out out
```

5. **放大目检**：

```bash
python scripts/preview.py --src out --out out_preview --scale 4 --keep-tree
```

6. **按验收清单逐项复核**，尤其是物种结构、1x 辨识度、观察图与场景精灵是否同源。
7. **需要 3D 底板时**，用 `scripts/blender_scene_template.py` 生成地形/体块/变体组，并按 `references/3d-scene-pipeline.md` 在运行时对齐高度函数与精灵锚点。

## 硬性规则

- 动物必须先有真实物种核对记录，再做解剖分层。
- 每只动物默认输出 6 帧呼吸待机动画；底部锚点稳定，首尾帧可循环。
- 树木必须按真实结构生成：阔叶递归分叉、针叶中央主干+轮生侧枝、灌木多基干、枯木无叶递归枝。
- 观察图必须复用场景精灵的同一份定义（同 seed、同部件、同配色），不得另画一只。
- 单页最多 4 个识别点；特征超过 4 个必须分页，可用同一精灵的裁切特写。
- 相片像素图必须带不透明背景，长边不小于 96 px，调色板不少于 16 色。
- 资产命名统一 `lower_snake_case`。

## 参考

- `references/inventory.md`：仓库真实代码盘点与“未核实”环节。
- `references/asset-spec.md`：解剖、待机、树木、观察图、相片像素的完整规范。
- `references/3d-scene-pipeline.md`：Blender → GLB → three.js 的真实流程与衔接要点。
- `references/acceptance-checklist.md`：交付前检查清单。
- `README.md`：安装、manifest 字段、输出目录与扩展示例。
