import * as THREE from 'three';
import { EASINGS } from '../engine/timeline.js';
import { createSpriteActor } from '../engine/actor.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * 第一关开场「进站」：正式模型站台 + 列车，第一人称。
 *
 * 比例基准：正式模型以轨距为锚，3.8 单位 = 1435 mm，即 **1 单位 ≈ 0.38 m**。
 * 因此本文件的站位、粒子、角色尺寸全部按这套单位写；1 单位 = 1 m 的
 * public/models/kit/* 若同场出现需 ×2.63。
 *
 * 第一人称：相机就是玩家视点，场景里没有玩家模型。
 * - 车厢内看车窗沙粒，列车进站时相机随车厢移动；
 * - 车门（door_car_r）外开 95°，镜头穿过车门踏上站台（一次踏步下沉）；
 * - 原地回头，虎子沿车梯下到站台，正对镜头张望、惊讶并说话。
 *
 * 几何常量取自 handoff/l1/art/model 的《正式模型规范》§1–§3，与 GLB 内
 * 节点坐标一致；正式模型缺失时用同一套常量的灰盒占位，站位不会走样。
 */

export const PROLOGUE_MODEL_URLS = {
  prologue: '/models/prologue/prologue1.glb',
  trainLoco: '/models/prologue/train_loco.glb',
  trainCar: '/models/prologue/train_car.glb',
};

const START_X = 60;                 // 进站起始偏移（单位）
const GROUND_Y = -1.05;             // 场院地面（模型基准）
const PLATFORM_Y = 2.6;             // 站台面
const CAR = { x0: -48, x1: -8, y0: 2.8, y1: 12.2, z0: -14.1, z1: -5.9 };
const DOOR = { x: -12, halfW: 1.2, y0: 4.4, y1: 9.6 };        // door_car_r
const WINDOW = { x0: -21, x1: -18, y0: 7.6, y1: 10.8, z: -14.13 }; // 第 6 扇车窗
const EYE_IN = 8.6;                 // 车厢地板 4.40 + 1.6 m 眼高
const EYE_OUT = 6.8;                // 站台面 2.60 + 1.6 m 眼高

const WINDOW_EYE = [-19.5, EYE_IN, -6.9];
const WINDOW_LOOK = [-19.5, 9.15, WINDOW.z];
const DOOR_EYE = [-12, EYE_IN, -8.0];
const DOOR_LOOK = [-12, 7.0, -14.1];
const OFF_EYE = [-12, EYE_OUT, -16.6];
const OFF_LOOK = [6, 6.2, -21.5];
const BACK_EYE = [-12, EYE_OUT, -22.4];
const BACK_LOOK = [-12, 6.7, -14.4];
const TALK_EYE = [-12, EYE_OUT, -22.0];
const TALK_LOOK = [-12, 5.05, -15.9];
const HUZI_LAND = [-12.2, PLATFORM_Y, -15.9];

/** 虎子 1.8 m ≈ 4.74 单位；size 是精灵宽度，高度 = size × 图高/图宽（≈1.235） */
const HUZI_SIZE = 3.8;

const COLORS = {
  sand: 0xc2a679,
  sandDark: 0xa98f66,
  concrete: 0xb7b1a3,
  steel: 0x5b615c,
  steelDark: 0x3e453f,
  carBody: 0x4a5b4e,
  carDark: 0x1b211c,
};

const lam = (color, opts = {}) => new THREE.MeshLambertMaterial({ color, ...opts });
const lamD = (color, opts = {}) => new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide, ...opts });

function mesh(geo, material, pos = [0, 0, 0], { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(...pos);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}

/** 用世界坐标区间建一块板，避免手算中心点 */
function slab(mat, x0, x1, y0, y1, z0, z1) {
  const w = Math.max(0.02, x1 - x0);
  const h = Math.max(0.02, y1 - y0);
  const d = Math.max(0.02, z1 - z0);
  return mesh(
    new THREE.BoxGeometry(w, h, d),
    mat,
    [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
    { cast: false },
  );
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

/** 大地与远山：正式模型只到站台/场院，镜头窗外需要地平线 */
function buildOutdoors() {
  const g = new THREE.Group();
  const ground = mesh(new THREE.PlaneGeometry(700, 700), lam(COLORS.sand), [0, GROUND_Y, -60], { cast: false });
  ground.rotation.x = -Math.PI / 2;
  g.add(ground);
  // 远处沙丘：地平线剪影
  for (const [dx, dz, r] of [[-60, -70, 26], [-10, -86, 34], [40, -74, 22], [-110, -60, 20], [90, -64, 24]]) {
    g.add(mesh(new THREE.ConeGeometry(r, r * 0.34, 9), lam(COLORS.sandDark), [dx, GROUND_Y, dz], { cast: false }));
  }
  // 站台外的电线杆：车窗里唯一能读出「车在动」的中景。
  // 间距 20（不是 10）：间距 10 时总有一根落在车门视线上，从车内看像一根黑杆
  // 插在门洞正中；按 20 排布后最近的杆相对门洞中线偏移 8 单位，投影到洞口外。
  for (let x = -44; x <= 26; x += 20) {
    g.add(slab(lam(COLORS.steelDark), x, x + 0.3, GROUND_Y, GROUND_Y + 12, -38.2, -37.9));
    g.add(slab(lam(COLORS.steelDark), x - 0.9, x + 1.2, GROUND_Y + 11.2, GROUND_Y + 11.45, -38.1, -38));
  }
  return g;
}

/** 灰盒站台：正式模型加载失败时的占位，尺寸与正式模型一致 */
function buildGreyStation() {
  const g = new THREE.Group();
  g.add(slab(lam(COLORS.concrete), -36, 16, PLATFORM_Y - 0.6, PLATFORM_Y, -24, -15));
  g.add(slab(lam(COLORS.sandDark), 8, 20, PLATFORM_Y, 10.6, -32.1, -24.9));
  for (const z of [-8.1, -11.9]) {
    g.add(slab(lam(COLORS.steelDark), -44, 30, 1.0, 1.3, z - 0.14, z + 0.14));
  }
  for (let x = -43; x <= 29; x += 4) {
    g.add(slab(lam(COLORS.steel), x, x + 0.55, 0.8, 1.0, -12.2, -7.8));
  }
  return g;
}

/** 灰盒车厢外壳（正式模型缺失时使用）：只有车顶 + 车门，侧壁由内壳兼任 */
function buildGreyCar() {
  const group = new THREE.Group();
  group.add(slab(lam(COLORS.carBody), CAR.x0, CAR.x1, CAR.y1, CAR.y1 + 0.45, CAR.z0, CAR.z1));
  const door = new THREE.Group();
  door.position.set(-10.9, 6.9, -14.25);
  door.add(slab(lamD(COLORS.carDark), -2.2, 0, -2.6, 2.6, -0.08, 0.08));
  group.add(door);
  return { group, door, wheels: [], steps: [] };
}

/**
 * 车厢内壳：正式车身 car_body 是实心盒（双面），从车内看不到窗洞与门洞。
 * 这里按同一套尺寸补一层带开口的内壁，并隐藏原车身 —— 外表面颜色与 car_body 同色。
 * 正式模型的车窗/门洞节点本身也是平贴在车身上的整块面板（不是洞），
 * 所以平台侧的门窗改由这里统一重建，细节见 loadFormalModels 里的隐藏列表。
 */
const WINDOW_XS = [[-41, -38], [-37, -34], [-33, -30], [-29, -26], [-25, -22], [-21, -18], [-17, -14]];

function buildCarShell() {
  const g = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({
    color: COLORS.carBody, emissive: 0x161f18, side: THREE.DoubleSide,
  });
  const frameMat = lamD(0x6f7264);
  const glassMat = lamD(0x2a3438);
  const glassClear = new THREE.MeshBasicMaterial({
    color: 0x9fb6bd, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide,
  });
  const wallZ = CAR.z0 + 0.03;
  const wall = (x0, x1, y0, y1) => g.add(slab(mat, x0, x1, y0, y1, wallZ, wallZ + 0.06));

  // 平台侧壁：留出 1 扇车窗与 2 个门洞
  wall(CAR.x0, -45.2, CAR.y0, CAR.y1);
  wall(-45.2, -42.8, CAR.y0, DOOR.y0);
  wall(-45.2, -42.8, DOOR.y1, CAR.y1);
  wall(-42.8, WINDOW.x0, CAR.y0, CAR.y1);
  wall(WINDOW.x0, WINDOW.x1, CAR.y0, WINDOW.y0);
  wall(WINDOW.x0, WINDOW.x1, WINDOW.y1, CAR.y1);
  wall(WINDOW.x1, -13.2, CAR.y0, CAR.y1);
  wall(-13.2, -10.8, CAR.y0, DOOR.y0);
  wall(-13.2, -10.8, DOOR.y1, CAR.y1);
  wall(-10.8, CAR.x1, CAR.y0, CAR.y1);

  // 远端壁 / 地板 / 顶 / 两端
  g.add(slab(mat, CAR.x0, CAR.x1, CAR.y0, CAR.y1, CAR.z1 - 0.06, CAR.z1));
  g.add(slab(mat, CAR.x0, CAR.x1, DOOR.y0, DOOR.y0 + 0.06, CAR.z0, CAR.z1));
  g.add(slab(mat, CAR.x0, CAR.x1, CAR.y1 - 0.06, CAR.y1, CAR.z0, CAR.z1));
  g.add(slab(mat, CAR.x0, CAR.x0 + 0.06, CAR.y0, CAR.y1, CAR.z0, CAR.z1));
  g.add(slab(mat, CAR.x1 - 0.06, CAR.x1, CAR.y0, CAR.y1, CAR.z0, CAR.z1));

  // 7 扇车窗：边框 + 玻璃；主角那扇用透明玻璃，其余不透明
  const fz0 = -14.14;
  const fz1 = -14.12;
  for (const [x0, x1] of WINDOW_XS) {
    if (x0 === WINDOW.x0) {
      const t = 0.12;
      g.add(slab(frameMat, x0 - t, x1 + t, WINDOW.y1, WINDOW.y1 + t, fz0, fz1));
      g.add(slab(frameMat, x0 - t, x1 + t, WINDOW.y0 - t, WINDOW.y0, fz0, fz1));
      g.add(slab(frameMat, x0 - t, x0, WINDOW.y0, WINDOW.y1, fz0, fz1));
      g.add(slab(frameMat, x1, x1 + t, WINDOW.y0, WINDOW.y1, fz0, fz1));
      g.add(slab(glassClear, x0, x1, WINDOW.y0, WINDOW.y1, fz0 - 0.05, fz0 - 0.03));
    } else {
      g.add(slab(frameMat, x0 - 0.12, x1 + 0.12, WINDOW.y0 - 0.12, WINDOW.y1 + 0.12, fz0, fz1));
      g.add(slab(glassMat, x0, x1, WINDOW.y0, WINDOW.y1, fz0 - 0.05, fz0 - 0.03));
    }
  }

  // 2 个门洞的门框（洞口本身留空，开门后能直接看到站台）
  const dz0 = -14.15;
  const dz1 = -14.13;
  for (const cx of [DOOR.x, DOOR.x - 32]) {
    const hw = DOOR.halfW + 0.12;
    g.add(slab(frameMat, cx - hw, cx + hw, DOOR.y1, DOOR.y1 + 0.12, dz0, dz1));
    g.add(slab(frameMat, cx - hw, cx + hw, DOOR.y0 - 0.12, DOOR.y0, dz0, dz1));
    g.add(slab(frameMat, cx - hw, cx - DOOR.halfW, DOOR.y0, DOOR.y1, dz0, dz1));
    g.add(slab(frameMat, cx + DOOR.halfW, cx + hw, DOOR.y0, DOOR.y1, dz0, dz1));
  }

  // 腰线：正式模型的 car_trim 是一整条（会横穿门洞），这里按门洞断开重建，两侧都补
  const trimMat = lamD(0xe2be4a);
  for (const [z0, z1] of [[-14.17, -14.12], [-5.88, -5.83]]) {
    for (const [x0, x1] of [[CAR.x0, -45.2], [-42.8, -13.2], [-10.8, CAR.x1]]) {
      g.add(slab(trimMat, x0, x1, 6.6, 7.16, z0, z1));
    }
  }

  // 车内补光：内壁是双面 Lambert，靠这儿把车厢提亮
  for (const x of [-40, -28, -16]) {
    const light = new THREE.PointLight(0xffd8a0, 130, 30, 1.6);
    light.position.set(x, CAR.y1 - 1.4, (CAR.z0 + CAR.z1) / 2);
    g.add(light);
  }
  // 命名：门洞相交检查与调试隐藏都按名字定位
  let i = 0;
  g.traverse((o) => {
    if (o.isMesh && !o.name) o.name = `car-shell-panel-${i++}`;
  });
  g.name = 'car-shell';
  return g;
}

/** 取车轮半径：轮节点可能是多 primitive 的 Group，用世界包围盒高度折半 */
function wheelRadius(obj) {
  const size = new THREE.Box3().setFromObject(obj).getSize(new THREE.Vector3());
  return Math.max(0.2, size.y / 2);
}

/**
 * 门洞净空盒（车厢局部坐标）：比真实洞口（x −13.2..−10.8、y 4.4..9.6）内缩，
 * 避开「门框/门板贴着洞口边」的浮点贴合误报，只抓真正伸进洞里的模型。
 */
const DOOR_CLEAR = { x0: -13.15, x1: -10.85, y0: 4.55, y1: 9.5, z0: -14.35, z1: -13.99 };
/** 门洞自身构件（门板、车梯、踏板立柱）：穿模检查与视线检查都排除 */
const DOOR_SELF = /^(door_car_[lr]|step_car_r|car_step_post_r|car_doorway)/;

/**
 * 门洞视线净空（集成层修正，不改正式模型文件）。
 *
 * 现象：车内眼位 y 8.6、门洞上沿 y 9.6，视线穿出洞口后继续上扬 —— 到雨棚前沿
 * （z −17.3）已升到 y≈10.1，到棚底远端（z −23.6）升到 y≈11.2；而雨棚最低处
 * 只有 y 9.64，于是从车内看出去，门洞上方横着一条雨棚底面的暗带，像穿了模。
 * 另：3 号雨棚立柱（x −14）与 2 号灯柱（x −12）正对门洞中线，投影正好落在
 * 洞口里，看起来像柱子插在门洞上。
 *
 * 处理：雨棚整体抬高 CANOPY_LIFT，立柱与吊牌吊杆自底端向上拉伸保持连接；
 * 立柱整体左移、2 号灯柱左移，让开门洞视线锥。建议美术在源模型同步这三处。
 */
const CANOPY_LIFT = 1.9;   // 棚底 9.64 → 11.54，高过视线在棚底远端的高度 11.2
const COLUMN_DX = -1.5;    // 3 号立柱 −14 → −15.5，投影移出洞口左边界 −13.2
const LAMP_DX = -4.6;      // 2 号灯柱 −12 → −16.6，让开门洞中线

/** 底端不动、向上拉伸 dy：立柱/吊杆抬棚后仍与棚底相接 */
function stretchFromBottom(node, dy) {
  const before = new THREE.Box3().setFromObject(node);
  const h = before.max.y - before.min.y;
  if (!(h > 0.01)) return;
  node.scale.y *= (h + dy) / h;
  node.updateMatrixWorld(true);
  const after = new THREE.Box3().setFromObject(node);
  node.position.y += before.min.y - after.min.y;
}

function openDoorSightline(station) {
  station.updateMatrixWorld(true);
  for (const name of ['canopy_roof', 'canopy_ribs']) {
    const node = station.getObjectByName(name);
    if (node) node.position.y += CANOPY_LIFT;
  }
  for (let i = 1; i <= 6; i++) {
    for (const name of [`canopy_column_${i}`, `canopy_column_base_${i}`]) {
      const node = station.getObjectByName(name);
      if (!node) continue;
      node.position.x += COLUMN_DX;
      stretchFromBottom(node, CANOPY_LIFT);
    }
  }
  for (const name of ['sign_hanger_1', 'sign_hanger_2']) {
    const node = station.getObjectByName(name);
    if (node) stretchFromBottom(node, CANOPY_LIFT);
  }
  for (const name of ['lamp_post_2', 'lamp_head_2', 'lamp_glass_2']) {
    const node = station.getObjectByName(name);
    if (node) node.position.x += LAMP_DX;
  }
  station.updateMatrixWorld(true);
}

async function loadFormalModels(train, greyStation, greyCar) {
  const loader = new GLTFLoader();
  try {
    const [pro, loco, car] = await Promise.all([
      loader.loadAsync(PROLOGUE_MODEL_URLS.prologue),
      loader.loadAsync(PROLOGUE_MODEL_URLS.trainLoco),
      loader.loadAsync(PROLOGUE_MODEL_URLS.trainCar),
    ]);
    for (const root of [pro.scene, loco.scene, car.scene]) {
      root.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
    }

    // 车窗玻璃改成半透明，车内才能看到窗外
    car.scene.traverse((o) => {
      const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      for (const m of mats) {
        if (m.name === 'car_glass') {
          m.transparent = true;
          m.opacity = 0.34;
          m.depthWrite = false;
        }
      }
    });

    // 实心车身隐藏，由带开口的内壳代替（外观同色，见 buildCarShell）；
    // 平台侧的车窗/门洞面板是整块平贴板，也一并交给内壳重建，才能真的看到窗外与站台
    for (const name of [
      'car_body', 'car_trim', 'car_window_a', 'car_window_frame_a',
      'car_doorway_l', 'car_doorway_r', 'car_doorway_inner_l', 'car_doorway_inner_r',
    ]) {
      const node = car.scene.getObjectByName(name);
      if (node) node.visible = false;
    }

    loco.scene.name = 'train-loco';
    car.scene.name = 'train-car';
    pro.scene.name = 'station';
    openDoorSightline(pro.scene);
    train.add(loco.scene, car.scene);
    greyStation.visible = false;
    greyCar.group.visible = false;

    const wheels = [];
    const wheelNames = [
      [car.scene, ['wheel_car_a1', 'wheel_car_a2', 'wheel_car_b1', 'wheel_car_b2']],
      [loco.scene, ['wheel_loco_d1', 'wheel_loco_d2', 'wheel_loco_d3', 'wheel_loco_l1', 'wheel_loco_t1']],
    ];
    for (const [root, names] of wheelNames) {
      for (const name of names) {
        const obj = root.getObjectByName(name);
        if (obj) wheels.push({ obj, r: wheelRadius(obj) });
      }
    }

    const door = car.scene.getObjectByName('door_car_r');
    const steps = ['step_car_r1', 'step_car_r2', 'step_car_r3']
      .map((n) => car.scene.getObjectByName(n))
      .filter(Boolean)
      .map((obj) => ({ obj, z: obj.position.z }));

    return { prologue: pro.scene, loco: loco.scene, car: car.scene, door, wheels, steps };
  } catch (err) {
    // 加载失败回退灰盒，不能白屏或卡开场
    console.warn('[l1-story] 正式模型加载失败，回退灰盒：', err?.message ?? err);
    return null;
  }
}

/**
 * 门洞穿模可重复检查（DEV）：两条判据，任一有输出即未通过。
 *
 * 一、净空：内缩门洞盒（DOOR_CLEAR，随列车位姿变换到世界）与场景全部可见网格
 *    求 AABB 相交，门板/车梯自身除外 —— 抓「模型真的伸进洞口」。
 * 二、视线：把相机摆到车门相位（默认车内眼位 DOOR_EYE、fov 52），从门洞开口
 *    打 25×39 采样射线，首个命中只允许天空、室外地面/沙丘（outdoors）、站台
 *    地面（platform_slab/joints）与门洞自身构件 —— 抓「模型没伸进洞口、但横在
 *    门口把洞口挡掉一条」这类穿模（雨棚横条就属于这种，净空盒判不出来）。
 *
 * 返回 { pass, clipped, sightline, blockedBy, samples }；调用后相机会还原。
 */
export function doorClearance(refs, { eye = DOOR_EYE, look = DOOR_LOOK, fov = 52 } = {}) {
  const { scene, train } = refs;
  const root = scene.scene;
  root.updateMatrixWorld(true);

  const aperture = new THREE.Box3(
    new THREE.Vector3(DOOR_CLEAR.x0, DOOR_CLEAR.y0, DOOR_CLEAR.z0),
    new THREE.Vector3(DOOR_CLEAR.x1, DOOR_CLEAR.y1, DOOR_CLEAR.z1),
  ).applyMatrix4(train.matrixWorld);

  const shown = (o) => {
    for (let q = o; q; q = q.parent) if (!q.visible) return false;
    return true;
  };
  const label = (o) => o.name || `${o.type}@${o.parent?.name || '?'}`;
  const fmt = (b) => `x ${b.min.x.toFixed(2)}..${b.max.x.toFixed(2)} `
    + `y ${b.min.y.toFixed(2)}..${b.max.y.toFixed(2)} `
    + `z ${b.min.z.toFixed(2)}..${b.max.z.toFixed(2)}`;

  // 一、净空
  const box = new THREE.Box3();
  const clipped = [];
  root.traverse((o) => {
    if (!o.isMesh || !shown(o) || DOOR_SELF.test(o.name)) return;
    box.setFromObject(o);
    if (!box.isEmpty() && box.intersectsBox(aperture)) clipped.push(`${label(o)}  ${fmt(box)}`);
  });

  // 二、视线：临时把相机摆到车门相位
  const cs = scene.camState;
  const saved = {
    radius: cs.radius, phi: cs.phi, theta: cs.theta, target: cs.target.clone(), fov: scene.camera.fov,
  };
  const eyeV = new THREE.Vector3(...eye);
  const lookV = new THREE.Vector3(...look);
  const radius = Math.max(0.01, eyeV.distanceTo(lookV));
  cs.target.copy(lookV);
  cs.radius = radius;
  cs.phi = Math.asin(THREE.MathUtils.clamp((eyeV.y - lookV.y) / radius, -1, 1));
  cs.theta = Math.atan2(eyeV.x - lookV.x, eyeV.z - lookV.z);
  scene.camera.fov = fov;
  scene.camera.updateProjectionMatrix();
  scene._updateCamera(true);
  scene.camera.updateMatrixWorld(true); // Sprite 射线要用相机世界矩阵
  root.updateMatrixWorld(true);

  const isOutdoor = (o) => {
    for (let q = o; q; q = q.parent) if (q.name === 'outdoors') return true;
    return false;
  };
  const allowed = (h) => isOutdoor(h.object) || DOOR_SELF.test(h.object.name)
    || /^platform_(slab|joints)$/.test(h.object.name);

  const rc = new THREE.Raycaster();
  rc.camera = scene.camera; // 场景里有 Sprite，raycaster 必须带相机
  const NX = 25;
  const NY = 39;
  const zPlane = (aperture.min.z + aperture.max.z) / 2;
  const tally = new Map();
  const blocked = [];
  for (let iy = 0; iy < NY; iy++) {
    const y = aperture.min.y + (aperture.max.y - aperture.min.y) * ((iy + 0.5) / NY);
    for (let ix = 0; ix < NX; ix++) {
      const x = aperture.min.x + (aperture.max.x - aperture.min.x) * ((ix + 0.5) / NX);
      const p = new THREE.Vector3(x, y, zPlane);
      rc.set(eyeV, p.sub(eyeV).normalize());
      const hit = rc.intersectObject(root, true).find((h) => h.object.isMesh && shown(h.object));
      const name = hit ? label(hit.object) : 'sky';
      const rec = tally.get(name) || { name, hits: 0, nearest: Infinity };
      rec.hits++;
      if (hit) rec.nearest = Math.min(rec.nearest, hit.distance);
      tally.set(name, rec);
      if (hit && !allowed(hit)) blocked.push(`${name}@${hit.distance.toFixed(1)}`);
    }
  }

  // 还原相机，避免调试检查打断正在播的演出
  cs.radius = saved.radius;
  cs.phi = saved.phi;
  cs.theta = saved.theta;
  cs.target.copy(saved.target);
  scene.camera.fov = saved.fov;
  scene.camera.updateProjectionMatrix();
  scene._updateCamera(true);

  const sightline = [...tally.values()]
    .sort((a, b) => b.hits - a.hits)
    .map((r) => `${r.name}  ${r.hits}  ray${r.nearest === Infinity ? ' ∞' : ` ${r.nearest.toFixed(1)}`}`);
  const blockedBy = [...new Set(blocked.map((b) => b.split('@')[0]))];

  return {
    pass: clipped.length === 0 && blocked.length === 0,
    aperture: fmt(aperture),
    clipped,
    sightline,
    blockedBy,
    samples: { rays: NX * NY, blocked: blocked.length },
  };
}

export async function buildPrologue1(scene) {
  scene.scene.fog = new THREE.Fog(0xcdb98f, 150, 620);
  scene.renderer.setClearColor(0xcdb98f, 1);
  scene.camera.fov = 30;
  scene.camera.updateProjectionMatrix();
  scene.postMat.uniforms.uTilt.value = 0.25;
  scene.sun.position.set(-120, 170, -160);
  scene.sun.intensity = 5.2;
  scene.hemi.intensity = 4.2;
  // 过场期间关闭待机飘移：跳过与播完的相机终态必须逐位一致
  scene.idleDrift = false;

  // 第一人称：眼位在车厢内，注视窗外；起手位置与进站动画 t=0 对齐（列车在 −START_X）
  const eye = new THREE.Vector3(WINDOW_EYE[0] - START_X, WINDOW_EYE[1], WINDOW_EYE[2]);
  const look = new THREE.Vector3(WINDOW_LOOK[0] - START_X, WINDOW_LOOK[1], WINDOW_LOOK[2]);
  const radius = eye.distanceTo(look);
  scene.camState.target.copy(look);
  scene.camState.radius = radius;
  scene.camState.phi = Math.asin((eye.y - look.y) / radius);
  scene.camState.theta = Math.atan2(eye.x - look.x, eye.z - look.z);
  scene._updateCamera(true);

  const root = new THREE.Group();
  scene.scene.add(root);

  const outdoors = buildOutdoors();
  outdoors.name = 'outdoors';
  root.add(outdoors);
  const greyStation = buildGreyStation();
  root.add(greyStation);
  const greyCar = buildGreyCar();

  const train = new THREE.Group();
  train.name = 'train';
  train.position.set(-START_X, 0, 0);
  train.add(greyCar.group);
  root.add(train);

  const shell = buildCarShell();
  train.add(shell);

  const formal = await loadFormalModels(train, greyStation, greyCar);
  const rig = formal ?? greyCar;
  if (formal?.prologue) root.add(formal.prologue);

  // 贴窗沙粒：跟着车厢走，形成“打在玻璃上”的近景
  const windowDust = makeDust(46, {
    x: [WINDOW.x0, WINDOW.x1],
    y: [WINDOW.y0, WINDOW.y1],
    z: [WINDOW.z + 0.02, WINDOW.z + 0.05],
  }, { size: 3, opacity: 0.9 });
  for (let i = 0; i < windowDust.vel.length; i++) windowDust.vel[i] = 0.15 + Math.random() * 0.55;
  shell.add(windowDust.points);

  // 虎子：精灵 + 序列帧；先藏起来，镜头回头后再出现
  const huzi = await createSpriteActor(scene, {
    at: [HUZI_LAND[0], -HUZI_LAND[2], HUZI_LAND[1]],
    size: HUZI_SIZE,
    name: '虎子',
    shadow: false,
  });
  await huzi.setPose('stand');
  huzi.sprite.visible = false;

  // 风沙：站台与车窗之间的空气层
  const dust = makeDust(360, { x: [-34, -4], y: [2.2, 12], z: [-24, -8] }, { size: 2, opacity: 0.5 });
  root.add(dust.points);

  // 车门扬尘
  const burst = makeDust(70, { x: [DOOR.x - 2, DOOR.x + 2], y: [2.4, 5.2], z: [-17, -13.4] }, { size: 3, opacity: 0 });
  burst.mat.opacity = 0;
  root.add(burst.points);
  const burstEmit = () => {
    const pos = burst.geo.attributes.position;
    for (let i = 0; i < burst.vel.length; i++) {
      pos.setXYZ(i, DOOR.x - 1.6 + Math.random() * 3.2, 2.4 + Math.random() * 2.4, -16.6 + Math.random() * 3);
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
        arr[i * 3 + 2] += Math.sin((arr[i * 3] + i) * 0.7) * dt * 0.4;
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
    if (import.meta.env?.DEV) delete window.__l1DoorCheck;
  };

  const refs = {
    scene,
    root,
    train,
    shell,
    door: rig.door,
    wheels: rig.wheels,
    steps: rig.steps,
    formalModels: formal,
    huzi,
    burst: { ...burst, emit: burstEmit },
    dispose,
  };
  // 验收用：控制台执行 __l1DoorCheck() 输出门洞净空/视线检查结果
  if (import.meta.env?.DEV) {
    window.__l1DoorCheck = (opts) => {
      const res = doorClearance(refs, opts);
      console.log(`[l1-door] ${res.pass ? 'PASS' : 'FAIL'}`, res);
      return res;
    };
    refs.doorCheck = () => doorClearance(refs);
  }
  return refs;
}

/** 第一人称分镜：车窗 → 进站 → 开门 → 踏出车门 → 回头 → 虎子下车 → 对镜头说话 */
export function buildPrologue1Cues(tl, r, fx = {}) {
  const { train, door, wheels, steps, huzi, burst, scene } = r;

  // 车梯与车门同步动作：踏板外抽 0.30，门绕 Y 轴 95°
  const stepSlide = tl.cue({
    id: 'steps',
    dur: 400,
    onStart: () => {},
    update: (t) => {
      for (const s of steps) s.obj.position.z = s.z - 0.3 * t;
    },
    poster: () => {
      for (const s of steps) s.obj.position.z = s.z - 0.3;
    },
  });

  const arrival = tl.cue({
    id: 'train-arrive',
    dur: 4200,
    onStart: () => { train.visible = true; },
    update: (t) => {
      const e = EASINGS.outCubic(t); // 进站减速：先快后慢
      const x = -START_X * (1 - e);
      train.position.x = x;
      const jolt = t > 0.93 ? Math.sin(((t - 0.93) / 0.07) * Math.PI) * 0.1 : 0;
      train.position.y = -jolt;
      // 轮子按实际滚动距离转，任何帧率下都与位移一致
      for (const w of wheels) w.obj.rotation.z = -(x + START_X) / w.r;
      // 相机在车内，随车窗一起平移；外面站台从窗中滑过
      scene.camState.target.set(x + WINDOW_LOOK[0], WINDOW_LOOK[1] - jolt, WINDOW_LOOK[2]);
      scene._updateCamera(true);
    },
    poster: () => {
      train.position.set(0, 0, 0);
      for (const w of wheels) w.obj.rotation.z = -START_X / w.r;
      scene.camState.target.set(WINDOW_LOOK[0], WINDOW_LOOK[1], WINDOW_LOOK[2]);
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
      huzi.setLift(air * 0.3);
      huzi.setSquash(1 - 0.03 * air, 1 + 0.04 * air);
    },
    poster: () => {
      huzi.setLift(0);
      huzi.setSquash(1, 1);
      huzi.setPose('surprise', { mirror: true });
    },
  });

  const doorOpen = tl.numTo(door.rotation, 'y', -THREE.MathUtils.degToRad(95), 620, { ease: 'inOutQuad', id: 'door' });
  const doorDust = tl.cue({
    id: 'door-dust',
    dur: 760,
    onStart: () => burst.emit(),
    update: (t) => { burst.mat.opacity = 0.85 * (1 - t); },
    poster: () => { burst.mat.opacity = 0; },
  });

  // 相位标记：供调试与截图停在指定构图（?storyhold=door / off / notice / line）
  const mark = (name) => tl.call(() => fx.phase?.(name), `phase-${name}`);

  // 回头看车门的转身角：从「沿站台看」回到 +z（面向列车）
  const turnDelta = -Math.atan2(OFF_LOOK[0] - OFF_EYE[0], OFF_LOOK[2] - OFF_EYE[2]);

  return tl.seq([
    mark('closeup'),
    tl.wait(320),
    arrival,
    mark('arrived'),
    tl.wait(260),

    // 切到车门内视角：先广角，才能把整扇门收进画面
    tl.fovTo(52, 0),
    tl.camPose(DOOR_EYE, DOOR_LOOK, 0, { id: 'cut-door' }),
    mark('door-ready'),
    tl.wait(240),
    tl.all([doorOpen, stepSlide, tl.call(() => burst.emit(), 'dust-emit'), doorDust]),
    mark('door'),
    tl.wait(260),

    // 第一人称踏出车门：连续前移 + 踏步下沉，落位后顺着站台看向站房
    tl.camPose(OFF_EYE, OFF_LOOK, 1200, { ease: 'inOutCubic', id: 'step-out' }),
    tl.dip(0.14, 220),
    mark('off'),
    tl.wait(240),

    // 原地回头，面向车门
    tl.turn(turnDelta, 900, {
      from: { pos: OFF_EYE, target: OFF_LOOK },
    }),
    mark('turn'),
    tl.wait(160),
    tl.camPose(BACK_EYE, BACK_LOOK, 900, { ease: 'inOutCubic', id: 'back-up' }),
    tl.wait(160),

    // 虎子沿车梯下到站台，落在镜头前
    tl.call(() => {
      huzi.place(DOOR.x, 4.4, -13.9);
      huzi.sprite.visible = true;
      huzi.setPose('stand');
    }, 'huzi-enter'),
    tl.wait(160),
    hop([DOOR.x, 3.8, -14.45], 0.5, 360),
    land(1.1, 0.86),
    tl.wait(80),
    hop([DOOR.x, 3.2, -14.75], 0.45, 340),
    land(1.1, 0.86),
    tl.wait(80),
    hop([DOOR.x, PLATFORM_Y, -15.05], 0.4, 320),
    land(1.12, 0.84),
    tl.wait(80),
    hop([HUZI_LAND[0], HUZI_LAND[1], HUZI_LAND[2]], 0.3, 300),
    land(1.16, 0.8, 170),
    mark('huzi-down'),
    tl.wait(120),
    tl.call(() => huzi.setPose('stand'), 'huzi-stand'),
    tl.wait(120),
    look('look_left', true, -0.3, 420),
    tl.wait(100),
    look('look_right', false, 0.3, 420),
    tl.wait(100),
    look('stand', false, 0, 220),
    mark('look'),

    // 推近到虎子：他始终是面向相机的 billboard，视线对镜头
    tl.all([
      tl.fovTo(45, 700),
      tl.camPose(TALK_EYE, TALK_LOOK, 1000, { ease: 'inOutCubic', id: 'dialogue-push' }),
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
