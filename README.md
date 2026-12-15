# 治理者 · 六地（HD2D Geo Governance）

一个以中国典型地理环境问题为主题的交互式学习游戏。玩家以调查员身份进入可旋转的低模 3D 场景，通过剖面、取样、仪器、样方、遥感与访谈收集证据，再完成成因判断、方案选择与结果复盘。

- 前端：原生 JavaScript ES Modules + Three.js
- 构建：Vite
- 美术：Blender 低模 GLB + Pillow/NumPy 逐像素素材
- 存档：浏览器 `localStorage`，无后端、无账号系统

## 本地运行

```bash
npm install
npm run dev
```

默认地址：`http://localhost:5183`

生产构建与本地预览：

```bash
npm run build
npm run preview
```

构建产物输出到 `dist/`。`public/` 中的模型、图片、音频和数据会原样复制到发布目录。

### 调试入口

```text
?lv=1&stage=0
?lv=3&stage=1
?variant=B
```

- `lv`：关卡编号
- `stage`：从指定阶段开始
- `variant`：直接切换 `A/B/C/D` 场景变体

场景中可拖动旋转视角、滚轮缩放；点击地面调查点、NPC 或入口进行交互。

## 目录结构

```text
src/
  main.js                 标题页与关卡注册
  engine/
    hd2d.js               Three.js 场景、相机、精灵、标注、变体与后处理
    audio.js              音效
  levels/
    level1.js ... level6.js
    village1.js           村庄场景与坐标/人物配置
    villageRegistry.js    村庄注册
  game/
    runner.js             阶段状态机、HUD 与模块生命周期
    ops.js                作业取证、台账与置信度
    branch.js             分支评估与存档
    branchStages.js       判因、方案与结算阶段
    branchHub.js          村庄支线与长期记忆
    interview.js          NPC 对话、半身/全身立绘
    villageHub.js         村庄交互
    interiorHub.js        室内场景
    longline.js           跨关卡长期记忆
    handbook.js           调查手册
    caseStudy.js          案例研读
  games/                  口弦、面食制作、面塑、葵花等支线小游戏
  ui/                     DOM、雷达图、回放、谜题与样式入口
  style.css               全部界面样式

public/
  models/                 GLB 场景（贴图已内嵌）
  art/                    像素精灵、立绘、场景图、UI、地表贴图
  audio/                  音频
  data/                   对比图热点等 JSON 数据

tools/
  gen_art.py              通用像素素材与场景图生成
  gen_portraits.py        对话半身立绘生成
  gen_npc.py              场景 NPC 小像生成
  gen_game_assets.py      支线小游戏素材与音频
  blender/                Blender 无头建模与 GLB 导出脚本
  asset-forge/            可复用的像素资产批处理 skill
  preview.py              最近邻放大预览

docs/
  DEVELOPMENT.md          开发原则、架构与制作规范（先读）
  level-design.md         早期关卡设计稿
  framework-upgrade.md    理论框架与分支系统升级设计
  关卡剧情与玩法设计_七关版.md
  虎子角色与剧情设计.md
  中国生态治理典型案例与地理学阐释.md
  中国生态治理案例解析_中学地理版.md
```

## 美术工具

像素工具依赖：

```bash
python -m pip install pillow numpy
```

常用命令：

```bash
# 重新生成通用像素素材（会覆盖 public/art 中对应文件）
python tools/gen_art.py

# 放大检查素材，不修改原图
python tools/preview.py public/art/sprite/sheep.png

# 批量生成自定义 manifest 资产
python tools/asset-forge/scripts/render_manifest.py \
  --manifest tools/asset-forge/manifest.example.json \
  --out /tmp/pixel-out

# 验收生成结果
python tools/asset-forge/scripts/validate_assets.py \
  --manifest tools/asset-forge/manifest.example.json \
  --out /tmp/pixel-out
```

Blender 场景脚本需要在安装 Blender 后以无头模式运行，例如：

```bash
blender -b -P tools/blender/build.py -- --level 1
```

## 开发约定

- 不提交 `node_modules/`、`dist/`、Python 缓存、AI 中间图、预览缓存和本地 IDE 状态。
- 新增静态资源放在 `public/` 对应目录，使用 `lower_snake_case` 命名。
- 关卡地形高度函数必须与 Blender 中对应函数保持一致，避免 NPC、精灵和热点悬空。
- 新 NPC 至少配置场景小像、半身立绘和默认立绘回退；全身立绘缺失时会自动回退到半身。
- 提交前执行 `npm run build`，并检查新资源是否被实际引用。

详细设计原则与新增关卡流程见 [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)。
