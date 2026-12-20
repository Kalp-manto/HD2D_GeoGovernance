import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/** Blender 坐标 (x, y, z) → three.js 坐标 (x, z, -y) */
export const b2t = (p) => new THREE.Vector3(p[0], p[2], -(p[1] ?? 0));

/** 原有像素装饰件的 3D 替代；size 是原精灵在世界中的宽度。 */
const SPRITE_KIT = {
  rock_small: { model: 'rock_small', width: 0.72 },
  karst_rock: { model: 'rock_karst', height: 0.52 },
  stone_pile: { model: 'stone_pile', width: 0.78 },
  fruit_tree: { model: 'tree_fruit', height: 1.0, hidePrefixes: ['B_fruit_'] },
  factory: {
    model: 'factory', width: 1.0,
    hideAt: [{ prefixes: ['factory_', 'froof_', 'chimney_'], x: -64, y: 36, radius: 12 }],
  },
  hyacinth: { model: 'hyacinth', width: 1.35, water: true },
  weather_tower: { model: 'weather_station', height: 2.0 },
  raft: { model: 'aqua_raft', width: 1.0, water: true },
  buoy: { model: 'buoy', height: 1.5, water: true },
  red_tide: { model: 'red_tide', width: 1.0, water: true },
  algae_bloom: { model: 'algae', width: 1.0, water: true },
  signpost: { model: 'signpost', height: 1.0 },
  pipe: { model: 'pipe_module', width: 1.2 },
  fence: { model: 'fence_module', width: 1.15 },
  inst_tripod: { model: 'instrument_tripod', height: 1.1 },
  inst_anemo: { model: 'weather_station', height: 1.35 },
  rotat_sign: { model: 'signpost', height: 1.05 },
  tumbleweed: { model: 'tumbleweed', width: 0.8 },
  reed: { model: 'reed_clump', height: 1.15 },
  shrub_dry: { model: 'shrub_dry', height: 0.9 },
  shrub_dead: { model: 'shrub_dead', height: 0.9 },
  poplar: { model: 'tree_poplar', height: 1.65 },
  deadtree: { model: 'tree_deadtree', height: 1.2 },
  sheep: { model: 'animal_sheep', height: 1.0 },
  goat: { model: 'animal_goat', height: 1.0 },
  camel: { model: 'animal_camel', height: 2.2 },
  grass_dry: { model: 'grass_dry', height: 0.65 },
  grass_recover: { model: 'grass_recover', height: 0.65 },
  seedling: { model: 'seedling', height: 0.50 },
  shrub_band: { model: 'shrub_band', width: 1.0 },
  shrub_deadband: { model: 'shrub_deadband', width: 1.0 },
  pump: { model: 'pump', height: 1.1 },
  well_cluster: { model: 'well_cluster', width: 0.85 },
};

function withModelKit(p, level) {
  if (p.model || !p.sprite) return p;
  const rawKey = level?.key ?? level?.id ?? level?.model?.match(/(?:level|teach)(\d)/)?.[1];
  const levelId = Number(String(rawKey ?? '').match(/\d+/)?.[0]) || rawKey;
  let kit = SPRITE_KIT[p.sprite];
  if (p.sprite === 'boat') {
    kit = { model: levelId === 6 || levelId === 'sea' ? 'boat_coast' : 'boat_lake', width: 1.0, water: true };
  } else if (p.sprite === 'house' && !p.model) {
    const region = { desert: 'desert', saline: 'desert', karst: 'karst', river: 'river', lake: 'lake', sea: 'coast' }[levelId]
      || { 1: 'desert', 2: 'desert', 3: 'karst', 4: 'river', 5: 'lake', 6: 'coast' }[levelId];
    if (region) kit = { model: `house_${region}`, width: 0.9 };
  }
  if (!kit) return p;
  const spec = {
    ...p,
    model: `/models/kit/${kit.model}.glb`,
    fallbackSprite: p.sprite,
  };
  if (kit.width && p.size) spec.width = p.size * kit.width;
  if (kit.height && p.size) spec.height = p.size * kit.height;
  if (kit.hidePrefixes && !spec.replacePrefixes) spec.hidePrefixes = kit.hidePrefixes;
  if (kit.hideAt) {
    spec.hideAt = kit.hideAt.filter((r) => !p.at || Math.hypot(p.at[0] - r.x, p.at[1] - r.y) <= r.radius);
  }
  if (kit.water && Array.isArray(p.at) && p.at[2] < -1.2) {
    // 原河岸精灵用河床高度；水面模型需要统一抬到水面附近。
    spec.at = [p.at[0], p.at[1], -0.28];
    spec.water = true;
  }
  return spec;
}

const POST_VERT = /* glsl */`
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const POST_FRAG = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform sampler2D tDiffuse;
uniform vec2 uTexel;
uniform float uTilt;
uniform float uTime;
uniform float uFlash;
uniform vec3  uTint;

vec3 sampleBlur(vec2 uv, float r) {
  vec3 s = texture2D(tDiffuse, uv).rgb * 0.28;
  s += texture2D(tDiffuse, uv + vec2(0.0,  r)).rgb * 0.18;
  s += texture2D(tDiffuse, uv + vec2(0.0, -r)).rgb * 0.18;
  s += texture2D(tDiffuse, uv + vec2( r * 0.7, 0.0)).rgb * 0.12;
  s += texture2D(tDiffuse, uv + vec2(-r * 0.7, 0.0)).rgb * 0.12;
  s += texture2D(tDiffuse, uv + vec2( r * 0.5,  r * 0.5)).rgb * 0.06;
  s += texture2D(tDiffuse, uv + vec2(-r * 0.5, -r * 0.5)).rgb * 0.06;
  return s;
}

void main() {
  vec2 uv = vUv;
  vec3 col = texture2D(tDiffuse, uv).rgb;

  // 移轴景深：画面上下缘轻微虚化，强化微缩模型感
  float d = abs(uv.y - 0.56);
  float amt = smoothstep(0.16, 0.62, d) * uTilt;
  if (amt > 0.001) {
    vec3 blur = sampleBlur(uv, uTexel.y * (1.0 + amt * 3.0));
    col = mix(col, blur, clamp(amt, 0.0, 0.85));
  }

  // 大气色彩分级（暖高光 / 冷暗部）
  col = pow(col, vec3(0.94, 0.98, 1.05));
  col *= vec3(1.05, 1.0, 0.94);
  col = mix(col, col * col * (3.0 - 2.0 * col), 0.16);   // 轻 S 曲线

  // 暗角
  vec2 q = uv - 0.5;
  float vig = smoothstep(0.86, 0.28, length(q * vec2(1.12, 1.0)));
  col *= mix(0.78, 1.0, vig);

  // 极轻颗粒，避免大面积色带
  float n = fract(sin(dot(uv * vec2(1024.0, 768.0) + uTime, vec2(12.9898, 78.233))) * 43758.5453);
  col += (n - 0.5) * 0.018;

  col = mix(col, uTint, uFlash);
  gl_FragColor = vec4(col, 1.0);
}`;

export class Hd2dScene {
  constructor(container, markerLayer) {
    this.container = container;
    this.markerLayer = markerLayer;
    this.canvas = document.createElement('canvas');
    container.appendChild(this.canvas);

    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, alpha: false });
    this.renderer.setPixelRatio(1);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(25, 16 / 9, 0.1, 1200);

    this.rtW = 480;
    this.rtH = 270;
    this.rt = new THREE.WebGLRenderTarget(this.rtW, this.rtH, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: true,
      stencilBuffer: false,
    });

    this.postMat = new THREE.ShaderMaterial({
      vertexShader: POST_VERT,
      fragmentShader: POST_FRAG,
      uniforms: {
        tDiffuse: { value: this.rt.texture },
        uTexel: { value: new THREE.Vector2(1 / this.rtW, 1 / this.rtH) },
        uTilt: { value: 0.55 },
        uTime: { value: 0 },
        uFlash: { value: 0 },
        uTint: { value: new THREE.Color(1, 1, 1) },
      },
      depthTest: false,
      depthWrite: false,
    });
    this.quadScene = new THREE.Scene();
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.postMat);
    quad.frustumCulled = false;
    this.quadScene.add(quad);
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.camState = { radius: 96, phi: 0.72, theta: 0.0, target: new THREE.Vector3(0, 0, 0) };
    this.drag = { active: false, x: 0, y: 0, theta: 0, phi: 0 };
    this._camTween = null;

    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.dynamic = new THREE.Group();
    this.scene.add(this.dynamic);

    this.hotspots = [];
    this.markers = [];
    this.tappables = [];
    this.npc = null;
    this.frameCbs = [];
    this.focusLock = false;
    this.idleDrift = true;
    this.clock = new THREE.Clock();
    this.time = 0;
    this._boundLoop = this._loop.bind(this);
    this._onResize = () => this.resize();

    this._addLights();
    this._bindInput();
    this.resize();
    window.addEventListener('resize', this._onResize);
    this._raf = requestAnimationFrame(this._boundLoop);
  }

  _addLights() {
    this.hemi = new THREE.HemisphereLight(0xbdd3e0, 0x6b5a3e, 0.85);
    this.scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(0xfff2d6, 2.7);
    this.sun.position.set(-70, 95, 55);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -110; sc.right = 110; sc.top = 110; sc.bottom = -110;
    sc.near = 1; sc.far = 320;
    this.sun.shadow.bias = -0.0007;
    this.sun.shadow.normalBias = 0.05;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    this.fill = new THREE.DirectionalLight(0x8fb6d0, 0.55);
    this.fill.position.set(80, 40, -60);
    this.scene.add(this.fill);
  }

  _bindInput() {
    const c = this.canvas;
    c.addEventListener('pointerdown', (e) => {
      const hit = this._pickNpc(e);
      if (hit?.villagerId) this.onVillagerTap?.(hit.villagerId);
      else if (hit?.entry) this.onEntryTap?.(hit.entry);
      else if (hit && this.onNpcTap) this.onNpcTap();
      if (this.focusLock) return;
      this._camTween = null;
      this.drag.active = true;
      this.drag.x = e.clientX;
      this.drag.y = e.clientY;
      this.drag.theta = this.camState.theta;
      this.drag.phi = this.camState.phi;
      c.classList.add('dragging');
      c.setPointerCapture(e.pointerId);
    });
    c.addEventListener('pointermove', (e) => {
      if (!this.drag.active) return;
      const dx = (e.clientX - this.drag.x) / window.innerWidth;
      const dy = (e.clientY - this.drag.y) / window.innerHeight;
      // 水平方向不设死角：可以整圈绕看
      this.camState.theta = this.drag.theta - dx * 1.2;
      // 垂直方向只避开钻到地面以下
      this.camState.phi = Math.max(0.10, Math.min(1.50, this.drag.phi + dy * 0.7));
    });
    const up = (e) => {
      this.drag.active = false;
      c.classList.remove('dragging');
      try { c.releasePointerCapture(e.pointerId); } catch (_) {}
    };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', (e) => {
      if (this.focusLock) return;
      e.preventDefault();
      const minR = this.camState.minRadius ?? 58;
      const maxR = this.camState.maxRadius ?? 150;
      this.camState.radius = Math.max(minR, Math.min(maxR, this.camState.radius + e.deltaY * 0.05));
    }, { passive: false });
  }

  /** 场景像素 SP 固定为 2 逻辑 px：渲染缓冲与 RT 都是视口的 1/2，canvas 以整数 2× 铺满。
      这样 UI 的 1px 颗粒与场景的 2px 颗粒倍数关系恒定，移动时不会闪烁。 */
  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const rtW = Math.max(1, Math.floor(w / 2));
    const rtH = Math.max(1, Math.floor(h / 2));
    this.renderer.setSize(rtW, rtH, false);
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';
    this.camera.aspect = w / h;
    this.rtW = rtW;
    this.rtH = rtH;
    this.rt.setSize(this.rtW, this.rtH);
    this.postMat.uniforms.uTexel.value.set(1 / this.rtW, 1 / this.rtH);
    this.camera.updateProjectionMatrix();
  }

  async load(level, opts = {}) {
    const onProgress = typeof opts.onProgress === 'function' ? opts.onProgress : null;
    const props = level.props || [];
    const villagers = level.villagersVillageOnly ? [] : (level.villagers || []);
    // 进度粒度：地形模型 1 + 摆件 + 虎子 + 村民
    const total = 1 + props.length + (level.npc ? 1 : 0) + villagers.length;
    let done = 0;
    const tick = () => {
      done += 1;
      onProgress?.(total ? Math.min(1, done / total) : 1);
    };
    this.level = level;
    this.clearAll();
    this.variant = 'A';
    this.camState.radius = level.camera?.radius ?? 96;
    this.camState.phi = level.camera?.phi ?? 0.72;
    this.camState.theta = level.camera?.theta ?? 0;
    this.camera.fov = level.cameraFov ?? 25;
    this.camera.updateProjectionMatrix();
    this.resize();
    if (level.camera?.target) this.camState.target.set(...b2t(level.camera.target).toArray());

    // 天空与雾：同一套天空底板，按关卡气候调色
    this.setSky(level.sky, level.skyTint);
    const fogCol = new THREE.Color(level.fog ?? 0xc9d2c8);
    this.scene.fog = new THREE.Fog(fogCol, level.fogNear ?? 150, level.fogFar ?? 460);
    this.renderer.setClearColor(fogCol, 1);
    if (level.light) {
      if (level.light.sun) this.sun.color.set(level.light.sun);
      if (level.light.sunIntensity) this.sun.intensity = level.light.sunIntensity;
      if (level.light.dir) this.sun.position.set(...level.light.dir);
      if (level.light.ambient) this.hemi.color.set(level.light.ambient);
      if (level.light.hemiIntensity) this.hemi.intensity = level.light.hemiIntensity;
      if (level.light.fill) this.fill.color.set(level.light.fill);
    }
    if (this.roomLight) {
      this.scene.remove(this.roomLight);
      this.roomLight.dispose?.();
      this.roomLight = null;
    }
    if (level.roomLight) {
      const [x, y, z, intensity = 26, distance = 16] = level.roomLight;
      this.roomLight = new THREE.PointLight(0xffd7a0, intensity, distance, 1.7);
      this.roomLight.position.set(x, y, z);
      this.scene.add(this.roomLight);
    }

    const gltf = await new Promise((res, rej) => new GLTFLoader().load(level.model, res, undefined, rej));
    this.model = gltf.scene;
    this.variants = { A: [], B: [], C: [], D: [] };
    this.model.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          if (!m) continue;
          if (m.map) {
            m.map.magFilter = THREE.NearestFilter;
            m.map.minFilter = THREE.NearestMipmapNearestFilter;
            m.map.anisotropy = 1;
          }
          m.roughness = Math.min(1, (m.roughness ?? 1) * 0.95 + 0.05);
        }
      }
      // 按对象名前缀归入场景变体组（Blender 侧以 A_ / B_ / C_ / D_ 命名）
      const key = o.name?.[0];
      if (o.isMesh && this.variants[key] && o.name[1] === '_') {
        o.userData.baseScale = o.scale.clone();
        this.variants[key].push(o);
        o.visible = key === this.variant;
      }
    });
    this.root.add(this.model);
    tick();

    // 室内“娃娃屋”剖面：按配置隐藏屋顶/近侧墙，避免斜俯视时外壳挡住家具。
    if (level.hideMeshes?.length) this.hideModelMeshes(level.hideMeshes);
    this._hiddenByReplacement = new Set();

    if (level.tiltShift !== undefined) this.postMat.uniforms.uTilt.value = level.tiltShift;

    for (const rule of level.replaceModelPrefixes || []) {
      this.hideModelMeshes(rule.prefixes);
    }
    for (const raw of props) {
      const p = withModelKit(raw, level);
      if (p.model) {
        try {
          await this.addModelProp(p);
        } catch (err) {
          console.warn('模型摆件加载失败，使用回退素材:', p.model, err?.message);
          if (p.fallbackSprite) {
            await this.addSprite({ ...p, sprite: p.fallbackSprite, model: undefined, width: undefined });
          }
        }
      } else await this.addSprite(p);
      tick();
    }
    if (level.npc) {
      await this.setNpc(level.npc);
      tick();
    }
    if (!level.villagersVillageOnly) {
      for (const v of villagers) {
        await this.addVillager(v);
        tick();
      }
    }
    for (const h of level.hotspots || []) this.addHotspot(h);
    this._updateCamera(true);
  }

  /** 驻地调查员（虎子），点一下会说话 */
  async setNpc(npc) {
    this.npc = await this.addSprite({ shadow: 0.8, ...npc });
    this.npc.userData.isNpc = true;
  }

  /** 场景里的村民：各自有名字与口述线索，点一下走进访谈 */
  async addVillager(v) {
    const sp = await this.addSprite({ shadow: 0.8, ...v });
    sp.userData.villagerId = v.npcId ?? v.id;
    this.tappables.push(sp);
    return sp;
  }

  _pickNpc(e) {
    const objs = [this.npc, ...this.tappables].filter(Boolean);
    if (!objs.length) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
    );
    this._ray = this._ray || new THREE.Raycaster();
    this._ray.setFromCamera(ndc, this.camera);
    const hit = this._ray.intersectObjects(objs, false)[0];
    if (!hit) return null;
    return hit.object.userData.villagerId
      ? { villagerId: hit.object.userData.villagerId }
      : hit.object.userData.modelPropRoot?.userData.entry
        ? { entry: hit.object.userData.modelPropRoot.userData.entry }
        : { npc: true };
  }

  /** 让虎子走到目标点旁边（带一个小跳步），返回镜头应对准的位置 */
  async moveNpcNear(target, dur = 820) {
    if (!this.npc) return target.clone();
    // 新位移覆盖旧位移前必须先 resolve：否则上一段 await 会永久悬挂（连续走位/跳过时卡流程）
    this._npcTween?.resolve?.();
    this._npcTween = null;
    const hh = this.npc.scale.y;
    const to = new THREE.Vector3(target.x + 3.0, target.y + hh / 2 + 0.02, target.z + 2.5);
    const from = this.npc.position.clone();
    await new Promise((resolve) => {
      this._npcTween = { from, to, t: 0, dur, resolve };
    });
    return to.clone();
  }

  /** 复用同一张天空底板，按关卡的气候与地表色调做轻微染色 */
  setSky(url, tint = 0xffffff) {
    if (!url) return;
    if (this.sky) {
      this.sky.geometry.dispose();
      this.sky.material.map?.dispose();
      this.sky.material.dispose();
      this.scene.remove(this.sky);
    }
    const tex = new THREE.TextureLoader().load(url);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({
      map: tex, depthWrite: false, fog: false, color: tint,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1400, 780), mat);
    mesh.position.set(0, 120, -520);
    mesh.renderOrder = -10;
    this.sky = mesh;
    this.scene.add(mesh);
  }

  hideModelMeshes(prefixes, hidden = null) {
    if (!this.model || !prefixes?.length) return;
    this.model.traverse((o) => {
      if (o.isMesh && prefixes.some((prefix) => o.name.startsWith(prefix))) {
        o.visible = false;
        hidden?.add(o);
      }
    });
  }

  async addModelProp(spec) {
    const gltf = await new Promise((res, rej) => new GLTFLoader().load(spec.model, res, undefined, rej));
    const root = gltf.scene;
    if (spec.replacePrefixes?.length) this.hideModelMeshes(spec.replacePrefixes, this._hiddenByReplacement);
    if (spec.hidePrefixes?.length) this.hideModelMeshes(spec.hidePrefixes, this._hiddenByReplacement);
    for (const rule of spec.hideAt || []) {
      this.hideModelMeshes(rule.prefixes, this._hiddenByReplacement);
    }
    const pos = b2t(spec.at);
    root.position.copy(pos);
    root.rotation.y = spec.rotation ?? 0;
    root.scale.setScalar(spec.scale ?? 1);
    // 小件统一用米制目标尺寸摆放，避免不同导出脚本的包围盒比例不一致。
    if (spec.height || spec.width) {
      root.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(root);
      const size = bounds.getSize(new THREE.Vector3());
      const factor = spec.height
        ? spec.height / Math.max(size.y, 0.001)
        : spec.width / Math.max(size.x, 0.001);
      root.scale.multiplyScalar(factor);
    }
    root.userData.entry = spec.entry ?? null;
    root.userData.baseScale = root.scale.clone();
    root.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = spec.shadow !== false && !spec.water;
      o.receiveShadow = true;
      o.userData.modelPropRoot = root;
      this.tappables.push(o);
    });
    this.root.add(root);
    this.modelProps = this.modelProps || [];
    this.modelProps.push(root);
    if (spec.variant) {
      this.variantModelProps = this.variantModelProps || { A: [], B: [], C: [], D: [] };
      this.variantModelProps[spec.variant]?.push(root);
      root.visible = spec.variant === this.variant;
    }
    return root;
  }

  async addSprite(spec) {
    const tex = await this._tex('/art/sprite/' + spec.sprite + '.png');
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, alphaTest: 0.34, depthWrite: true });
    const sp = new THREE.Sprite(mat);
    const scale = spec.size ?? (tex.image.width / 10);
    const spriteH = scale * (tex.image.height / tex.image.width);
    sp.scale.set(scale, spriteH, 1);
    const v = b2t(spec.at);
    sp.position.copy(v);
    // 默认落地锚点：精灵底边贴住地面，避免半截埋进地形；空中物件用 anchor:'center'
    const anchor = spec.anchor ?? 'bottom';
    sp.position.y += (spec.lift ?? 0) + (anchor === 'bottom' ? spriteH / 2 : 0);
    sp.userData.base = sp.position.clone();
    sp.userData.sway = spec.sway ?? 0;
    sp.userData.phase = Math.random() * Math.PI * 2;
    sp.userData.baseScale = sp.scale.clone();
    this.dynamic.add(sp);
    if (spec.shadow !== false) {
      const sTex = await this._tex('/art/sprite/shadow.png');
      const sm = new THREE.MeshBasicMaterial({ map: sTex, transparent: true, depthWrite: false, opacity: 0.55 });
      const sh = new THREE.Mesh(new THREE.PlaneGeometry(scale * (spec.shadow ?? 0.9), scale * (spec.shadow ?? 0.9) * 0.5), sm);
      sh.rotation.x = -Math.PI / 2;
      sh.position.copy(v);
      sh.position.y += 0.12;
      sh.renderOrder = 1;
      sh.userData.baseOpacity = 0.55;
      this.dynamic.add(sh);
      sp.userData.shadow = sh;
      if (spec.variant) {
        this.variantSprites = this.variantSprites || { A: [], B: [], C: [], D: [] };
        this.variantSprites[spec.variant]?.push(sp, sh);
      }
    } else if (spec.variant) {
      this.variantSprites = this.variantSprites || { A: [], B: [], C: [], D: [] };
      this.variantSprites[spec.variant]?.push(sp);
    }
    if (spec.variant) {
      const on = spec.variant === this.variant;
      sp.visible = on;
      if (sp.userData.shadow) sp.userData.shadow.visible = on;
    }
    return sp;
  }

  /** 切换场景变体：A 基线 / B 工程 / C 恢复 / D 退化。同组整体生长淡入，并带一次轻微推镜。 */
  setVariant(key, { animate = true, push = 6 } = {}) {
    if (!this.variants || this.variant === key) return;
    this.variant = key;
    if (this._hiddenByReplacement) {
      for (const o of this._hiddenByReplacement) o.visible = false;
    }
    const grow = [];
    for (const [k, list] of Object.entries(this.variants)) {
      for (const o of list) {
        const replaced = this._hiddenByReplacement?.has(o);
        const on = k === key && !replaced;
        o.visible = on;
        if (on && animate) {
          o.scale.copy(o.userData.baseScale).multiplyScalar(0.001);
          o.userData.grow = 0.0001;
          grow.push(o);
        } else if (on) {
          o.scale.copy(o.userData.baseScale);
          o.userData.grow = 0;
        }
      }
    }
    this._growing = grow;
    const vm = this.variantModelProps || {};
    for (const [k, list] of Object.entries(vm)) {
      for (const root of list) {
        const on = k === key;
        root.visible = on;
        if (on && animate) {
          root.scale.copy(root.userData.baseScale).multiplyScalar(0.001);
          root.userData.grow = 0.0001;
          grow.push(root);
        } else if (on) {
          root.scale.copy(root.userData.baseScale);
          root.userData.grow = 0;
        }
      }
    }
    const vs = this.variantSprites || {};
    for (const [k, list] of Object.entries(vs)) {
      for (const o of list) {
        o.visible = k === key;
        if (k === key && o.isSprite) {
          o.material.opacity = animate ? 0 : 1;
          o.userData.fade = animate ? 0.0001 : 0;
        }
      }
    }
    if (push) {
      const base = this.camState.radius;
      this.camState.radius = Math.max(52, base - push);
      setTimeout(() => { this.camState.radius = base; }, 620);
    }
  }

  _tex(url) {
    this._texCache = this._texCache || new Map();
    if (!this._texCache.has(url)) {
      this._texCache.set(url, new Promise((res, rej) => {
        new THREE.TextureLoader().load(url, (t) => {
          t.magFilter = THREE.NearestFilter;
          t.minFilter = THREE.LinearFilter;
          t.colorSpace = THREE.SRGBColorSpace;
          t.generateMipmaps = false;
          res(t);
        }, undefined, rej);
      }));
    }
    return this._texCache.get(url);
  }

  addHotspot(h) {
    const isEntry = h.kind === 'entry';
    const el = document.createElement(isEntry ? 'button' : 'div');
    el.className = isEntry ? 'entry-anchor' : 'marker';
    el.innerHTML = isEntry
      ? `<img class="anchor-icon" src="${h.icon ?? '/art/book/nature/hb_nat_tab_field.png'}" alt="">
         <span class="anchor-label">${h.tag ?? '进入'}${h.sub ? `<em>${h.sub}</em>` : ''}</span>`
      : `<span class="tag">${h.tag ?? '线索'}</span>`;
    const item = { ...h, el, pos: b2t(h.at) };
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      h.onClick?.(item, el);
    });
    this.markerLayer.appendChild(el);
    this.hotspots.push(item);
    this.markers.push(item);
    return item;
  }

  clearMarkers() {
    this.markerLayer.innerHTML = '';
    this.hotspots = [];
    this.markers = [];
  }

  clearAll() {
    // 清场前把所有未完成的运镜/位移 resolve 掉：切场景时等待它们的过场协程不能悬挂
    this._camTween?.resolve?.();
    this._camTween = null;
    this._npcTween?.resolve?.();
    this._npcTween = null;
    this.clearMarkers();
    this.dynamic.clear();
    this.tappables = [];
    if (this.modelProps) {
      for (const root of this.modelProps) {
        root.traverse((o) => {
          if (!o.isMesh) return;
          o.geometry?.dispose();
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats) {
            m?.map?.dispose?.();
            m?.dispose?.();
          }
        });
        this.root.remove(root);
      }
    }
    this.modelProps = [];
    this.npc = null;
    this.variants = { A: [], B: [], C: [], D: [] };
    this.variantSprites = { A: [], B: [], C: [], D: [] };
    this.variantModelProps = { A: [], B: [], C: [], D: [] };
    this.variant = 'A';
    this._growing = [];
    if (this._hiddenByReplacement) this._hiddenByReplacement.clear();
    this._hiddenByReplacement = null;
    if (this.model) {
      this.root.remove(this.model);
      this.model.traverse((o) => {
        if (o.isMesh) {
          o.geometry.dispose();
          (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
            m?.map?.dispose?.();
            m?.dispose?.();
          });
        }
      });
      this.model = null;
    }
    this.frameCbs = [];
  }

  onFrame(cb) { this.frameCbs.push(cb); return () => { this.frameCbs = this.frameCbs.filter((f) => f !== cb); }; }

  destroy() {
    cancelAnimationFrame(this._raf);
    window.removeEventListener('resize', this._onResize);
    this.clearAll();
    this.renderer.dispose();
    this.canvas.remove();
  }

  flash(color = [1, 1, 1], t = 0.18) {
    this.postMat.uniforms.uTint.value.setRGB(...color);
    this.postMat.uniforms.uFlash.value = t;
  }

  _updateCamera(immediate = false) {
    const s = this.camState;
    const r = s.radius;
    const px = s.target.x + r * Math.cos(s.phi) * Math.sin(s.theta);
    const py = s.target.y + r * Math.sin(s.phi);
    const pz = s.target.z + r * Math.cos(s.phi) * Math.cos(s.theta);
    if (immediate || this._camTween) this.camera.position.set(px, py, pz);
    else {
      this.camera.position.lerp(new THREE.Vector3(px, py, pz), 0.12);
    }
    this.camera.lookAt(s.target);
    if (this.sky) this.sky.position.x = this.camera.position.x * 0.9;
  }

  /** 世界坐标换算（Blender 场景坐标 → three） */
  world(p) {
    return b2t(p);
  }

  /** 平滑运镜：缓入缓出，俯冲/回位共用 */
  _tweenCam(to, dur = 900) {
    // 覆盖旧运镜前先 resolve：旧 Promise 若不结算，await 它的过场协程会永久挂起
    this._camTween?.resolve?.();
    this._camTween = null;
    const tw = {
      t: 0,
      dur,
      from: {
        radius: this.camState.radius,
        phi: this.camState.phi,
        theta: this.camState.theta,
        target: this.camState.target.clone(),
      },
      to: {
        radius: to.radius ?? this.camState.radius,
        phi: to.phi ?? this.camState.phi,
        theta: to.theta ?? this.camState.theta,
        target: (to.target ?? this.camState.target).clone(),
      },
      ease: (t) => t * t * t * (t * (t * 6 - 15) + 10),
    };
    this._camTween = tw;
    return new Promise((resolve) => { tw.resolve = resolve; });
  }

  project(v3) {
    const v = v3.clone().project(this.camera);
    return {
      x: (v.x * 0.5 + 0.5) * window.innerWidth,
      y: (-v.y * 0.5 + 0.5) * window.innerHeight,
      visible: v.z < 1,
    };
  }

  /** 屏幕像素位移 → 平移镜头目标，使目标点落到期望屏幕位置 */
  _panByPixels(dx, dy) {
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    const cam = this.camera;
    const dist = cam.position.distanceTo(this.camState.target);
    const h = this.renderer.domElement.clientHeight || window.innerHeight;
    const worldPerPx = (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * dist) / h;
    const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
    this.camState.target.addScaledVector(right, dx * worldPerPx);
    this.camState.target.addScaledVector(up, -dy * worldPerPx);
  }

  /** 俯冲到某个作业点：镜头缓动拉近，并把目标点送到指定屏幕位置 */
  async focusOn(worldPos, { radius = 40, screen = null, settle = 900 } = {}) {
    this._savedCam = {
      radius: this.camState.radius, phi: this.camState.phi,
      theta: this.camState.theta, target: this.camState.target.clone(),
    };
    this.focusLock = true;
    const phi = Math.max(0.50, Math.min(0.66, this.camState.phi));
    await this._tweenCam({ target: worldPos, radius, phi }, settle);
    const px = screen?.x ?? (window.innerWidth - 380) / 2;
    const py = screen?.y ?? window.innerHeight * 0.42;
    for (let i = 0; i < 3; i++) {
      const p = this.project(worldPos);
      this._panByPixels(p.x - px, p.y - py);
      await new Promise((r) => setTimeout(r, 90));
    }
    return this.project(worldPos);
  }

  /** 恢复俯冲前的机位 */
  resetView(settle = 680) {
    const b = this._savedCam;
    if (!b) return Promise.resolve();
    this._savedCam = null;
    this.focusLock = false;
    return this._tweenCam({ radius: b.radius, phi: b.phi, theta: b.theta, target: b.target }, settle);
  }

  _loop() {
    this._raf = requestAnimationFrame(this._boundLoop);
    // 被村庄层遮住的取证场景暂停渲染，但保留相机、标记与全部运行状态
    if (this.paused) return;
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.time += dt;
    if (this._npcTween && this.npc) {
      const tw = this._npcTween;
      tw.t += dt * 1000;
      const e = Math.min(1, tw.t / tw.dur);
      const k = e * e * (3 - 2 * e);
      this.npc.position.lerpVectors(tw.from, tw.to, k);
      this.npc.position.y += Math.sin(Math.PI * e) * 0.5;
      if (e >= 1) {
        this._npcTween = null;
        tw.resolve?.();
      }
    }
    if (this._camTween) {
      const tw = this._camTween;
      tw.t += dt * 1000;
      const e = tw.ease(Math.min(1, tw.t / tw.dur));
      const s = this.camState;
      s.radius = tw.from.radius + (tw.to.radius - tw.from.radius) * e;
      s.phi = tw.from.phi + (tw.to.phi - tw.from.phi) * e;
      s.theta = tw.from.theta + (tw.to.theta - tw.from.theta) * e;
      s.target.lerpVectors(tw.from.target, tw.to.target, e);
      if (tw.t >= tw.dur) {
        this._camTween = null;
        tw.resolve?.();
      }
    } else if (this.idleDrift) {
      this.camState.theta += Math.sin(this.time * 0.11) * 0.00012;
    }
    this._updateCamera();

    for (const h of this.hotspots) {
      const p = this.project(h.pos);
      h.el.style.left = p.x + 'px';
      h.el.style.top = p.y + 'px';
      h.el.style.display = p.visible ? 'block' : 'none';
    }

    for (const child of this.dynamic.children) {
      if (child.isSprite && child.userData.sway) {
        const u = child.userData;
        child.position.x = u.base.x + Math.sin(this.time * 1.3 + u.phase) * u.sway;
        child.position.z = u.base.z + Math.cos(this.time * 1.1 + u.phase) * u.sway * 0.5;
      }
    }

    // 变体生长动画
    if (this._growing && this._growing.length) {
      for (const o of this._growing) {
        o.userData.grow = Math.min(1, (o.userData.grow ?? 0) + dt * 3.0);
        const e = 1 - Math.pow(1 - o.userData.grow, 3);
        o.scale.copy(o.userData.baseScale).multiplyScalar(0.001 + 0.999 * e);
      }
      this._growing = this._growing.filter((o) => (o.userData.grow ?? 0) < 1);
    }
    // 变体精灵淡入
    if (this.variantSprites) {
      for (const list of Object.values(this.variantSprites)) {
        for (const o of list) {
          const f = o.userData.fade;
          if (o.isSprite && o.visible && f > 0 && f < 1) {
            o.userData.fade = Math.min(1, f + dt * 2.6);
            o.material.opacity = o.userData.fade;
          }
        }
      }
    }

    for (const cb of this.frameCbs) cb(dt, this.time);

    const u = this.postMat.uniforms;
    u.uTime.value = this.time;
    if (u.uFlash.value > 0) u.uFlash.value = Math.max(0, u.uFlash.value - dt * 3.2);

    this.renderer.setRenderTarget(this.rt);
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.quadScene, this.quadCam);
  }
}
