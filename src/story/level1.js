import * as THREE from 'three';
import { EASINGS } from '../engine/timeline.js';
import { createSpriteActor } from '../engine/actor.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * 第一关开场「进站」：灰盒站台 + 轨道 + 列车 + 风沙粒子。
 *
 * 第一人称版：相机就是玩家视点，场景里没有玩家模型。
 * - 开场在车厢内看车窗沙粒，列车进站时相机随车厢移动；
 * - 车门打开后镜头穿过车门踏上站台（带一次下沉回弹）；
 * - 原地回头，虎子从车门跳下，正对镜头张望、惊讶并说话。
 *
 * 正式模型接入位见下方 PROLOGUE_MODEL_URLS；共享目录暂无文件时保持灰盒。
 */

const START_X = 34;             // 列车初始偏移（从画面右侧进站）
const PLATFORM_Y = 0.6;         // 站台面高度
const DOOR_X = -1.2;            // 车门中心（世界 x）
const TRAIN_Z = -2.7;           // 列车中心线
const WINDOW = { x: 2.6, y: 2.55, z: -1.28 }; // 特写车窗（世界坐标，列车停稳时）
const HUZI_START = [-1.2, 1.15, -1.0];
// 踏出车门后的站位与视线：顺着站台看向站牌，走过去正好能收进画面
const OFF_EYE = [-0.9, 2.2, 1.7];
const OFF_LOOK = [5.6, 2.15, 6.1];

/** 共享目录 handoff/l1/art/model 暂无文件；填入 public 路径后自动加载 */
export const PROLOGUE_MODEL_URLS = {
  prologue: null,   // '/models/prologue1.glb'：站台/站房/轨道整体
  trainLoco: null,  // '/models/train_loco.glb'
  trainCar: null,   // '/models/train_car.glb'
};

const COLORS = {
  sand: 0xc2a679,
  sandDark: 0xa98f66,
  concrete: 0xb7b1a3,
  concreteDark: 0x8f897c,
  steel: 0x5b615c,
  steelDark: 0x3e453f,
  rail: 0x6d6153,
  sleeper: 0x4a4037,
  train: 0x47604f,
  trainDark: 0x2f4038,
  rust: 0x8a5a3c,
  glass: 0x9fb4b3,
  pack: 0x6b573a,
  interior: 0x46564c,
  interiorDark: 0x33403a,
};

const lam = (color, opts = {}) => new THREE.MeshLambertMaterial({ color, ...opts });
const lamD = (color, opts = {}) => new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide, ...opts });
const basicD = (color) => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });

function mesh(geo, material, pos = [0, 0, 0], { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(...pos);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}

function box(w, h, d, color, x, y, z, opts = {}) {
  return mesh(new THREE.BoxGeometry(w, h, d), lam(color), [x, y, z], opts);
}

function dbox(w, h, d, color, x, y, z, opts = {}) {
  return mesh(new THREE.BoxGeometry(w, h, d), lamD(color), [x, y, z], opts);
}

function signTexture(text) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#2c3a32';
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = '#e6eade';
  g.lineWidth = 4;
  g.strokeRect(4, 4, c.width - 8, c.height - 8);
  g.fillStyle = '#e6eade';
  g.font = 'bold 34px monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, c.width / 2, c.height / 2 + 2);
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeDust(count, bounds, { size = 2, color = 0xead9b0, opacity = 0.6 } = {}) {
  const pos = new Float32Array(count * 3);
  const vel = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = bounds.x[0] + Math.random() * (bounds.x[1] - bounds.x[0]);
    pos[i * 3 + 1] = bounds.y[0] + Math.random() * (bounds.y[1] - bounds.y[0]);
    pos[i * 3 + 2] = bounds.z[0] + Math.random() * (bounds.z[1] - bounds.z[0]);
    vel[i] = 1.4 + Math.random() * 3.2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color,
    size,
    sizeAttenuation: false,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return { points, geo, mat, pos, vel, bounds };
}

function buildTrain() {
  const group = new THREE.Group();
  // 与进站动画 t=0 的位置一致，避免第一帧把整列车瞬移
  group.position.set(-START_X, 0, TRAIN_Z);
  const shell = new THREE.Group(); // 正式 train_*.glb 到位时可整体隐藏
  group.add(shell);
  const wheels = [];

  const addWheels = (cx, len) => {
    for (const dx of [-len * 0.3, -len * 0.1, len * 0.1, len * 0.3]) {
      for (const dz of [-0.72, 0.72]) {
        const geo = new THREE.CylinderGeometry(0.45, 0.45, 0.2, 12);
        geo.rotateX(Math.PI / 2);
        const w = mesh(geo, lam(COLORS.steelDark), [cx + dx, 0.55, dz], { receive: false });
        group.add(w);
        wheels.push(w);
      }
    }
  };

  const addCar = (cx, len, isLoco = false) => {
    const bodyH = isLoco ? 2.6 : 2.9;
    shell.add(box(len, bodyH, 2.8, COLORS.train, cx, 1.05 + bodyH / 2, 0));
    shell.add(box(len + 0.2, 0.22, 2.9, COLORS.trainDark, cx, 1.05 + bodyH + 0.1, 0));
    shell.add(box(len - 0.6, 0.45, 2.0, COLORS.trainDark, cx, 0.92, 0));
    addWheels(cx, len);
  };

  addCar(0, 12);
  addCar(12.6, 12);
  addCar(25.2, 11, true);

  // 车厢 A 外窗：特写窗单独做开口，其余保留背板
  for (const wx of [-5.0, -3.6, -2.2, 0.0, 2.6, 4.0, 5.1]) {
    if (wx === WINDOW.x) continue;
    shell.add(box(1.25, 1.05, 0.06, COLORS.trainDark, wx, WINDOW.y, 1.41, { cast: false }));
    shell.add(box(1.03, 0.83, 0.03, COLORS.glass, wx, WINDOW.y, 1.45, { cast: false }));
  }

  // 特写车窗：内壁开口 + 四根框条 + 双面透明玻璃（可从车内往外看）
  const bz = 1.44;
  shell.add(dbox(1.3, 0.1, 0.09, COLORS.trainDark, WINDOW.x, WINDOW.y + 0.48, bz, { cast: false }));
  shell.add(dbox(1.3, 0.1, 0.09, COLORS.trainDark, WINDOW.x, WINDOW.y - 0.48, bz, { cast: false }));
  shell.add(dbox(0.1, 1.05, 0.09, COLORS.trainDark, WINDOW.x - 0.6, WINDOW.y, bz, { cast: false }));
  shell.add(dbox(0.1, 1.05, 0.09, COLORS.trainDark, WINDOW.x + 0.6, WINDOW.y, bz, { cast: false }));
  shell.add(mesh(
    new THREE.PlaneGeometry(1.06, 0.86),
    new THREE.MeshLambertMaterial({
      color: 0x77938f,
      transparent: true,
      opacity: 0.4,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    [WINDOW.x, WINDOW.y, 1.45],
    { cast: false, receive: false },
  ));
  // 玻璃反光条：让“窗”在读感上与车体区分
  shell.add(mesh(
    new THREE.PlaneGeometry(0.1, 0.62),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.1,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    [WINDOW.x - 0.34, WINDOW.y + 0.04, 1.455],
    { cast: false, receive: false },
  ));

  // 贴窗沙粒：随车一起移动，比世界风沙更近、更慢，形成“打在玻璃上”的近景
  const windowDust = makeDust(46, {
    x: [WINDOW.x - 0.5, WINDOW.x + 0.5],
    y: [WINDOW.y - 0.36, WINDOW.y + 0.36],
    z: [1.5, 1.52],
  }, { size: 3, opacity: 0.9 });
  for (let i = 0; i < windowDust.vel.length; i++) windowDust.vel[i] = 0.15 + Math.random() * 0.55;
  shell.add(windowDust.points);

  // 玻璃外侧的沙粒与抹痕（随车移动；从车内透过玻璃可见）
  const grains = new THREE.Group();
  for (let i = 0; i < 26; i++) {
    const s = 0.006 + Math.random() * 0.008;
    const grain = box(s, s, 0.004, 0xd8c08c, WINDOW.x - 0.45 + Math.random() * 0.9, WINDOW.y - 0.36 + Math.random() * 0.72, 1.47, { cast: false, receive: false });
    grain.rotation.z = Math.random() * Math.PI;
    grains.add(grain);
  }
  shell.add(grains);

  // 车厢内壁：围出车窗与车门两个开口，避免第一人称看到空心车体。
  // 内饰用不受光材质，保证车内/车门镜头始终可读（灰盒阶段不追求真实光照）。
  const P = (w, h, x, y) => shell.add(mesh(
    new THREE.BoxGeometry(w, h, 0.05),
    basicD(COLORS.interior),
    [x, y, 1.36],
    { cast: false, receive: false },
  ));
  P(4.15, 2.9, -3.925, 2.5);   // 车门左侧
  P(2.5, 2.9, 0.7, 2.5);       // 车门与车窗之间
  P(2.75, 2.9, 4.625, 2.5);    // 车窗右侧
  P(1.3, 0.65, -1.2, 3.625);   // 车门上方
  P(1.3, 0.1, -1.2, 1.1);      // 车门下方
  P(1.3, 0.875, WINDOW.x, 3.5125); // 车窗上方（按 WINDOW.y=2.55 的开口）
  P(1.3, 0.975, WINDOW.x, 1.5375); // 车窗下方
  shell.add(mesh(new THREE.BoxGeometry(12, 0.06, 2.6), basicD(COLORS.interiorDark), [0, 3.9, 0], { cast: false }));
  shell.add(mesh(new THREE.BoxGeometry(12, 0.06, 2.6), basicD(COLORS.interiorDark), [0, 1.08, 0], { cast: false }));

  // 车门：铰链在左，向外（+z）转开；双面不受光材质保证车内能看到门板背面
  const doorPivot = new THREE.Group();
  doorPivot.position.set(DOOR_X - 0.6, 1.15, 1.46);
  doorPivot.add(mesh(new THREE.BoxGeometry(1.2, 2.05, 0.06), basicD(COLORS.trainDark), [0.6, 1.02, 0]));
  group.add(doorPivot);

  // 车门踏梯
  group.add(box(1.3, 0.12, 0.6, COLORS.steel, DOOR_X, 0.92, 1.95));
  group.add(box(1.1, 0.12, 0.4, COLORS.steelDark, DOOR_X, 0.68, 2.2));

  // 车头细节
  shell.add(box(0.5, 0.5, 0.5, COLORS.steelDark, 25.2 - 4.2, 4.35, 0.8));
  shell.add(box(1.1, 0.7, 2.4, COLORS.rust, 25.2 + 5.2, 1.9, 0));

  // 车内暖光：第一人称门/窗镜头不至于死黑
  const cabinLight = new THREE.PointLight(0xffd8a0, 55, 10, 2);
  cabinLight.position.set(0, 2.9, -2.4);
  group.add(cabinLight);

  return { group, shell, wheels, doorPivot, windowDust };
}

/**
 * 正式模型加载接口：共享目录暂无 prologue1.glb / train_*.glb，默认全部为 null。
 * 填入 URL 后：prologue 替换站台灰盒；trainLoco/trainCar 挂进列车组并隐藏灰盒外壳。
 * 车门/车轮仍保留灰盒节点，保证现有开门与进站动画可用。
 */
async function loadFormalModels(root, train, station) {
  const jobs = Object.entries(PROLOGUE_MODEL_URLS).filter(([, url]) => url);
  if (!jobs.length) return null;
  try {
    const loader = new GLTFLoader();
    const models = {};
    for (const [key, url] of jobs) {
      const gltf = await loader.loadAsync(url);
      const obj = gltf.scene;
      obj.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      models[key] = obj;
      if (key === 'prologue') {
        root.add(obj);
        station.visible = false;
      } else {
        train.group.add(obj);
        train.shell.visible = false;
      }
    }
    return models;
  } catch (err) {
    // 加载失败要回退灰盒，不能白屏或卡开场
    console.warn('[l1-story] 正式模型加载失败，保留灰盒：', err?.message ?? err);
    return null;
  }
}

export async function buildPrologue1(scene) {
  scene.scene.fog = new THREE.Fog(0xcdb98f, 46, 240);
  scene.renderer.setClearColor(0xcdb98f, 1);
  scene.camera.fov = 28;
  scene.camera.updateProjectionMatrix();
  scene.postMat.uniforms.uTilt.value = 0.25;
  scene.sun.position.set(-50, 80, 60);
  scene.sun.intensity = 4.8;
  scene.hemi.intensity = 2.2;
  // 过场期间关闭待机飘移：跳过与播完的相机终态必须逐位一致
  scene.idleDrift = false;

  // 第一人称：眼位在车厢内，注视车窗外 → 从车内看沙粒
  const eye = new THREE.Vector3(-START_X + WINDOW.x, 2.2, -3.1);
  const look = new THREE.Vector3(-START_X + WINDOW.x, 2.45, -1.25);
  const dx = eye.x - look.x;
  const dy = eye.y - look.y;
  const dz = eye.z - look.z;
  const radius = Math.hypot(dx, dy, dz);
  scene.camState.target.copy(look);
  scene.camState.radius = radius;
  scene.camState.phi = Math.asin(dy / radius);
  scene.camState.theta = Math.atan2(dx, dz);
  scene._updateCamera(true);

  const root = new THREE.Group();
  scene.scene.add(root);

  // 站台/轨道/站房：正式 prologue1.glb 到位时整组隐藏
  const station = new THREE.Group();
  root.add(station);
  station.add(box(360, 0.2, 360, COLORS.sand, 0, -0.1, 0, { cast: false }));
  station.add(box(54, 0.6, 7, COLORS.concrete, 0, 0.3, 3.0));
  station.add(box(54, 0.14, 0.28, COLORS.concreteDark, 0, 0.67, -0.34, { cast: false }));
  // 站台安全线：给下车后的地面一个尺度参照
  station.add(box(54, 0.02, 0.22, 0xdccba6, 0, 0.61, 0.12, { cast: false }));

  for (const dzs of [-0.72, 0.72]) station.add(box(140, 0.12, 0.16, COLORS.rail, 0, 0.08, TRAIN_Z + dzs, { cast: false }));
  for (let x = -64; x <= 64; x += 4) {
    station.add(box(0.26, 0.1, 2.8, COLORS.sleeper, x, 0.03, TRAIN_Z, { cast: false }));
  }

  station.add(box(44, 5.2, 8, COLORS.sandDark, 0, 2.6, -14));
  for (const wx of [-14, -8, -2, 4, 10, 16]) {
    station.add(box(1.4, 1.0, 0.1, COLORS.trainDark, wx, 2.6, -9.95, { cast: false }));
  }
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 1.1),
    new THREE.MeshBasicMaterial({ map: signTexture('中卫站'), transparent: false }),
  );
  sign.position.set(8.5, 2.7, 6.4);
  sign.rotation.y = Math.PI; // 朝向站台/列车一侧，从站台上才看得到正面
  station.add(sign);
  station.add(box(0.16, 2.4, 0.16, COLORS.steelDark, 6.5, 1.8, 6.4));
  station.add(box(0.16, 2.4, 0.16, COLORS.steelDark, 10.5, 1.8, 6.4));
  station.add(box(2.8, 0.14, 0.62, COLORS.pack, -8, 1.05, 3.4));
  station.add(box(2.8, 0.7, 0.12, COLORS.pack, -8, 1.4, 3.68));
  // 车门附近的行李：给下车后的地面一个近景参照
  station.add(box(0.72, 0.5, 0.56, COLORS.pack, 2.1, 0.85, 2.5));
  station.add(box(0.54, 0.42, 0.44, COLORS.rust, 2.9, 0.81, 2.9));
  for (const lx of [-12, 2, 16]) {
    station.add(box(0.14, 3.4, 0.14, COLORS.steelDark, lx, 2.3, 5.6));
    station.add(box(0.42, 0.32, 0.42, 0xf2dfae, lx, 4.2, 5.6, { cast: false }));
  }

  // 站台外的电线杆：车窗与下车镜头靠它们读出“车在动 / 人在站台上”
  for (let px = -67.5; px <= 72; px += 9) {
    station.add(box(0.16, 3.8, 0.16, COLORS.steelDark, px, 1.9, 10.5, { cast: false }));
    station.add(box(0.9, 0.1, 0.1, COLORS.steelDark, px, 3.6, 10.5, { cast: false }));
    station.add(box(0.9, 0.1, 0.1, COLORS.steelDark, px, 3.2, 10.5, { cast: false }));
  }

  // 远处沙丘：给车窗一个地平线剪影，避免窗外只剩一片同色
  for (const [dx, dz, rr] of [[-18, 58, 20], [12, 64, 26], [44, 56, 17], [-52, 52, 15]]) {
    station.add(mesh(new THREE.ConeGeometry(rr, rr * 0.42, 9), lam(COLORS.sandDark), [dx, 0, dz], { cast: false }));
  }

  for (const [ddx, ddz, s] of [[-40, -34, 16], [-12, -40, 22], [20, -36, 18], [48, -30, 14]]) {
    station.add(mesh(new THREE.ConeGeometry(s, s * 0.42, 9), lam(COLORS.sandDark), [ddx, 0, ddz], { cast: false }));
  }

  const train = buildTrain();
  root.add(train.group);
  const windowDust = train.windowDust;

  const formalModels = await loadFormalModels(root, train, station);

  // 虎子：精灵 + 序列帧封装；先藏在车门内，镜头回头后再出现
  const huzi = await createSpriteActor(scene, {
    at: [HUZI_START[0], -HUZI_START[2], HUZI_START[1]],
    size: 2.4,
    name: '虎子',
    shadow: false,
  });
  await huzi.setPose('stand');
  huzi.sprite.visible = false;

  // 风沙粒子：镜头特写时在玻璃与站台之间流动
  const dust = makeDust(420, { x: [-14, 14], y: [0.4, 6.5], z: [-1.4, 5.5] }, { size: 2, opacity: 0.55 });
  root.add(dust.points);

  // 车门扬尘
  const burst = makeDust(70, { x: [DOOR_X - 0.8, DOOR_X + 0.8], y: [0.5, 1.6], z: [-0.9, 0.2] }, { size: 3, opacity: 0 });
  burst.mat.opacity = 0;
  root.add(burst.points);
  const burstEmit = () => {
    const pos = burst.geo.attributes.position;
    for (let i = 0; i < burst.vel.length; i++) {
      pos.setXYZ(i, DOOR_X - 0.8 + Math.random() * 1.6, 0.5 + Math.random() * 1.1, -0.9 + Math.random() * 1.1);
    }
    pos.needsUpdate = true;
    burst.mat.opacity = 0.85;
  };

  const offDust = scene.onFrame((dt) => {
    for (const cloud of [dust, burst, windowDust]) {
      const pos = cloud.geo.attributes.position;
      const arr = pos.array;
      for (let i = 0; i < cloud.vel.length; i++) {
        arr[i * 3] += cloud.vel[i] * dt;
        if (arr[i * 3] > cloud.bounds.x[1]) arr[i * 3] = cloud.bounds.x[0];
        arr[i * 3 + 2] += Math.sin((arr[i * 3] + i) * 0.7) * dt * 0.25;
      }
      pos.needsUpdate = true;
    }
  });

  const dispose = () => {
    offDust();
    scene.scene.remove(root);
    root.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry?.dispose();
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        m?.map?.dispose?.();
        m?.dispose?.();
      }
    });
    dust.geo.dispose();
    dust.mat.dispose();
    burst.geo.dispose();
    burst.mat.dispose();
    windowDust.geo.dispose();
    windowDust.mat.dispose();
  };

  return {
    scene,
    root,
    station,
    train: train.group,
    shell: train.shell,
    wheels: train.wheels,
    doorPivot: train.doorPivot,
    windowLocal: { ...WINDOW },
    huzi,
    burst: { ...burst, emit: burstEmit },
    formalModels,
    dispose,
  };
}

/** 第一人称分镜：车内车窗 → 进站 → 开门 → 踏出车门 → 回头 → 虎子跳下 → 对镜头说话 */
export function buildPrologue1Cues(tl, r, fx = {}) {
  const { train, wheels, doorPivot, huzi, burst, scene } = r;

  const arrival = tl.cue({
    id: 'train-arrive',
    dur: 4200,
    onStart: () => { train.visible = true; },
    update: (t) => {
      const e = EASINGS.outCubic(t); // 进站减速：先快后慢
      const x = -START_X * (1 - e);
      train.position.x = x;
      const spin = -x / 0.45;
      for (const w of wheels) w.rotation.z = spin;
      const jolt = t > 0.93 ? Math.sin(((t - 0.93) / 0.07) * Math.PI) * 0.05 : 0;
      train.position.y = jolt;
      // 相机在车内，随车窗一起平移；外面站台从窗中滑过
      scene.camState.target.set(x + r.windowLocal.x, 2.45 - jolt, r.windowLocal.z);
      scene._updateCamera(true);
    },
    poster: () => {
      train.position.set(0, 0, TRAIN_Z);
      for (const w of wheels) w.rotation.z = 0;
      scene.camState.target.set(r.windowLocal.x, 2.45, r.windowLocal.z);
      scene._updateCamera(true);
    },
  });

  /** 虎子单次弧跳，落地由 land() 做挤压 */
  const hop = (to, height, dur) => {
    let from = null;
    return tl.cue({
      id: 'huzi-hop',
      dur,
      onStart: () => {
        from = huzi.groundPos();
        huzi.setPose('hop_up');
      },
      update: (t) => {
        if (!from) from = huzi.groundPos();
        const air = Math.sin(Math.PI * t);
        huzi.place(
          from.x + (to[0] - from.x) * t,
          from.y + (to[1] - from.y) * t + air * height,
          from.z + (to[2] - from.z) * t,
        );
        huzi.setSquash(1 - 0.05 * air, 1 + 0.07 * air);
      },
      poster: () => {
        huzi.place(to[0], to[1], to[2]);
        huzi.setSquash(1, 1);
      },
    });
  };

  const land = (sx, sy, dur = 150) => tl.cue({
    id: 'huzi-land',
    dur,
    onStart: () => huzi.setPose('hop_down'),
    update: (t) => {
      const k = Math.min(1, t);
      huzi.setSquash(sx + (1 - sx) * k, sy + (1 - sy) * k);
    },
    poster: () => huzi.setSquash(1, 1),
  });

  /** 张望：序列帧 + 轻微左右位移；新帧自带朝向，占位帧才用镜像 */
  const look = (pose, mirror, dx, dur = 420) => {
    let from = null;
    return tl.cue({
      id: 'huzi-look',
      dur,
      onStart: () => {
        from = huzi.groundPos();
        huzi.setPose(pose, { mirror });
      },
      update: (t) => {
        if (!from) from = huzi.groundPos();
        huzi.place(from.x + dx * Math.sin(Math.PI * t), from.y, from.z);
      },
      poster: () => {
        if (!from) from = huzi.groundPos();
        huzi.place(from.x, from.y, from.z);
        huzi.setPose(pose, { mirror });
      },
    });
  };

  const notice = tl.cue({
    id: 'huzi-notice',
    dur: 620,
    onStart: () => {
      huzi.setPose('surprise', { mirror: true });
      fx.showBang?.();
    },
    update: (t) => {
      const air = Math.sin(Math.PI * t);
      huzi.setLift(air * 0.16);
      huzi.setSquash(1 - 0.03 * air, 1 + 0.04 * air);
    },
    poster: () => {
      huzi.setLift(0);
      huzi.setSquash(1, 1);
      huzi.setPose('surprise', { mirror: true });
    },
  });

  const doorOpen = tl.numTo(doorPivot.rotation, 'y', -1.35, 620, { ease: 'inOutQuad', id: 'door' });
  const doorDust = tl.cue({
    id: 'door-dust',
    dur: 760,
    onStart: () => burst.emit(),
    update: (t) => { burst.mat.opacity = 0.85 * (1 - t); },
    poster: () => { burst.mat.opacity = 0; },
  });

  // 相位标记：供调试与截图停在指定构图（?storyhold=door / off / notice）
  const mark = (name) => tl.call(() => fx.phase?.(name), `phase-${name}`);

  return tl.seq([
    mark('closeup'),
    tl.wait(320),
    arrival,
    mark('arrived'),
    tl.wait(260),

    // 切到车门内视角：先广角，才能把整扇门收进画面
    tl.fovTo(48, 0),
    tl.camPose([DOOR_X, 2.2, -3.7], [DOOR_X, 2.05, 4.2], 0, { id: 'cut-door' }),
    mark('door-ready'),
    tl.wait(240),
    tl.all([doorOpen, tl.call(() => burst.emit(), 'dust-emit'), doorDust]),
    mark('door'),
    tl.wait(260),

    // 第一人称踏出车门：连续前移 + 踏步下沉，落位后顺着站台看向站牌
    tl.camPose(OFF_EYE, OFF_LOOK, 1200, { ease: 'inOutCubic', id: 'step-out' }),
    tl.dip(0.06, 220),
    mark('off'),
    tl.wait(240),

    // 原地回头，面向车门
    tl.turn(2.166, 900, {
      from: { pos: OFF_EYE, target: OFF_LOOK },
    }),
    mark('turn'),
    tl.wait(160),
    tl.camPose([DOOR_X, 2.2, 5.0], [DOOR_X, 2.05, -1.2], 900, { ease: 'inOutCubic', id: 'back-up' }),
    tl.wait(160),

    // 虎子从车门跳下，落在镜头前
    tl.call(() => {
      huzi.place(HUZI_START[0], HUZI_START[1], -0.9);
      huzi.sprite.visible = true;
      huzi.setPose('stand');
    }, 'huzi-enter'),
    tl.wait(160),
    hop([-1.05, 0.95, -0.1], 0.35, 380),
    land(1.12, 0.84),
    tl.wait(90),
    hop([-0.9, 0.78, 0.55], 0.3, 360),
    land(1.12, 0.84),
    tl.wait(90),
    hop([-0.75, PLATFORM_Y, 1.2], 0.26, 340),
    land(1.16, 0.8, 170),
    mark('huzi-down'),
    tl.wait(120),
    tl.call(() => huzi.setPose('stand'), 'huzi-stand'),
    tl.wait(120),
    look('look_left', true, -0.16, 420),
    tl.wait(100),
    look('look_right', false, 0.16, 420),
    tl.wait(100),
    look('stand', false, 0, 220),
    mark('look'),

    // 推近到虎子：他始终是面向相机的 billboard，视线对镜头
    tl.all([
      tl.fovTo(40, 700),
      tl.camPose([-0.8, 2.2, 5.35], [-0.75, 2.0, 1.2], 1000, { ease: 'inOutCubic', id: 'dialogue-push' }),
      notice,
    ]),
    mark('notice'),
    tl.call(() => fx.hideBang?.(), 'bang-hide'),
    tl.all([
      tl.say('你就是队里派来跟我搭班的吧？我叫虎子，你叫我虎子就行嘎嗷。', {
        who: '虎子', hold: 2400, type: 24,
      }),
      // 对白播到一半再打相位标记，截图能停在他说话的样子
      tl.seq([tl.wait(1000), mark('line')]),
    ]),
    tl.wait(200),
    mark('end'),
  ]);
}
