/** 村庄场景注册表：每关一份独立配置，复用 villageHub 的交互与生命周期。 */
import {
  VILLAGE_MODEL, VILLAGE_PEOPLE, VILLAGE_HUZI, VILLAGE_ANIMALS,
  VILLAGE_CAMERA, villageH,
} from './village1.js';

export const VILLAGES = {
  1: {
    id: 'village1',
    title: '沙漠村庄',
    subtitle: '找村民聊聊，或到村口返回取证现场 · 拖动可转动视角',
    model: VILLAGE_MODEL,
    height: villageH,
    people: VILLAGE_PEOPLE,
    huzi: VILLAGE_HUZI,
    animals: VILLAGE_ANIMALS,
    modelProps: [
      { model: '/models/station.glb', at: [27, 23.1], rotation: 0, scale: 0.92, entry: 'station1' },
    ],
    camera: VILLAGE_CAMERA,
    gate: { at: [0, -29], label: '回取证现场' },
    sky: '/art/scene/sky_desert.png',
    fog: 0xd8c39a,
    fogNear: 120,
    fogFar: 330,
    light: {
      sun: 0xfff0cf, sunIntensity: 2.7, dir: [-70, 95, 55],
      ambient: 0xbdd3e0, hemiIntensity: 0.9, fill: 0x8fb6d0,
    },
  },
  2: {
    id: 'village2',
    title: '灌区村庄',
    subtitle: '渠水、机井与葵花田围着村子 · 到村口可返回取证现场',
    model: '/models/village2.glb',
    height: (x, y) => 0.16 * Math.sin(x * 0.10) * Math.cos(y * 0.08)
      + 0.08 * Math.sin((x - y) * 0.15),
    // 以下坐标会在模型导出后按门口位置校准
    people: [
      { npcId: 'canal', sprite: 'npc_l2_canal', at: [-19.0, 10.2], size: 3.05, name: '王师傅' },
      { npcId: 'farmer', sprite: 'npc_l2_farmer', at: [19.0, 10.2], size: 3.05, name: '田婶' },
      { npcId: 'wellman', sprite: 'npc_l2_wellman', at: [-19.0, -10.0], size: 3.05, name: '老郭' },
      { npcId: 'dough', sprite: 'npc_l2_dough', at: [19.0, -10.0], size: 3.05, name: '面塑婆婆' },
      { npcId: 'sunflower', sprite: 'npc_l2_sunflower', at: [21.0, -21.5], size: 3.05, name: '葵花种植户' },
    ],
    huzi: { sprite: 'crew_stand', at: [4.2, -27.5], size: 3.1, name: '虎子' },
    animals: [
      { sprite: 'sheep', at: [-28, -17], size: 2.4 },
      { sprite: 'goat', at: [-30, -19], size: 2.25 },
    ],
    camera: { radius: 126, phi: 0.72, theta: 0.0, target: [0, 1, 0] },
    gate: { at: [0, -29], label: '回取证现场' },
    sky: '/art/scene/sky_saline.png',
    fog: 0xdcdcc4,
    fogNear: 125,
    fogFar: 340,
    light: {
      sun: 0xfff4dc, sunIntensity: 2.8, dir: [-80, 100, 60],
      ambient: 0xc2d2dc, hemiIntensity: 1.05, fill: 0x8fb6d0,
    },
  },
};

const COMMON_PEOPLE = {
  3: [
    { npcId: 'chief', name: '龙支书', sprite: 'npc_l3_chief', at: [-19, 7.6] },
    { npcId: 'elder', name: '韦阿公', sprite: 'npc_l3_elder', at: [21.5, 7.4] },
    { npcId: 'goatherd', name: '阿岩', sprite: 'npc_l3_goatherd', at: [-15.5, -11.8] },
  ],
  4: [
    { npcId: 'agri', name: '周技术员', sprite: 'npc_l4_agri', at: [-19, 10.2] },
    { npcId: 'cadre', name: '李主任', sprite: 'npc_l4_cadre', at: [19, 10.2] },
    { npcId: 'fisher', name: '何伯', sprite: 'npc_l4_fisher', at: [19, -10] },
  ],
  5: [
    { npcId: 'gate', name: '老陈', sprite: 'npc_l5_gate', at: [-19, 10.2] },
    { npcId: 'villager', name: '王婶', sprite: 'npc_l5_villager', at: [19, 10.2] },
    { npcId: 'fishfarmer', name: '老孙', sprite: 'npc_l5_fishfarmer', at: [-19, -10] },
  ],
  6: [
    { npcId: 'aqua', name: '老林', sprite: 'npc_l6_aqua', at: [-19, 10.2] },
    { npcId: 'env', name: '小吴', sprite: 'npc_l6_env', at: [19, 10.2] },
    { npcId: 'agri', name: '老黄', sprite: 'npc_l6_agri', at: [-19, -10] },
  ],
};

const REGIONAL = {
  3: {
    title: '喀斯特村寨', subtitle: '石峰、梯田与寨老的火塘 · 到村口返回坡面取证现场',
    sky: '/art/scene/sky_karst.png', fog: 0xcbd5c3, fogNear: 115, fogFar: 320,
    light: { sun: 0xfff1d2, sunIntensity: 2.5, dir: [-65, 95, 55], ambient: 0xb9d2d8, hemiIntensity: 1.0, fill: 0x8fb6d0 },
  },
  4: {
    title: '湘江边的村子', subtitle: '稻田、河渠与渡口 · 到村口返回取证现场',
    sky: '/art/scene/sky_river.png', fog: 0xd6ded2, fogNear: 110, fogFar: 310,
    light: { sun: 0xfff3da, sunIntensity: 2.5, dir: [-70, 100, 55], ambient: 0xbcd2df, hemiIntensity: 1.05, fill: 0x8fb6d0 },
  },
  5: {
    title: '巢湖渔村', subtitle: '湖湾、码头与养殖网箱 · 到村口返回取证现场',
    sky: '/art/scene/sky_lake.png', fog: 0xd4dedb, fogNear: 115, fogFar: 320,
    light: { sun: 0xfff2d8, sunIntensity: 2.4, dir: [-70, 95, 60], ambient: 0xbdd3df, hemiIntensity: 1.05, fill: 0x8fb6d0 },
  },
  6: {
    title: '北部湾滨海村', subtitle: '潮汐沟、红树林与养殖筏 · 到村口返回河口现场',
    sky: '/art/scene/sky_sea.png', fog: 0xd6e0d8, fogNear: 115, fogFar: 325,
    light: { sun: 0xfff0d0, sunIntensity: 2.6, dir: [-70, 95, 55], ambient: 0xb9d4df, hemiIntensity: 1.05, fill: 0x8fb6d0 },
  },
};

for (const id of [3, 4, 5, 6]) {
  const base = REGIONAL[id];
  const h = id === 3
    ? (x, y) => -x * 0.018 - y * 0.012 + 0.30 * Math.sin(x * 0.09) * Math.cos(y * 0.07)
    : id === 4
      ? (x, y) => 0.12 * Math.sin(x * 0.08) * Math.cos(y * 0.06) + 0.05 * Math.sin((x + y) * 0.15)
      : id === 5
        ? (x, y) => 0.10 * Math.sin(x * 0.09) * Math.cos(y * 0.08) + 0.04 * Math.cos((x - y) * 0.16)
        : (x, y) => 0.13 * Math.sin(x * 0.07) * Math.cos(y * 0.09) + 0.05 * Math.sin((x - y) * 0.14);
  VILLAGES[id] = {
    id: `village${id}`,
    ...base,
    model: `/models/village${id}.glb`,
    height: h,
    people: COMMON_PEOPLE[id],
    huzi: { sprite: 'crew_stand', at: [4.8, -28.6], size: 3.1, name: '虎子' },
    animals: id === 3
      ? [{ sprite: 'goat', at: [-28, -19], size: 2.35 }]
      : id === 4 || id === 5
        ? [{ sprite: 'sheep', at: [-28, -19], size: 2.3 }]
        : [],
    camera: { radius: 126, phi: 0.72, theta: 0, target: [0, 1, 0] },
    gate: { at: [0, -29], label: '回取证现场' },
  };
}

export function createVillageLevel(base, cfg) {
  const at = (x, y, lift = 0) => [x, y, cfg.height(x, y) + lift];
  return {
    ...base,
    key: cfg.id,
    model: cfg.model,
    sky: cfg.sky,
    fog: cfg.fog,
    fogNear: cfg.fogNear,
    fogFar: cfg.fogFar,
    camera: cfg.camera,
    light: cfg.light,
    props: [
      ...(cfg.animals || []).map((a) => ({ ...a, at: at(a.at[0], a.at[1]) })),
      ...(cfg.modelProps || []).map((p) => ({
        ...p,
        at: at(p.at[0], p.at[1], 0.05),
      })),
    ],
    npc: { ...cfg.huzi, at: at(cfg.huzi.at[0], cfg.huzi.at[1]) },
    villagersVillageOnly: false,
    villagers: cfg.people.map((p) => ({ ...p, at: at(p.at[0], p.at[1]) })),
    hotspots: [],
  };
}
