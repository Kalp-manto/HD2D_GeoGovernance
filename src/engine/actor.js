import * as THREE from 'three';

/**
 * 虎子（及后续村民）的精灵角色封装：序列帧 + 程序化位移/挤压/镜像。
 *
 * 占位策略：共享目录暂未提供 huzi_* 新帧时，所有新姿势回落到现有的
 * stand / dig / note 三帧；把 PNG 放进 public/art/sprite/huzi_*.png 后，
 * 下面的 glob 会在构建时自动识别并优先使用，不需要改代码。
 */
const NEW_FRAME_URLS = import.meta.glob('../../public/art/sprite/huzi_*.png', {
  eager: true,
  query: '?url',
  import: 'default',
});

/** huzi_hop_up.png → 'hop_up' */
const NEW_FRAMES = Object.fromEntries(
  Object.entries(NEW_FRAME_URLS).map(([path, url]) => [
    path.split('/').pop().replace(/^huzi_/, '').replace(/\.png$/, ''),
    url,
  ]),
);

const BASE_FRAMES = {
  stand: 'crew_stand',
  dig: 'crew_dig',
  note: 'crew_note',
};

/** 新帧未到位时的回退姿势 */
const POSE_FALLBACK = {
  hop_up: 'stand',
  hop_down: 'stand',
  look_left: 'stand',
  look_right: 'stand',
  surprise: 'stand',
  walk_a: 'stand',
  walk_b: 'stand',
};

function resolveFrame(pose) {
  const newUrl = NEW_FRAMES[pose];
  if (newUrl) return newUrl;
  const fallback = POSE_FALLBACK[pose] ?? (BASE_FRAMES[pose] ? pose : 'stand');
  return `/art/sprite/${BASE_FRAMES[fallback]}.png`;
}

/**
 * @param {import('./hd2d.js').Hd2dScene} scene
 * @param {{ at:number[], size?:number, name?:string }} spec  at 沿用 Blender 坐标约定
 */
export async function createSpriteActor(scene, { at, size = 2.4, name = '', shadow = true } = {}) {
  const sprite = await scene.addSprite({
    sprite: 'crew_stand', at, size, name, shadow: shadow ? 0.8 : false,
  });
  const baseScale = sprite.scale.clone();
  const base = sprite.userData.base.clone();

  let facing = 1;
  let lift = 0;
  let sx = 1;
  let sy = 1;
  let url = resolveFrame('stand');

  const apply = () => {
    sprite.scale.set(baseScale.x * sx * facing, baseScale.y * sy, 1);
    sprite.position.x = base.x;
    sprite.position.z = base.z;
    // 以底边为支点做挤压：中心随高度收缩下移，脚不悬空
    sprite.position.y = base.y + lift - (1 - sy) * baseScale.y * 0.5;
  };

  const api = {
    sprite,

    /** 换姿势（序列帧）：同一张纹理不重复请求，回退帧与正式帧都走纹理缓存 */
    async setPose(next, { mirror } = {}) {
      // 新帧自带朝向（如 look_left/right），只在占位帧上用镜像模拟左右
      if (mirror !== undefined) facing = mirror && !NEW_FRAMES[next] ? -1 : 1;
      const nextUrl = resolveFrame(next);
      if (nextUrl !== url) {
        const tex = await scene._tex(nextUrl);
        sprite.material.map = tex;
        sprite.material.needsUpdate = true;
        url = nextUrl;
      }
      apply();
    },

    /** 以「脚底世界坐标」摆放 */
    place(x, y, z) {
      base.set(x, y + baseScale.y / 2, z);
      apply();
    },

    groundPos() {
      return { x: base.x, y: base.y - baseScale.y / 2, z: base.z };
    },

    setLift(v) {
      lift = v;
      apply();
    },

    setSquash(x, y) {
      sx = x;
      sy = y;
      apply();
    },

    reset() {
      lift = 0;
      sx = 1;
      sy = 1;
      apply();
    },

    /** 头顶世界坐标，供「！」气泡投影 */
    headWorld(pad = 0.35) {
      return new THREE.Vector3(base.x, base.y + lift + baseScale.y * 0.5 + pad, base.z);
    },
  };

  apply();
  return api;
}
