# 验收清单

交付前逐项勾选。自动项可运行 `scripts/validate_assets.py`；人工项必须目检并记录。

## 0. 输入与命名

- [ ] manifest 能被 JSON 解析，所有 `name` 为 `lower_snake_case`。
- [ ] 每个生物/树木都有 `species.scientific_name` 与至少 2 条 `references`。
- [ ] `verified_by` / `verified_date` 已填写，不是 `TODO`。
- [ ] 没有把“未核实”的物种写成确定学名。

## 1. 解剖与辨识度

- [ ] 有机轮廓：剪影由有机形状并集构成，不是矩形/椭圆直接当剪影。
- [ ] 1 px 深色外描边连续，无断口、无悬空像素。
- [ ] 逐像素法线体积着色：同一主光方向，暗部/亮部/边缘 AO 合理。
- [ ] 部件分层正确：尾在体后、腿在体下、头在颈上、耳/角在头上、眼在最上。
- [ ] 关节链：四肢有 pivot，折线宽度递减，脚底同基线，关节无断裂。
- [ ] 斑纹绑定到具体部件，1x 下仍可分辨，不是高频噪点。
- [ ] 1x 盲看能说出至少 3 个物种特征；去色后剪影仍可辨认。
- [ ] 没有物种特征错误（角/耳/尾/驼峰/腿数/体型比例）。

## 2. 待机动画

- [ ] 每只动物都有 4–8 帧（默认 6 帧）待机动画，不是单张静态图。
- [ ] 帧文件 `sprite/idle/<name>_00.png ...` 齐全，`<name>_sheet.png` 单元尺寸一致。
- [ ] 呼吸幅度 3%–7%，头部/耳/尾有次级运动，相位错开。
- [ ] 所有帧脚底基线一致（±1 px），没有整体上下漂移。
- [ ] 首尾帧差异小、可循环；相邻帧有可测差异，不是复制帧。
- [ ] 1x 播放时不抖动、不撕裂、不出现描边闪烁。

## 3. 树木

- [ ] 阔叶/针叶/灌木/枯木四种生长型中，所选类型的骨架正确。
- [ ] 树干有锥度，根部贴地；没有漂浮树冠。
- [ ] 阔叶递归分叉、针叶中央主干+轮生、灌木多基干、枯木无叶。
- [ ] 树冠中心被填充，不是中空环。
- [ ] 1x 下能区分生长型。

## 4. 观察图与标注

- [ ] 观察图与场景精灵同源（同 seed、同 parts、同 palette），不是另画。
- [ ] 观察图有背景且不透明；长边 ≥ 96 px（推荐 128+）。
- [ ] 单页识别点 ≤ 4 个；特征 > 4 个已分页。
- [ ] 特写页从同一精灵 `crop`，没有重新绘制头部/局部。
- [ ] 标注 JSON 存在，字段 `id/type/x/y/w/h/label/note` 完整。
- [ ] `type` 仅为 `real` 或 `fake`；`fake` 确有可见差异或说明。
- [ ] 所有标注在图片范围内，不越界。
- [ ] 场景与观察图的斑纹、角、耳、尾、腿数一致。

## 5. 相片像素图

- [ ] 有背景，alpha 无不透明空洞。
- [ ] 长边 ≥ 96 px，推荐 128–256 px。
- [ ] 调色板 ≥ 16 色（推荐 24–48）。
- [ ] 源图分辨率足够，缩小后主体轮廓清晰。
- [ ] 1x 输出，展示时最近邻放大；没有双线性糊边。

## 6. 输出与工程

- [ ] 目录结构符合 `tex/sprite/sprite/idle/scene/ui/observe/data`。
- [ ] 精灵保留透明通道；观察图/相片背景不透明。
- [ ] 配色数量在约定范围内（精灵 ≤ 40，观察图 ≤ 48，场景/相片 ≤ 64）。
- [ ] `validate_assets.py` 无 error；warning 已逐条解释或修复。
- [ ] 预览图已用 `preview.py` 4× 最近邻检查。

## 7. 自动验收命令

```bash
python scripts/render_manifest.py --manifest manifest.json --out out --report out/report.json
python scripts/validate_assets.py --manifest manifest.json --out out --report out/validate.json
python scripts/preview.py --src out --out out_preview --scale 4 --keep-tree
```

`validate_assets.py` 会检查：文件齐全、尺寸、RGBA、透明通道、深色描边、配色数、动画帧数与变化、底部锚点、观察图背景、分页规则、标注越界、物种字段。
