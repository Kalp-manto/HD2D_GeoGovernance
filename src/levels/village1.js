/** 村庄场景与 NPC 落位（第一关）。
 *
 *  地形高度函数必须与 tools/blender/build_village.py 中的 h(x, y) 完全一致。
 *  坐标沿用 Blender 平面坐标：x 东西、y 南北，运行时由 b2t 转成 three.js 坐标。
 */
export const VILLAGE_MODEL = '/models/village1.glb';

export function villageH(x, y) {
  return 0.22 * Math.sin(x * 0.11) * Math.cos(y * 0.09)
    + 0.12 * Math.sin((x + y) * 0.17);
}

const at = (x, y, lift = 0) => [x, y, villageH(x, y) + lift];

/** 五名村民 + 虎子 + 村口引路牌；朝向由像素图本身保持正面/侧面。 */
export const VILLAGE_PEOPLE = [
  { npcId: 'elder', sprite: 'npc_l1_elder', at: at(-19.0, 7.6), size: 3.15, name: '老村长' },
  { npcId: 'noodle', sprite: 'npc_l1_noodle', at: at(21.5, 7.4), size: 3.05, name: '面食手艺人' },
  { npcId: 'herder', sprite: 'npc_l1_herder', at: at(-15.5, -11.8), size: 3.05, name: '老马' },
  { npcId: 'worker', sprite: 'npc_l1_worker', at: at(13.2, -11.7), size: 3.05, name: '老周' },
  { npcId: 'station', sprite: 'npc_l1_station', at: at(31.8, 22.5), size: 3.05, name: '陈工' },
];

export const VILLAGE_HUZI = {
  sprite: 'crew_stand', at: at(4.8, -28.6), size: 3.1, name: '虎子',
};

/** 村口木牌上的可点击提示（复用 marker，不额外做 DOM 定位）。 */
export const VILLAGE_HOTSPOTS = [
  {
    id: 'village-gate', name: '村口', tag: '村口', at: at(0, -29, 3.2),
    label: '回取证现场',
  },
];

export const VILLAGE_CAMERA = {
  radius: 124, phi: 0.72, theta: 0.0, target: [0, 1, 0],
};

/** 村庄里的羊/骆驼等装饰动物，避免堵在道路中央。 */
export const VILLAGE_ANIMALS = [
  { sprite: 'sheep', at: at(-28, -19), size: 2.5, sway: 0.015 },
  { sprite: 'sheep', at: at(-25.5, -21.5), size: 2.3, sway: 0.012 },
  { sprite: 'goat', at: at(-30.5, -22), size: 2.35, sway: 0.018 },
];

export function createVillageLevel(base) {
  return {
    ...base,
    key: 'village1',
    model: VILLAGE_MODEL,
    sky: '/art/scene/sky_desert.png',
    fog: 0xd8c39a,
    fogNear: 120,
    fogFar: 330,
    camera: VILLAGE_CAMERA,
    light: {
      sun: 0xfff0cf,
      sunIntensity: 2.7,
      dir: [-70, 95, 55],
      ambient: 0xbdd3e0,
      hemiIntensity: 0.9,
      fill: 0x8fb6d0,
    },
    props: [...VILLAGE_ANIMALS],
    npc: VILLAGE_HUZI,
    villagersVillageOnly: false,
    villagers: VILLAGE_PEOPLE,
    hotspots: [],
  };
}
