import * as THREE from 'three';
import { EASINGS } from '../engine/timeline.js';
import { createSpriteActor } from '../engine/actor.js';

/**
 * 第一关开场「进站」：灰盒站台 + 轨道 + 列车 + 风沙粒子。
 * 资产未到位前全部用基础几何体搭白模，用来验证时间轴、运镜、跳过与角色动作。
 * 坐标直接用 three 坐标（不经 Blender b2t 转换）；只有精灵仍按 b2t 约定传 at。
 */

const START_X = 34;             // 列车初始偏移（从画面右侧进站）
const PLATFORM_Y = 0.6;         // 站台面高度
const DOOR_X = -1.2;            // 车门中心（世界 x）
const TRAIN_Z = -2.7;           // 列车中心线
const WINDOW = { x: 2.6, y: 3.0, z: -1.28 }; // 特写车窗（世界坐标，列车停稳时）
const HUZI_START = [-1.2, 1.15, -1.0];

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
  coat: 0x5a6c74,
  trouser: 0x2b3439,
  skin: 0xc9a27a,
  pack: 0x6b573a,
};

const lam = (color, opts = {}) => new THREE.MeshLambertMaterial({ color, ...opts });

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
  group.position.set(START_X, 0, TRAIN_Z);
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
    group.add(box(len, bodyH, 2.8, COLORS.train, cx, 1.05 + bodyH / 2, 0));
    group.add(box(len + 0.2, 0.22, 2.9, COLORS.trainDark, cx, 1.05 + bodyH + 0.1, 0));
    group.add(box(len - 0.6, 0.45, 2.0, COLORS.trainDark, cx, 0.92, 0));
    addWheels(cx, len);
    return bodyH;
  };

  addCar(0, 12);
  addCar(12.6, 12);
  addCar(25.2, 11, true);

  // 车厢 A：车窗 + 车门（朝向站台的一侧，本地 +z）
  for (const wx of [-5.0, -3.6, -2.2, 0.0, 2.6, 4.0, 5.1]) {
    group.add(box(1.25, 1.05, 0.06, COLORS.trainDark, wx, WINDOW.y, 1.41, { cast: false }));
    group.add(box(1.03, 0.83, 0.03, COLORS.glass, wx, WINDOW.y, 1.45, { cast: false }));
  }
  // 特写车窗：玻璃上的沙粒与一道抹痕（贴在车体上，随车移动）
  const grains = new THREE.Group();
  for (let i = 0; i < 26; i++) {
    const s = 0.006 + Math.random() * 0.008;
    const grain = box(s, s, 0.004, 0xd8c08c, WINDOW.x - 0.45 + Math.random() * 0.9, WINDOW.y - 0.36 + Math.random() * 0.72, 1.47, { cast: false, receive: false });
    grain.rotation.z = Math.random() * Math.PI;
    grains.add(grain);
  }
  grains.add(box(0.52, 0.025, 0.008, 0xb9a887, WINDOW.x, WINDOW.y - 0.28, 1.47, { cast: false, receive: false }));
  group.add(grains);

  // 车门：铰链在左，向外（+z）转开
  group.add(box(1.24, 2.15, 0.03, 0x1e2723, DOOR_X, 2.17, 1.42, { cast: false }));
  const doorPivot = new THREE.Group();
  doorPivot.position.set(DOOR_X - 0.6, 1.15, 1.46);
  const panel = box(1.2, 2.05, 0.06, COLORS.trainDark, 0.6, 1.02, 0);
  doorPivot.add(panel);
  group.add(doorPivot);

  // 车门踏梯
  group.add(box(1.3, 0.12, 0.6, COLORS.steel, DOOR_X, 0.92, 1.95));
  group.add(box(1.1, 0.12, 0.4, COLORS.steelDark, DOOR_X, 0.68, 2.2));

  // 车头细节
  group.add(box(0.5, 0.5, 0.5, COLORS.steelDark, 25.2 - 4.2, 4.35, 0.8));
  group.add(box(1.1, 0.7, 2.4, COLORS.rust, 25.2 + 5.2, 1.9, 0));

  return { group, wheels, doorPivot };
}

function buildPlayer() {
  const g = new THREE.Group();
  g.add(box(0.17, 0.74, 0.2, COLORS.trouser, -0.14, 0.37, 0));
  g.add(box(0.17, 0.74, 0.2, COLORS.trouser, 0.14, 0.37, 0));
  g.add(box(0.54, 0.8, 0.34, COLORS.coat, 0, 1.12, 0));
  g.add(box(0.13, 0.72, 0.18, COLORS.coat, -0.34, 1.12, 0));
  g.add(box(0.13, 0.72, 0.18, COLORS.coat, 0.34, 1.12, 0));
  g.add(box(0.4, 0.55, 0.22, COLORS.pack, 0, 1.1, -0.26));
  g.add(mesh(new THREE.SphereGeometry(0.18, 10, 8), lam(COLORS.skin), [0, 1.7, 0]));
  g.add(box(0.42, 0.1, 0.42, COLORS.steelDark, 0, 1.86, 0, { cast: false }));
  g.visible = false;
  return g;
}

export async function buildPrologue1(scene) {
  scene.scene.fog = new THREE.Fog(0xcdb98f, 46, 240);
  scene.renderer.setClearColor(0xcdb98f, 1);
  scene.camera.fov = 26;
  scene.camera.updateProjectionMatrix();
  scene.postMat.uniforms.uTilt.value = 0.25;
  scene.sun.position.set(-50, 80, 60);
  scene.sun.intensity = 4.8;
  scene.hemi.intensity = 2.2;
  scene.camState.radius = 2.9;
  // 过场期间关闭待机飘移：跳过与播完的相机终态必须逐位一致
  scene.idleDrift = false;
  scene.camState.phi = 0.02;
  scene.camState.theta = 0.0;
  scene.camState.target.set(START_X + WINDOW.x, WINDOW.y, WINDOW.z);
  scene._updateCamera(true);

  const root = new THREE.Group();
  scene.scene.add(root);

  // 地面与站台
  root.add(box(360, 0.2, 360, COLORS.sand, 0, -0.1, 0, { cast: false }));
  root.add(box(54, 0.6, 7, COLORS.concrete, 0, 0.3, 3.0));
  root.add(box(54, 0.14, 0.28, COLORS.concreteDark, 0, 0.67, -0.34, { cast: false }));

  // 轨道与轨枕
  for (const dz of [-0.72, 0.72]) root.add(box(140, 0.12, 0.16, COLORS.rail, 0, 0.08, TRAIN_Z + dz, { cast: false }));
  for (let x = -64; x <= 64; x += 4) {
    root.add(box(0.26, 0.1, 2.8, COLORS.sleeper, x, 0.03, TRAIN_Z, { cast: false }));
  }

  // 站房、站牌、长凳、灯柱
  root.add(box(44, 5.2, 8, COLORS.sandDark, 0, 2.6, -14));
  for (const wx of [-14, -8, -2, 4, 10, 16]) {
    root.add(box(1.4, 1.0, 0.1, COLORS.trainDark, wx, 2.6, -9.95, { cast: false }));
  }
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 1.1),
    new THREE.MeshBasicMaterial({ map: signTexture('中卫站'), transparent: false }),
  );
  sign.position.set(8.5, 2.7, 6.4);
  root.add(sign);
  root.add(box(0.16, 2.4, 0.16, COLORS.steelDark, 6.5, 1.8, 6.4));
  root.add(box(0.16, 2.4, 0.16, COLORS.steelDark, 10.5, 1.8, 6.4));
  root.add(box(2.8, 0.14, 0.62, COLORS.pack, -8, 1.05, 3.4));
  root.add(box(2.8, 0.7, 0.12, COLORS.pack, -8, 1.4, 3.68));
  for (const lx of [-12, 2, 16]) {
    root.add(box(0.14, 3.4, 0.14, COLORS.steelDark, lx, 2.3, 5.6));
    root.add(box(0.42, 0.32, 0.42, 0xf2dfae, lx, 4.2, 5.6, { cast: false }));
  }

  // 远景沙丘
  for (const [dx, dz, s] of [[-40, -34, 16], [-12, -40, 22], [20, -36, 18], [48, -30, 14]]) {
    const dune = mesh(new THREE.ConeGeometry(s, s * 0.42, 9), lam(COLORS.sandDark), [dx, 0, dz], { cast: false });
    root.add(dune);
  }

  // 列车
  const train = buildTrain();
  root.add(train.group);

  // 玩家（灰盒小人）
  const player = buildPlayer();
  player.position.set(DOOR_X, 1.15, -1.75);
  root.add(player);

  // 虎子：精灵 + 序列帧封装；先从车门内待命，玩家下车后再出现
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
    for (const cloud of [dust, burst]) {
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
  };

  return {
    scene,
    root,
    train: train.group,
    wheels: train.wheels,
    doorPivot: train.doorPivot,
    windowLocal: { ...WINDOW },
    player,
    huzi,
    burst: { ...burst, emit: burstEmit },
    dispose,
  };
}

/** 开场分镜：特写 → 进站停稳 → 拉远 → 车门 → 玩家下车 → 虎子三跳 → 张望 → 注意 → 台词 */
export function buildPrologue1Cues(tl, r, fx = {}) {
  const { train, wheels, doorPivot, player, huzi, burst, scene } = r;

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
      train.position.y = t > 0.93 ? Math.sin(((t - 0.93) / 0.07) * Math.PI) * 0.035 : 0;
      // 特写阶段镜头跟着车窗走，拉远与进站同时发生
      scene.camState.target.set(x + r.windowLocal.x, r.windowLocal.y, r.windowLocal.z);
      scene.camState.radius = 2.9 + 7.0 * t;
      scene._updateCamera(true);
    },
    poster: () => {
      train.position.set(0, 0, TRAIN_Z);
      for (const w of wheels) w.rotation.z = 0;
      scene.camState.target.set(r.windowLocal.x, r.windowLocal.y, r.windowLocal.z);
      scene.camState.radius = 9.9;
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

  /** 张望：序列帧 + 轻微左右位移；新帧未到位时用镜像占位 */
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

  // 相位标记：供调试与截图停在指定构图（?storyhold=wide）
  const mark = (name) => tl.call(() => fx.phase?.(name), `phase-${name}`);

  return tl.seq([
    mark('closeup'),
    tl.wait(320),
    arrival,
    mark('arrived'),
    tl.wait(300),
    tl.camTo({ target: [0.2, 2.5, 1.2], radius: 26, phi: 0.24, theta: 0.16 }, 1900),
    mark('wide'),
    tl.camTo({ target: [0.0, 1.5, 1.2], radius: 14, phi: 0.13, theta: 0.05 }, 1300),
    mark('platform'),
    tl.wait(160),
    tl.all([doorOpen, tl.call(() => burst.emit(), 'dust-emit'), doorDust]),
    mark('door'),
    tl.wait(180),
    tl.call(() => { player.visible = true; player.position.set(DOOR_X, 1.15, -1.75); }, 'player-show'),
    tl.moveTo(player, [DOOR_X, 0.96, -0.72], 520),
    tl.moveTo(player, [DOOR_X, PLATFORM_Y, 1.5], 760),
    mark('off'),
    tl.wait(120),
    tl.call(() => {
      huzi.place(HUZI_START[0], HUZI_START[1], -0.55);
      huzi.sprite.visible = true;
      huzi.setPose('stand');
    }, 'huzi-enter'),
    tl.wait(160),
    hop([-0.55, 0.92, 0.0], 0.35, 380),
    land(1.12, 0.84),
    tl.wait(90),
    hop([0.0, 0.74, 0.8], 0.3, 360),
    land(1.12, 0.84),
    tl.wait(90),
    hop([0.45, PLATFORM_Y, 1.5], 0.26, 340),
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
    tl.all([
      tl.camTo({ target: [0.45, 1.6, 1.5], radius: 11.5, phi: 0.08, theta: 0.02 }, 1000),
      notice,
    ]),
    mark('notice'),
    tl.call(() => fx.hideBang?.(), 'bang-hide'),
    tl.say('你就是队里派来跟我搭班的吧？我叫虎子，你叫我虎子就行嘎嗷。', {
      who: '虎子', hold: 2400, type: 24,
    }),
    mark('line'),
    tl.wait(200),
    mark('end'),
  ]);
}
