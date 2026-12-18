import { fieldwork } from '../game/ops.js';
import { causeStage, planStage, aftermathStage, finalGrade, clamp } from '../game/branchStages.js';
import { studyStage } from '../game/caseStudy.js';

const smoothstep = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const segDist = (x, y, x0, y0, x1, y1) => {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - (x0 + dx * t), y - (y0 + dy * t));
};
const terrainH = (x, y) => {
  let base = -4.4 + smoothstep(4, 26, y) * 7.6;
  base += 2.6 * Math.exp(-(((x - 62) / 36) ** 2 + ((y - 32) / 22) ** 2));
  base += 0.4 * Math.sin(x * 0.055) * Math.cos(y * 0.06) * smoothstep(0, 12, y);
  const rd = segDist(x, y, -58, 70, -58, 0);
  if (rd < 10) base = Math.min(base, -3.4 + smoothstep(4, 10, rd) * 3.6);
  return base;
};
const at = (x, y, lift = 0) => [x, y, terrainH(x, y) + lift];

const KEYS = [
  { key: 'land', name: '陆源营养盐（河口 / 排口 / 化肥）' },
  { key: 'aqua', name: '养殖负荷（投饵 / 密度 / 尾水）' },
  { key: 'hydro', name: '海况与水文（分层 / 风场 / 水温）' },
  { key: 'bloom', name: '藻类响应（藻密度 / 赤潮面积）' },
];

const SIDES = {
  natural: ['hydro'],
  human: ['land', 'aqua'],
  name: { natural: '海况与水文', human: '陆上与养殖' },
};

/* ------------------------------------------------------------ 赤潮应急研习现场 */
const CASE_SCENE = {
  model: '/models/teach6.glb',
  sky: '/art/scene/sky_sea.png',
  skyTint: 0xdfeef4,
  fog: 0xcfdfe4,
  fogNear: 70,
  fogFar: 240,
  camera: { radius: 100, phi: 0.52, theta: 0.10, target: [8, -4, 0] },
  tiltShift: 0.55,
  light: {
    sun: 0xfff6e0, sunIntensity: 3.2, dir: [-70, 95, 55],
    ambient: 0xc2dae6, hemiIntensity: 1.35, fill: 0x9fc6da,
  },
  npc: {
    sprite: 'crew_stand', at: at(24, 14), size: 3.0, name: '驻地调查员·虎子',
    lines: ['海上起火，能像湖里那样慢慢调吗嘎嗷？', '你猜，为什么不用杀藻剂嘎嗷？'],
  },
  props: [
    { sprite: 'reed', at: [-64, 14, -0.2], size: 2.6, sway: 0.04, shadow: false },
    { sprite: 'reed', at: [-60, 20, -0.2], size: 2.4, sway: 0.04, shadow: false },
    { sprite: 'raft', at: [-30, -20, -0.3], size: 4.0, shadow: false },
    { sprite: 'boat', at: [30, -26, -0.3], size: 3.2, shadow: false },
    { sprite: 'red_tide', at: [-24, -24, -0.28], size: 5.0, shadow: false },
    { sprite: 'red_tide', at: [-6, -28, -0.28], size: 4.4, shadow: false },
    { sprite: 'bird', at: [26, 10, 8], size: 1.6, anchor: 'center', shadow: false },
  ],
};

const CASE_STEPS = [
  {
    id: 'buoy', name: '浮标 · 先看见它', tag: '预警',
    lesson: '赤潮靠连续监测发现，不是等鱼死了才知道',
    at: [0, -16, 0.8], focus: [6, -12, 0.3], focusRadius: 34,
    lines: [
      '这只浮标每半小时报一次水温、盐度和藻密度嘎嗷。',
      '这回藻密度三天翻了一倍多，偏南风又把它们往湾里赶嘎嗷。',
      '先看见，才谈得上灭火；等鱼浮上来，已经晚了嘎嗷。',
      '你看，预警靠的是一串数据，不是一次采样嘎嗷。',
    ],
  },
  {
    id: 'spray', name: '喷洒船 · 让藻沉下去', tag: '应急处置',
    lesson: '改性黏土靠电荷相吸，把藻活着带下海底',
    at: [-18, -8, 1.2], focus: [-18, -9, 1.0], focusRadius: 34,
    lines: [
      '船上喷的是改性黏土，不是杀藻剂嘎嗷。',
      '黏土颗粒改过表面电荷，和藻细胞正负相吸，抱成团沉到海底嘎嗷。',
      '藻还活着，被底栖生物慢慢吃掉，不会把藻毒素炸进水里嘎嗷。',
      '这一招只适合应急，海面上的藻还会再来，所以还得控源嘎嗷。',
    ],
  },
  {
    id: 'raft', name: '养殖筏 · 先保住一季', tag: '养殖调整',
    lesson: '赤潮来时先停饵、转移，长期还得降密度',
    at: [16, -18, 0.2], focus: [16, -18, -0.8], focusRadius: 34,
    lines: [
      '赤潮一到，筏架最怕两件事：缺氧和藻堵鳃嘎嗷。',
      '先停饵，把网箱往清水区挪，能救一批是一批嘎嗷。',
      '可养殖本身也往海里投饵，密度不降，下一次还会来嘎嗷。',
      '所以短期是躲，长期是改：控密度、换饲料、轮养嘎嗷。',
    ],
  },
  {
    id: 'intake', name: '取水口 · 最后一道闸', tag: '取水安全',
    lesson: '开放海域围不住，只能应急加控源',
    at: [18, 12, 3.4], focus: [18, 10, 2.4], focusRadius: 36,
    lines: [
      '取水口一堵，养殖的进水、电厂的冷却水都得停嘎嗷。',
      '应急时先关停、切备用水源，再等海况转好嘎嗷。',
      '海是开放水体，围不住也清不完，只能应急加控源嘎嗷。',
      '记住：海上治标，陆上治本，两头都得有人管嘎嗷。',
    ],
  },
];

/* ------------------------------------------------------------ 海湾调查点位 */
const POINTS = [
  {
    id: 'estuary', name: '河口断面', tag: '河口', at: [-58, 10, -0.4], focus: [-58, 10, -1.6],
    desc: '河水在这里入海，口门外有一道明显的浑水舌，漂着泡沫和草屑。',
    sub: '大河把流域里的氮磷一路送进海湾。',
    yields: {
      sample: {
        key: 'land', label: '河口总氮与总磷', value: 1.9, unit: 'mg/L 总氮', tier: 'best',
        text: '河口采样：总氮 1.9 mg/L、总磷 0.12 mg/L，均超海水水质标准数倍。',
        why: '河口是陆源入海的总闸门，这里超标就说明上游在送货。',
      },
      instrument: {
        key: 'hydro', label: '入海径流量', value: 42, unit: 'm³/s', tier: 'ok',
        text: '测流：当前径流量 42 m³/s，汛期可达 180 m³/s。',
        why: '径流越大，带进海的营养盐越多。',
      },
      interview: {
        key: 'land', label: '流域施肥强度', value: 24, unit: 'kg/亩·年', tier: 'ok',
        text: '农业站：流域亩均施复合肥 24 kg，雨季前集中追肥。',
        why: '施肥与雨季同步，污染物容易被一场雨送进海。',
      },
    },
  },
  {
    id: 'raft', name: '养殖筏区', tag: '养殖', at: [-6, -18, -0.4], focus: [-6, -18, -1.4],
    desc: '成排的筏架铺在海面上，饲料桶堆在浮台上，水色比外侧更浑。',
    sub: '投下去的饵，鱼吃不完的那部分去了哪里？',
    yields: {
      interview: {
        key: 'aqua', label: '投饵量与养殖面积', value: 1.4, unit: '万吨/年', tier: 'best',
        text: '养殖协会：湾内养殖 3.2 万亩，年投饵 1.4 万吨，尾水基本直排。',
        why: '投饵量就是一笔明面上的营养盐输入。',
      },
      sample: {
        key: 'aqua', label: '筏区氨氮', value: 0.9, unit: 'mg/L 氨氮', tier: 'ok',
        text: '筏区水样：氨氮 0.9 mg/L，是外侧对照区的三倍。',
        why: '氨氮高，说明残饵和排泄物就在附近分解。',
      },
      quadrat: {
        key: null, label: '筏架间距', value: null, unit: '', tier: 'bad',
        text: '拿样方框去量筏架，量到的是竹竿间距，不是水质指标。',
        why: '养殖负荷要问投饵和密度，不是数竹竿。',
      },
    },
  },
  {
    id: 'bloom', name: '赤潮带', tag: '赤潮', at: [-24, -12, -0.4], focus: [-24, -12, -1.4],
    desc: '一大片海水泛着暗红褐色，像漂着一层锈，风一吹就聚成条带。',
    sub: '颜色不是重点，藻种和密度才是。',
    yields: {
      remote: {
        key: 'bloom', label: '赤潮覆盖面积', value: 26, unit: 'km²', tier: 'best',
        text: '无人机与卫星影像：赤潮带面积约 26 km²，沿湾口向西南延伸。',
        why: '面积和走向能说明藻团被风浪推到了哪里。',
      },
      sample: {
        key: 'bloom', label: '藻密度与优势种', value: 8.0, unit: '×10³ 个/L', tier: 'ok',
        text: '显微计数：藻密度 8.0×10³ 个/L，优势种为夜光藻（其赤潮基准约 0.3–1.0×10⁴ 个/L）。',
        why: '不同藻种毒性不同，处置方式也不一样。',
      },
      instrument: {
        key: 'bloom', label: '溶解氧', value: 2.1, unit: 'mg/L', tier: 'ok',
        text: '多参数仪：表层溶解氧 2.1 mg/L，低于养殖安全线。',
        why: '藻夜间的呼吸作用会把溶解氧压下去，养殖最先缺氧。',
      },
    },
  },
  {
    id: 'buoy', name: '监测浮标', tag: '浮标', at: [12, -14, -0.4], focus: [12, -14, -1.2],
    desc: '黄色浮标随着涌浪起伏，顶上立着太阳能板和通信天线。',
    sub: '它记录的是海况，不是某一次采样。',
    yields: {
      instrument: {
        key: 'hydro', label: '表底温差与盐度差', value: 3.8, unit: '℃ 表底温差', tier: 'best',
        text: '连续观测：表层比底层高 3.8℃，盐度差 1.6，水体明显分层。',
        why: '分层让上下不混合，藻类集中在上层晒太阳。',
      },
      remote: {
        key: 'hydro', label: '风场过程', value: 4, unit: '天 偏南风', tier: 'ok',
        text: '风场资料：连续 4 天偏南风，风速 4–6 m/s，正好把藻往湾里推。',
        why: '风向决定藻团往哪聚，应急处置要抢在聚集前。',
      },
      sample: {
        key: 'bloom', label: '表层藻密度', value: 4.1, unit: '×10³ 个/L', tier: 'ok',
        text: '浮标自带采样：表层藻密度 4.1×10³ 个/L，比三天前翻了一倍多。',
        why: '连续数据才能看出"在变坏"，单次数据看不出来。',
      },
    },
  },
  {
    id: 'outfall', name: '沿岸排口', tag: '排口', at: [-34, 18, 1.2], focus: [-34, 16, -0.4],
    desc: '一根混凝土管从岸堤伸进海里，管口附近水面有油膜和泡沫。',
    sub: '沿海城镇的污水，也是一条稳定的输入。',
    yields: {
      sample: {
        key: 'land', label: '排口 COD 与氨氮', value: 46, unit: 'mg/L COD', tier: 'best',
        text: '排口采样：COD 46 mg/L、氨氮 5.2 mg/L，超过排放标准。',
        why: '排口浓度是陆源最直接的证据。',
      },
      interview: {
        key: 'land', label: '污水处理率', value: 62, unit: '%', tier: 'ok',
        text: '镇里：生活污水处理率 62%，雨季部分合流污水溢流。',
        why: '处理率不到七成，剩下的都进了海。',
      },
    },
  },
  {
    id: 'intake', name: '取水口', tag: '取水口', at: [52, 18, 3.4], focus: [52, 16, 1.4],
    desc: '取水泵站贴着岬角，进水格栅上挂着褐色的藻絮，值班室门口贴着限水通知。',
    sub: '赤潮不只影响鱼，还会堵住取水管。',
    yields: {
      instrument: {
        key: 'bloom', label: '取水口藻密度', value: 5.2, unit: '×10³ 个/L', tier: 'best',
        text: '在线监测：取水口藻密度 5.2×10³ 个/L，格栅压差持续升高（藻团与黏液附着）。',
        why: '藻密度到了这个量级，取水口就必须准备关停。',
      },
      interview: {
        key: 'aqua', label: '养殖与供水受影响', value: 2, unit: '次/年', tier: 'ok',
        text: '泵站：去年因赤潮关停 2 次，养殖户提前收网，损失不小。',
        why: '赤潮的经济损失，最后落在养殖和供水上。',
      },
    },
  },
  {
    id: 'control', name: '对照海域', tag: '对照', at: [-74, -24, -0.4], focus: [-74, -24, -1.4],
    desc: '湾外开阔海域，水色发蓝，能见度明显好于湾内。',
    sub: '没有对照，就说不上"异常"。',
    yields: {
      sample: {
        key: 'land', label: '对照区总磷', value: 0.025, unit: 'mg/L 总磷', tier: 'best',
        text: '对照区：总磷 0.025 mg/L、总氮 0.3 mg/L，属正常海水背景值。',
        why: '背景值干净，湾内的超标就不是"天然如此"。',
      },
      quadrat: {
        key: 'bloom', label: '浮游动物', value: 18, unit: '种', tier: 'ok',
        text: '拖网：浮游动物 18 种，桡足类占多数，群落结构正常。',
        why: '对照区生物正常，反衬湾内生态已被扰动。',
      },
      remote: {
        key: 'hydro', label: '水色与透明度', value: 4.2, unit: 'm 透明度', tier: 'ok',
        text: '影像与实测：透明度 4.2 m，无明显水色异常。',
        why: '对照区水清，说明湾内变色不是季节性的自然现象。',
      },
    },
  },
];

const CAUSES = [
  {
    id: 'A', name: '陆源 + 养殖 + 海况叠加',
    brief: '河口和排口在送肥，养殖投饵再加一笔；高温、分层、偏南风把藻团留在湾里。',
    open: '控源、养殖调整、应急处置要一起排',
    need: (a) => {
      const miss = [];
      if (a.natural < 1) miss.push('海况证据（分层、风场）');
      if (!a.humHits.has('land')) miss.push('陆源证据（河口、排口）');
      if (!a.humHits.has('aqua')) miss.push('养殖证据（投饵量、筏区氨氮）');
      return miss;
    },
  },
  {
    id: 'B', name: '陆源为主，控源就能压住',
    brief: '认为只要把河口和排口管住，湾里的赤潮自然会退。',
    open: '只控陆源，养殖投饵仍在，赤潮还会回来',
    need: (a) => {
      const miss = [];
      if (!a.humHits.has('land')) miss.push('陆源证据（河口、排口）');
      if (a.humHits.has('aqua')) miss.push('已经测到投饵负荷，与"养殖无关"对不上');
      return miss;
    },
  },
  {
    id: 'C', name: '养殖为主，少投饵就行',
    brief: '认为湾里的赤潮都是养殖投饵养出来的，跟陆源没关系。',
    open: '只压养殖，陆源照旧，下一次还会暴发',
    need: (a) => {
      const miss = [];
      if (!a.humHits.has('aqua')) miss.push('养殖证据（投饵量、筏区氨氮）');
      if (a.humHits.has('land')) miss.push('已经测到河口与排口负荷，与"陆源无关"对不上');
      return miss;
    },
  },
];

const ROUTES = [
  {
    id: 'I', name: '陆源控源 + 河口湿地', cost: 75, speed: '2–3 年',
    body: '污水厂提标、合流溢流改造，流域减肥减药，河口恢复湿地缓冲。',
    side: '见效慢；不摸清河口负荷，工程规模容易定小。',
    variant: 'B',
  },
  {
    id: 'II', name: '养殖调整（控密 / 改饵 / 轮养）', cost: 40, speed: '2 年',
    body: '削减养殖密度，改用低磷饲料，错开赤潮高发季投苗，尾水集中处理。',
    side: '不测投饵量就定不准削减比例；养殖户短期收入会降。',
    variant: 'C',
  },
  {
    id: 'III', name: '应急处置（改性黏土 + 打捞）', cost: 30, speed: '立即',
    body: '在赤潮带喷洒改性黏土让藻沉降，组织打捞，取水口随时准备关停。',
    side: '只治标；物资储备不足或手段选错，会白忙一场。',
    variant: 'C',
  },
  {
    id: 'IV', name: '维持现状（不投入）', cost: 0, speed: '—',
    body: '调查时段用尽，暂不实施工程。',
    side: '赤潮连片，养殖和取水口先停摆。',
    variant: 'D',
  },
];

const has = (state, key) => (state.ledger?.records || []).some((r) => r.key === key && r.tier !== 'bad');

function resolve(state) {
  const cause = state.cause || { id: 'A', grounded: false };
  const route = state.route || { id: 'IV', cost: 0, variant: 'D' };
  const quota = state.quota ?? 0;
  const choice = state.choice ?? 'clay';
  const events = [];
  const base = {
    I: { eco: 74, econ: 52, live: 72, risk: 72 },
    II: { eco: 66, econ: 66, live: 64, risk: 58 },
    III: { eco: 56, econ: 66, live: 62, risk: 46 },
    IV: { eco: 20, econ: 78, live: 34, risk: 18 },
  }[route.id] || { eco: 40, econ: 60, live: 50, risk: 40 };
  let variant = route.variant || 'B';
  const b = { ...base };

  if (!cause.grounded) {
    events.push({ y: 2, kind: 'warn', title: '第 2 年 · 措施与成因错配', text: '结论缺支撑，钱花在了不痛的地方，赤潮照样来。' });
    b.risk -= 12;
  }
  if (cause.id === 'B') {
    events.push({ y: 2, kind: 'bad', title: '第 2 年 · 湾里又红了', text: '陆源压下去一截，可养殖投饵照旧，赤潮在高温期重新暴发。' });
    b.eco -= 9;
  }
  if (cause.id === 'C') {
    events.push({ y: 3, kind: 'bad', title: '第 3 年 · 河口又把肥送来', text: '养殖密度降了，河口总氮却还在 1.8 mg/L，一场大雨后赤潮再起。' });
    b.eco -= 9;
  }

  if (route.id === 'I' && !has(state, 'land')) {
    events.push({ y: 2, kind: 'bad', title: '第 2 年 · 湿地没拦住', text: '没测河口负荷，湿地面积按低值设计，汛期污水直接漫过去。' });
    variant = 'D';
  }
  if (route.id === 'II' && !has(state, 'aqua')) {
    events.push({ y: 2, kind: 'bad', title: '第 2 年 · 削减比例定错了', text: '没测投饵量，只象征性减了两成，筏区氨氮几乎没降。' });
    variant = 'D';
  }
  if (route.id === 'III') {
    if (!has(state, 'bloom')) {
      events.push({ y: 1, kind: 'bad', title: '第 1 年 · 黏土撒错了地方', text: '没测藻密度和赤潮走向，黏土撒在边缘，主藻带没沉下去。' });
      variant = 'D';
    }
    if (choice === 'algaecide') {
      events.push({ y: 1, kind: 'bad', title: '第 1 年 · 藻死了，毒素留下了', text: '杀藻剂把藻细胞打破，藻毒素释放到水里，养殖鱼贝成片死亡。' });
      variant = 'D';
    }
    if (choice === 'harvest') {
      events.push({ y: 2, kind: 'bad', title: '第 2 年 · 捞不过它长', text: '只靠打捞，藻的繁殖速度比船快，赤潮面积反而扩大。' });
      variant = 'D';
    }
    if (quota < 40) {
      events.push({ y: 1, kind: 'bad', title: '第 1 年 · 物资不够用', text: `黏土储备只覆盖 ${quota}% 的海域，喷到一半就断了货。` });
      variant = 'D';
    }
    if (choice === 'clay' && quota >= 70) {
      events.push({ y: 1, kind: 'good', title: '第 1 年 · 藻沉下去了', text: '改性黏土覆盖主要藻带，三天后水色转淡，取水口保住。' });
      b.live += 5;
    }
    events.push({ y: 2, kind: 'warn', title: '第 2 年 · 赤潮还会来', text: '应急只压住这一季，陆源和养殖的负荷还在，明年高温期仍有风险。' });
  }
  if (route.id === 'I' || route.id === 'II') {
    events.push({ y: 1, kind: 'warn', title: '第 1 年 · 赤潮先到一步', text: '控源工程还没见效，当年夏天赤潮照来，只能临时关停取水口。' });
  }
  if (route.id === 'IV') {
    events.push({ y: 1, kind: 'bad', title: '第 1 年 · 没有工程进场', text: '调查时段用尽。赤潮连片，养殖提前收网，取水口停摆两周。' });
  }

  events.push({ y: 2, kind: 'warn', title: '第 2 年 · 台风过境', text: '台风带来强降雨，河口一次冲出大量氮磷，湾内营养盐骤升。' });
  events.push({ y: 3, kind: 'warn', title: '第 3 年 · 连续高温少风', text: '海面连续一周无风、表层水温 29℃，分层更稳，赤潮风险再次抬头。' });

  const axes = [
    { key: 'eco', name: '生态效益', value: clamp(b.eco + (variant === 'D' ? -14 : 6)) },
    { key: 'econ', name: '经济可行', value: clamp(b.econ - (quota >= 70 ? 6 : 0)) },
    { key: 'live', name: '民生收益', value: clamp(b.live) },
    { key: 'risk', name: '风险韧性', value: clamp(b.risk + (variant === 'D' ? -16 : 4)) },
  ];
  return { variant, events: events.sort((x, y) => x.y - y.y), axes, cost: route.cost };
}

const stages = [
  studyStage({
    brief: '先不急着采样。跟虎子去应急演练区，看看海上"灭火"是怎么做的。',
    title: '研习 · 赤潮怎么应急',
    caseName: '近海 · 赤潮应急演练区',
    intro: '演练区把一次赤潮处置拆成了四个环节。点场景里的标记，走近了看。',
    nextLabel: '回队，去海湾',
    scene: CASE_SCENE,
    steps: CASE_STEPS,
  }),
  {
    key: 'fieldwork',
    name: '作业取证',
    brief: '本次只有 6 个作业时段。海湾面积大、来源散，先想清楚要证明哪一头。',
    mount(ctx) {
      return fieldwork(ctx, {
        title: '海湾调查作业台',
        intro: '队里只批到六个作业时段。海面开阔，一处超标说明不了全局——河口、筏区、对照区，先定查哪一处。',
        points: POINTS,
        keys: KEYS,
        slots: 6,
        minOps: 4,
        hypotheses: [
          { id: 'land', label: '我怀疑：陆源营养盐为主' },
          { id: 'aqua', label: '我怀疑：养殖投饵为主' },
          { id: 'mix', label: '我怀疑：陆源 + 养殖 + 海况' },
          { id: 'unknown', label: '还不确定，先采数据' },
        ],
        say: '海面一变红，先别急着下药——得先弄清肥是从河口来，还是从筏架来。',
      });
    },
  },
  causeStage({
    brief: '陆源、养殖、海况，三股力叠在一起才成灾。只认一头，另一头会在下一个高温季把赤潮带回来。',
    sides: SIDES,
    causes: CAUSES,
    say: '河口在送货，筏架也在投饵，你说这锅该谁背嘎嗷？',
  }),
  planStage({
    brief: '控源是治本，养殖调整是减负，应急处置是止血。海上围不住，只能三手一起上。',
    routes: ROUTES,
    quota: {
      label: '应急物资储备覆盖率', min: 0, max: 100, unit: '%', default: 0, target: 70,
      sliderLabel: '改性黏土等应急物资的储备覆盖率（低于 40% 会断供）',
      danger: (v) => v < 40,
    },
    choice: {
      label: '应急处置用什么手段',
      default: 'clay',
      options: [
        { id: 'clay', name: '改性黏土沉降', desc: '让藻活着沉下去，不释放藻毒素，用量可控。' },
        { id: 'algaecide', name: '喷洒杀藻剂', desc: '见效快，但藻细胞破裂会把藻毒素释放到水里。' },
        { id: 'harvest', name: '只组织打捞', desc: '不引入药剂，但追不上藻的繁殖速度。' },
      ],
    },
    coupling(r, state) {
      const tips = [];
      if (r.id === 'I' && !has(state, 'land')) tips.push({ kind: 'bad', text: '没测河口氮磷，控源工程规模会定小。' });
      if (r.id === 'II' && !has(state, 'aqua')) tips.push({ kind: 'bad', text: '没测投饵量，养殖削减比例定不准。' });
      if (r.id === 'III') {
        if (!has(state, 'bloom')) tips.push({ kind: 'bad', text: '没测藻密度和赤潮走向，黏土会撒错地方。' });
        if ((state.quota ?? 0) < 40) tips.push({ kind: 'bad', text: `物资储备只有 ${state.quota ?? 0}%，喷到一半会断供。` });
        if (state.choice === 'algaecide') tips.push({ kind: 'bad', text: '杀藻剂会让藻细胞破裂，把藻毒素释放进海水。' });
        if (state.choice === 'harvest') tips.push({ kind: 'bad', text: '只打捞追不上藻的繁殖速度，主藻带压不下去。' });
      }
      if (r.id === 'IV') tips.push({ kind: 'bad', text: '不投入，赤潮连片，养殖和取水口先停摆。' });
      return tips;
    },
    say: '海上只能止血，陆上才治本；顺序错了，第二年还得再来一次。',
  }),
  aftermathStage({
    title: '三年回响',
    sceneTitle: '三年后的海湾',
    variantName: { B: '控源见效', C: '养殖调整', D: '赤潮失控' },
    resolve,
    sceneText: (v) => (v === 'B'
      ? '河口湿地和提标厂运转起来，湾内总氮降了一半，赤潮面积缩到零星几片。'
      : v === 'C' ? '筏架间距拉开，饲料换了配方，湾里的水色比过去稳定，监测站常驻。'
        : '赤潮连片压到岸边，养殖提前收网，取水口贴着关停通知。'),
    say: (out) => (out.variant === 'D' ? '海又红了。回看是陆源、养殖还是应急这一手没接上。' : '这次压住了，可高温年和台风季还会来。'),
  }),
];

export default {
  id: 6,
  key: 'sea',
  title: '海的脸色',
  region: '北部湾 · 半封闭养殖海湾',
  problem: '赤潮（近海富营养化）',
  thumb: '/art/scene/thumb_sea.png',
  brief: '先在应急演练区学会"让藻沉下去"，再去养殖海湾查清：这片红，到底是河口送来的，还是筏架养出来的。',

  slots: 6,
  fieldwork: { points: POINTS, keys: KEYS },

  scene: {
    model: '/models/level6.glb',
    sky: '/art/scene/sky_sea.png',
    skyTint: 0xdfeef4,
    fog: 0xd2e0e2,
    fogNear: 110,
    fogFar: 380,
    camera: { radius: 140, phi: 0.52, theta: 0.05, target: [10, -2, 8] },
    tiltShift: 0.58,
    light: {
      sun: 0xfff6e0, sunIntensity: 3.2, dir: [-70, 95, 55],
      ambient: 0xc2dae6, hemiIntensity: 1.35, fill: 0x9fc6da,
    },
    npc: {
      sprite: 'crew_stand', at: at(38, 28), size: 3.0, name: '驻地调查员·虎子',
      lines: ['海一变红，是不是就该赶紧撒药嘎嗷？', '你说，这片红是河口送来的，还是筏架养出来的嘎嗷？', '风一停、水一层，藻就赖着不走了，你信不信嘎嗷？'],
    },
    villagersVillageOnly: true,
    villagers: [
      { npcId: 'aqua', sprite: 'npc_l6_aqua', at: at(42, 30), size: 3.0 },
      { npcId: 'env', sprite: 'npc_l6_env', at: at(-30, 24), size: 3.0 },
      { npcId: 'agri', sprite: 'npc_l6_agri', at: at(-42, 32), size: 3.0 },
    ],
    props: [
      ...[[48, 36, 5.45], [60, 40, 5.71], [68, 30, 5.95]].map(([x, y, z], i) => ({
        model: '/models/kit/house_coast.glb', fallbackSprite: 'house',
        at: [x, y, z], scale: 0.84, replacePrefixes: [`h6_${i}`, `h6r_${i}`],
      })),
      { model: '/models/kit/tree_poplar.glb', fallbackSprite: 'poplar', at: at(34, 20), scale: 1.0 },
      { model: '/models/kit/tree_banyan.glb', fallbackSprite: 'poplar', at: at(78, 34), scale: 0.95 },
      { model: '/models/kit/house_coast.glb', fallbackSprite: 'house', at: at(30, 30), scale: 0.72 },
      { sprite: 'weather_tower', at: at(64, 26), size: 3.4 },
      { sprite: 'reed', at: [-64, 16, -0.2], size: 2.6, sway: 0.04, shadow: false },
      { sprite: 'reed', at: [-60, 22, -0.2], size: 2.4, sway: 0.04, shadow: false },
      { sprite: 'raft', at: [-16, -16, -0.32], size: 3.8, shadow: false },
      { sprite: 'raft', at: [-2, -24, -0.32], size: 3.6, shadow: false },
      { sprite: 'raft', at: [10, -18, -0.32], size: 3.4, shadow: false },
      { model: '/models/kit/boat_coast.glb', fallbackSprite: 'boat', at: [30, -24, -0.32], scale: 0.82 },
      { sprite: 'buoy', at: [12, -14, -0.32], size: 2.0, shadow: false },
      { sprite: 'red_tide', at: [-24, -12, -0.3], size: 5.0, shadow: false, variant: 'A' },
      { sprite: 'red_tide', at: [-8, -20, -0.3], size: 4.6, shadow: false, variant: 'A' },
      { sprite: 'red_tide', at: [6, -8, -0.3], size: 4.2, shadow: false, variant: 'A' },
      { sprite: 'grass_recover', at: at(-58, 22), size: 2.0, variant: 'B' },
      { sprite: 'grass_recover', at: at(-50, 24), size: 1.9, variant: 'B' },
      { sprite: 'red_tide', at: [-24, -12, -0.3], size: 3.0, shadow: false, variant: 'B' },
      { sprite: 'red_tide', at: [-42, -6, -0.3], size: 6.0, shadow: false, variant: 'D' },
      { sprite: 'red_tide', at: [-24, -16, -0.3], size: 5.6, shadow: false, variant: 'D' },
      { sprite: 'red_tide', at: [-2, -8, -0.3], size: 5.2, shadow: false, variant: 'D' },
      { sprite: 'red_tide', at: [14, -20, -0.3], size: 5.4, shadow: false, variant: 'D' },
      { sprite: 'red_tide', at: [30, -12, -0.3], size: 4.8, shadow: false, variant: 'D' },
      { sprite: 'red_tide', at: [-52, -26, -0.3], size: 5.0, shadow: false, variant: 'D' },
    ],
  },

  entries: [
    {
      id: 'village-entry', level: 6, at: [30, 30], lift: 6.2,
      label: '进村', sub: '北部湾滨海村', icon: '/art/book/nature/hb_nat_tab_field.png',
      hub: 'village', target: 'village6', visibleWhen: { stages: '*' }, bob: 3,
    },
  ],

  stages,

  grade(state) {
    return finalGrade(state, {
      resolve,
      parts: [
        { h: '研习', key: 'case' },
        { h: '取证', key: 'fieldwork' },
        { h: '判因', key: 'cause' },
        { h: '施策', key: 'plan' },
      ],
      hypoName: { land: '陆源为主', aqua: '养殖为主', mix: '陆源+养殖+海况', unknown: '先不预设' },
      variantName: { B: '控源见效', C: '养殖调整', D: '赤潮失控' },
      resultLabel: (o) => (o.variant === 'D' ? '赤潮失控' : '赤潮可控'),
    });
  },

  review: [
    {
      q: '赤潮和水华是一回事吗？',
      a: '形成机制相近：都是营养盐过量加上水温高、光照足、水体稳定。区别在发生地点——淡水湖泊、水库里叫水华，海洋里叫赤潮。赤潮不一定是红色的，颜色取决于引发它的藻种。',
    },
    {
      q: '为什么湖泊能用的截污、清淤、种草，在海上很难照搬？',
      a: '海洋是开放水体：海水在流动，围不住也拦不住；面积太大，清淤和种水草的成本无法承受；污染来源分散在大河输入、沿海排放和养殖投饵，很难一一堵住。所以海上只能应急"灭火"，治本还得回到陆地上减氮减磷。',
    },
    {
      q: '改性黏土为什么能让赤潮藻沉下去？',
      a: '普通黏土颗粒和藻细胞表面都带负电，同性相斥，撒下去粘不住。改性后黏土表面带正电，与藻细胞正负相吸，把藻粘成较大团块沉到海底，由底栖生物逐步消化。它不杀藻，避免了藻细胞破裂释放藻毒素。',
    },
    {
      q: '既然控源是治本，为什么还要保留应急处置？',
      a: '控源工程见效慢，而赤潮可能在当年夏天就暴发，养殖和取水口等不起。应急处置能争取时间、减少损失，但它只压住这一季；如果陆源和养殖负荷不降，下一个高温季还会再来。治标与治本必须同时安排。',
    },
  ],
};
