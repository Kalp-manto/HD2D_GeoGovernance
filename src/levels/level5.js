import { h, sectionTitle, button, slider, statRow, meter } from '../ui/dom.js';
import { fieldwork } from '../game/ops.js';
import { causeStage, planStage, aftermathStage, finalGrade, clamp } from '../game/branchStages.js';
import { studyStage } from '../game/caseStudy.js';
import { logDecision } from '../game/branch.js';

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
  const d = Math.hypot(x / 64, y / 34);
  let base = -4.6 + smoothstep(0.84, 1.16, d) * 7.2;
  base += 0.35 * Math.sin(x * 0.09) * Math.cos(y * 0.08) * smoothstep(0.95, 1.2, d);
  const rd = Math.min(segDist(x, y, -104, -54, -58, -26), segDist(x, y, 46, 4, 104, 4));
  if (rd < 9) base = Math.min(base, -2.3 + smoothstep(3.5, 9, rd) * 4.3);
  return base;
};
const at = (x, y, lift = 0) => [x, y, terrainH(x, y) + lift];
/** 水面物件的高度（比水面略高一点，避免被水遮住） */
const onWater = (x, y) => [x, y, -0.32];

const KEYS = [
  { key: 'external', name: '外源输入（污水 / 化肥 / 养殖退水）' },
  { key: 'internal', name: '内源释放（湖底淤泥）' },
  { key: 'flow', name: '水动力与换水周期' },
  { key: 'bloom', name: '藻类响应（叶绿素 / 水华面积）' },
];

const SIDES = {
  natural: ['flow'],
  human: ['external', 'internal'],
  name: { natural: '水与湖盆', human: '岸上与湖底' },
};

/* ------------------------------------------------------------ 太湖研习现场 */
const CASE_SCENE = {
  model: '/models/teach5.glb',
  sky: '/art/scene/sky_lake.png',
  skyTint: 0xdcebe2,
  fog: 0xd8e4dc,
  fogNear: 70,
  fogFar: 250,
  camera: { radius: 112, phi: 0.54, theta: 0.10, target: [2, -6, 0] },
  tiltShift: 0.55,
  light: {
    sun: 0xfff4dc, sunIntensity: 3.0, dir: [-70, 95, 55],
    ambient: 0xc6dcd2, hemiIntensity: 1.3, fill: 0x9fc4cc,
  },
  npc: {
    sprite: 'crew_stand', at: at(-10, 4), size: 3.0, name: '驻地调查员·虎子',
    lines: ['先别急着下湖，岸上这道口子最要紧嘎嗷。', '你说，水草和清淤船，哪个先上嘎嗷？'],
  },
  props: [
    { sprite: 'poplar', at: at(-16, 30), size: 5.2 },
    { sprite: 'poplar', at: at(-4, 28), size: 4.8 },
    { sprite: 'reed', at: [-52, -2, -0.2], size: 2.8, sway: 0.04, shadow: false },
    { sprite: 'reed', at: [-46, 2, -0.2], size: 2.6, sway: 0.04, shadow: false },
    { sprite: 'reed', at: [12, -2, -0.2], size: 2.7, sway: 0.04, shadow: false },
    { sprite: 'reed', at: [46, -12, -0.2], size: 2.4, sway: 0.04, shadow: false },
    { sprite: 'algae_bloom', at: [-30, -20, -0.4], size: 4.0, shadow: false },
    { sprite: 'algae_bloom', at: [18, -22, -0.4], size: 3.4, shadow: false },
    { sprite: 'inst_tripod', at: at(-30, 12), size: 2.4 },
    { sprite: 'weather_tower', at: at(-20, 34), size: 3.2 },
  ],
};

const CASE_STEPS = [
  {
    id: 'bank', name: '岸上 · 先把口子堵住', tag: '岸上截污',
    lesson: '把营养盐挡在入湖之前',
    at: [-26, 18, 3.0], focus: [-28, 16, 2.2], focusRadius: 38,
    lines: [
      '先看这条沟：田里的水要先过草沟和沉淀塘，才准进湖嘎嗷。',
      '左边这套设备是污水处理厂，生活污水和工业水都得先进厂，达标了才排嘎嗷。',
      '这一道要是漏了，后面清淤、捞藻都只是给湖擦桌子嘎嗷。',
      '记住，外源在前、内源在后；先截岸上，再谈湖里嘎嗷。',
    ],
  },
  {
    id: 'dredge', name: '湖底 · 搬走旧账', tag: '湖底清淤',
    lesson: '浅水湖的内源，是埋在泥里的旧账',
    at: [-2, -10, 1.4], focus: [-2, -10, 1.2], focusRadius: 36,
    lines: [
      '这条船在抽湖底的表层泥，抽上来的水黑得发亮嘎嗷。',
      '太湖平均水深不到两米，风一搅，泥里的氮磷又回到水里，等于湖底还藏着一个污染源嘎嗷。',
      '所以光截污不够，还得把这份旧账搬走嘎嗷。',
      '清淤也要算范围和深度，清浅了没用，清狠了会伤底栖生物嘎嗷。',
    ],
  },
  {
    id: 'boom', name: '水面 · 顺着风设卡', tag: '挡藻打捞',
    lesson: '应急要顺着风向，先保取水口',
    at: [12, -5, 0.5], focus: [16, -12, 0.2], focusRadius: 36,
    lines: [
      '这些浮筒和围隔只布在西岸，你猜为什么嘎嗷？',
      '这一带常刮偏东风，风把漂着的蓝藻往西岸推，顺着风向设卡最省力嘎嗷。',
      '旁边这条船负责把藻水吸上来，是救急，不是治本嘎嗷。',
      '取水口等不起，所以应急这一道不能省，但也不能只靠它嘎嗷。',
    ],
  },
  {
    id: 'weed', name: '水下 · 种回一片森林', tag: '沉水植物',
    lesson: '水草长起来，湖才翻得回清水态',
    at: [8, -22, 0.0], focus: [8, -22, 0.1], focusRadius: 34,
    lines: [
      '脚下这片水面下面，是我们种的沉水植物，叫水下森林嘎嗷。',
      '水草吸氮磷、白天放氧，还给鱼虾当藏身处，水清了草才长得好嘎嗷。',
      '草长起来，湖就从藻型浊水慢慢翻回草型清水嘎嗷。',
      '岸上截、湖底清、水面捞、水下种，四道防线少一道都会漏嘎嗷。',
    ],
  },
];

/* ------------------------------------------------------------ 巢湖调查点位 */
const POINTS = [
  {
    id: 'center', name: '湖心断面', tag: '湖心', at: [0, 0, -0.4], focus: [0, 0, -3.6],
    desc: '船一停，桨叶带起一股绿浆；水面像刷了层漆，透明度不到三十厘米。',
    sub: '湖心最能代表整片湖的状态。',
    yields: {
      instrument: {
        key: 'bloom', label: '溶解氧与叶绿素', value: 62, unit: 'μg/L 叶绿素a', tier: 'best',
        text: '多参数仪：溶解氧 4.1 mg/L、叶绿素 a 62 μg/L、透明度 0.28 m。',
        why: '叶绿素高、溶解氧低，是藻类正在暴发的直接证据。',
      },
      sample: {
        key: 'bloom', label: '总磷与总氮', value: 0.16, unit: 'mg/L 总磷', tier: 'ok',
        text: '水样：总磷 0.16 mg/L（Ⅳ类限值 0.1）、总氮 2.4 mg/L。',
        why: '营养盐超标，藻类才有"肥料"。',
      },
      quadrat: {
        key: null, label: '湖水清澈度目测', value: null, unit: '', tier: 'bad',
        text: '在湖心放样方框，只量到一片空水——这里没有可以计数的植物。',
        why: '样方是数草的，湖心该用仪器和水样。',
      },
    },
  },
  {
    id: 'bloom', name: '西岸藻华带', tag: '藻华', at: [-46, 16, -0.4], focus: [-46, 16, -1.4],
    desc: '西南风一起，湖湾里堆起厚厚的绿色藻膜，太阳一晒就泛白、发臭。',
    sub: '藻聚在哪儿，和风向、湖湾形状有关。',
    yields: {
      remote: {
        key: 'bloom', label: '水华覆盖面积', value: 18, unit: '%', tier: 'best',
        text: '影像解译：西岸湖湾水华面积占比 18%，边界与盛行风的下风向一致。',
        why: '水华聚在下风向，说明风场在推着藻走。',
      },
      sample: {
        key: 'bloom', label: '藻细胞密度', value: 2.1, unit: '×10⁸ 个/L', tier: 'ok',
        text: '显微计数：蓝藻 2.1×10⁸ 个/L，微囊藻占七成。',
        why: '密度过亿，已经够得上水华级别。',
      },
      interview: {
        key: 'bloom', label: '打捞船日处理量', value: 320, unit: 't/日', tier: 'ok',
        text: '打捞队：旺季一天捞 320 吨藻水，第二天又在原地聚起来。',
        why: '捞得再多，只要水里的藻还在长，就追不上。',
      },
    },
  },
  {
    id: 'inflow', name: '入湖河口', tag: '河口', at: [-62, -30, -0.3], focus: [-62, -30, -1.6],
    desc: '河水带着细沙和泡沫进湖，河口外的水色明显更浑，渠边还堆着化肥袋。',
    sub: '约 40 条河流往湖里送水，也往里送肥料。',
    yields: {
      sample: {
        key: 'external', label: '入湖总磷与氨氮', value: 0.21, unit: 'mg/L 总磷', tier: 'best',
        text: '河口采样：总磷 0.21 mg/L（超Ⅲ类 4 倍）、氨氮 3.4 mg/L。',
        why: '入湖口水质直接说明这条河在往湖里送货。',
      },
      instrument: {
        key: 'flow', label: '入湖流量', value: 18, unit: 'm³/s', tier: 'ok',
        text: '流速仪：当次测流 18 m³/s，汛期可翻到 60 m³/s（不作为年均值）。',
        why: '流量乘浓度，才是真正进湖的污染负荷。',
      },
      interview: {
        key: 'external', label: '上游施肥强度', value: 26, unit: 'kg/亩·年', tier: 'ok',
        text: '农技站：上游三个乡镇亩均施复合肥 26 kg，6—8 月集中追肥。',
        why: '施肥越集中，汛期第一场雨带进湖的就越多。',
      },
    },
  },
  {
    id: 'gate', name: '出湖闸', tag: '闸门', at: [50, 4, 2.6], focus: [50, 4, 0.6],
    desc: '闸门半开，水从闸底挤出去，闸前漂着一层浮萍，闸后是通江的河道。',
    sub: '全湖只有这一条出口，还归闸门管。',
    yields: {
      interview: {
        key: 'flow', label: '年出湖水量', value: 4.2, unit: '亿m³/年', tier: 'best',
        text: '闸管所台账：去年出湖 4.2 亿 m³，闸门累计开启 96 天；全湖蓄水约 17 亿 m³。',
        why: '出湖水量上不去，湖里的水就换不动。',
      },
      instrument: {
        key: 'flow', label: '出湖流量', value: 50, unit: 'm³/s', tier: 'ok',
        text: '测流：闸门开启期平均出湖流量约 50 m³/s（4.2 亿 m³ ÷ 96 天），不开闸时基本无出流。',
        why: '进得多、出得少，水自然越积越"闷"。',
      },
      remote: {
        key: 'flow', label: '换水周期', value: 4.0, unit: '年/次', tier: 'ok',
        text: '水位与影像反演：全湖蓄水约 17 亿 m³，按现有出湖能力，全湖水换一遍约需 4.0 年（17 亿 m³ ÷ 4.2 亿 m³/年）。',
        why: '换水周期越长，藻类"发酵"的时间越充裕。',
      },
    },
  },
  {
    id: 'village', name: '环湖村庄', tag: '村庄', at: [24, 36, 3.0], focus: [24, 32, 1.2],
    desc: '村口一根水泥管伸到湖边，管口的水带着洗涤剂味，旁边晾着拖把。',
    sub: '生活污水收没收，问村里最清楚。',
    yields: {
      interview: {
        key: 'external', label: '污水收集率', value: 45, unit: '%', tier: 'best',
        text: '镇干部：常住 1.2 万人，污水收集率 45%，管网只覆盖老村一半。',
        why: '收集率不到一半，剩下的都顺着沟进湖了。',
      },
      sample: {
        key: 'external', label: '排口 COD 与氨氮', value: 58, unit: 'mg/L COD', tier: 'ok',
        text: '排口采样：COD 58 mg/L、氨氮 7.6 mg/L，生活污水特征明显。',
        why: '氨氮高、有表面活性剂，指向生活源。',
      },
    },
  },
  {
    id: 'pond', name: '鱼塘与圩区', tag: '养殖', at: [-50, 36, 3.2], focus: [-50, 32, 1.0],
    desc: '塘边堆着饲料袋，增氧机停转后，塘水泛着绿沫，排水口直通湖汊。',
    sub: '养殖投饵，也是一份没算进账的营养盐。',
    yields: {
      interview: {
        key: 'external', label: '投饵强度', value: 1.1, unit: 't/亩·年', tier: 'best',
        text: '养殖户：一亩塘一年下 1.1 吨饲料，换水时尾水直排湖汊。',
        why: '投饵量决定氮磷的输入量，这笔账常被漏掉。',
      },
      sample: {
        key: 'external', label: '塘水总磷', value: 0.42, unit: 'mg/L 总磷', tier: 'ok',
        text: '塘尾水：总磷 0.42 mg/L，是湖水浓度的两倍多。',
        why: '尾水比湖水还肥，排出去就是给藻加餐。',
      },
    },
  },
  {
    id: 'sediment', name: '湖底淤泥', tag: '底泥', at: [-14, -8, -0.5], focus: [-14, -8, -4.1],
    desc: '采泥器提上来一管黑泥，气味冲鼻，表面还冒着细密的气泡。',
    sub: '浅水湖的旧账，都埋在泥里。',
    yields: {
      sample: {
        key: 'internal', label: '底泥总磷与释放通量', value: 1.62, unit: 'g/kg 总磷', tier: 'best',
        text: '柱状样：表层 20 cm 底泥总磷 1.62 g/kg，静态释放通量 12 mg/(m²·d)。',
        why: '底泥在持续往水里放磷，这就是内源。',
      },
      instrument: {
        key: 'internal', label: '底层溶解氧', value: 1.2, unit: 'mg/L', tier: 'ok',
        text: '底层溶解氧只有 1.2 mg/L，泥水界面处于缺氧状态。',
        why: '缺氧时底泥释放磷更快，形成恶性循环。',
      },
      trench: {
        key: null, label: '人工剖面', value: null, unit: '', tier: 'bad',
        text: '在湖底挖剖面，铲子刚下去就塌成一坑稀泥，层次全糊了。',
        why: '水下取泥要用采泥器，不是剖面开挖。',
      },
    },
  },
];

const CAUSES = [
  {
    id: 'A', name: '外源 + 内源 + 水动力不足',
    brief: '岸上还在送肥，湖底还在放磷，出口又只有一条闸控河——三件事一起把水推向藻型。',
    open: '控源、清淤、增流三类措施都要排进方案',
    need: (a) => {
      const miss = [];
      if (a.natural < 1) miss.push('水动力证据（出湖流量、换水周期）');
      if (!a.humHits.has('external')) miss.push('外源证据（入湖总磷、污水收集率）');
      if (!a.humHits.has('internal')) miss.push('内源证据（底泥总磷、释放通量）');
      return miss;
    },
  },
  {
    id: 'B', name: '外源为主，截污就能清',
    brief: '认为只要把污水和化肥拦住，湖水过几年自己会清。',
    open: '只截外源，浅水湖的内源还会顶上来',
    need: (a) => {
      const miss = [];
      if (!a.humHits.has('external')) miss.push('外源证据（入湖口水质、收集率）');
      if (a.humHits.has('internal')) miss.push('已经测到底泥释放，与"内源可忽略"对不上');
      return miss;
    },
  },
  {
    id: 'C', name: '水不动为主，调水就能清',
    brief: '认为湖的病根是"死水"，把长江水引进来冲一冲就好。',
    open: '只调水、不控源，引来的水也会很快变绿',
    need: (a) => {
      const miss = [];
      if (a.natural < 1) miss.push('水动力证据（出湖流量、换水周期）');
      if (a.humHits.has('external') || a.humHits.has('internal')) {
        miss.push('已经测到岸上或湖底的负荷，与"只调水"对不上');
      }
      return miss;
    },
  },
];

const ROUTES = [
  {
    id: 'I', name: '控源截污 + 环湖湿地', cost: 70, speed: '2–3 年',
    body: '管网补短板、污水厂提标，农田建生态沟渠与缓冲带，入湖河口恢复湿地。',
    side: '见效慢；不摸清入湖负荷，湿地规模容易定小。',
    variant: 'B',
  },
  {
    id: 'II', name: '底泥清淤 + 沉水植物', cost: 55, speed: '2 年',
    body: '抽走富含氮磷的表层淤泥，围出静水区补种苦草、马来眼子菜。',
    side: '不测释放通量就会清错范围；水太浑时水草难成活。',
    variant: 'C',
  },
  {
    id: 'III', name: '引江济淮 + 闸门调度', cost: 80, speed: '1–2 年',
    body: '枯水期引长江水入湖，优化出湖闸调度，把年出湖水量提上来。',
    side: '调水是治标；外源没截住，引来的水也会边治边肥。',
    variant: 'C',
  },
  {
    id: 'IV', name: '维持现状（不投入）', cost: 0, speed: '—',
    body: '调查时段用尽，暂不实施工程。',
    side: '藻华年年复发，取水口和渔业先受冲击。',
    variant: 'D',
  },
];

const has = (state, key) => (state.ledger?.records || []).some((r) => r.key === key && r.tier !== 'bad');

function resolve(state) {
  const a = state.assessment || { natural: 0, human: 0 };
  const cause = state.cause || { id: 'A', grounded: false };
  const route = state.route || { id: 'IV', cost: 0, variant: 'D' };
  const quota = state.quota ?? 0;
  const choice = state.choice ?? 'all';
  const events = [];
  const base = {
    I: { eco: 76, econ: 54, live: 70, risk: 70 },
    II: { eco: 70, econ: 64, live: 62, risk: 60 },
    III: { eco: 62, econ: 48, live: 66, risk: 52 },
    IV: { eco: 24, econ: 76, live: 38, risk: 22 },
  }[route.id] || { eco: 40, econ: 60, live: 50, risk: 40 };
  let variant = route.variant || 'B';
  const b = { ...base };

  if (!cause.grounded) {
    events.push({ y: 2, kind: 'warn', title: '第 2 年 · 措施与成因错配', text: '结论缺支撑，钱花在了不痛的地方，指标没下来。' });
    b.risk -= 12;
  }
  if (cause.id === 'B') {
    events.push({ y: 3, kind: 'bad', title: '第 3 年 · 湖底把磷还回来', text: '外源截住了，可底泥在缺氧时持续放磷，总磷卡在 0.12 mg/L 下不去。' });
    b.eco -= 9;
  }
  if (cause.id === 'C') {
    events.push({ y: 2, kind: 'bad', title: '第 2 年 · 调水后又变绿', text: '水是动起来了，可入湖的肥照旧，两个月后藻华重新铺满西岸。' });
    b.eco -= 9;
  }

  if (route.id === 'I' && !has(state, 'external')) {
    events.push({ y: 2, kind: 'bad', title: '第 2 年 · 湿地不够大', text: '没测入湖总磷，湿地按低值设计，进水负荷超设计值一倍多。' });
    variant = 'D';
  }
  if (route.id === 'II' && !has(state, 'internal')) {
    events.push({ y: 2, kind: 'bad', title: '第 2 年 · 清淤清错了地方', text: '没测释放通量，只清了浅滩，最肥的湖心淤泥原封不动。' });
    variant = 'D';
  }
  if (route.id === 'III') {
    if (!has(state, 'flow') || quota < 5) {
      events.push({ y: 2, kind: 'bad', title: '第 2 年 · 水还是没转起来', text: '闸门开得太少，年出湖水量不足 5 亿 m³（换水周期仍在 3.4 年以上），湖心依旧是死水。' });
      variant = 'D';
    }
    events.push({ y: 2, kind: 'warn', title: '第 2 年 · 引来的水也带肥', text: '长江水本身带着营养盐，外源没截住时，调水只能稀释、不能减量。' });
    if (choice === 'none') {
      events.push({ y: 2, kind: 'bad', title: '第 2 年 · 暴发时才引水', text: '平时不调度，等藻华起来再放水，水头一到藻已经压到取水口。' });
    }
    if (choice === 'pre') {
      events.push({ y: 1, kind: 'good', title: '第 1 年 · 把水用在刀口上', text: '汛前预降、蓝藻季集中引水，取水口连续两年没有出现异味。' });
      b.live += 5;
    }
  }
  if (route.id === 'IV') {
    events.push({ y: 1, kind: 'bad', title: '第 1 年 · 没有工程进场', text: '调查时段用尽。第 3 年水华面积翻倍，取水口被迫改从长江取水。' });
  }

  if (route.id === 'III' && quota >= 8 && has(state, 'flow')) {
    events.push({ y: 1, kind: 'good', title: '第 1 年 · 出湖水量上来了', text: '年出湖 8 亿 m³ 以上，换水周期缩短到约 2 年，藻类还没来得及积累就被带出湖。' });
    b.risk += 5;
  }
  events.push({ y: 2, kind: 'warn', title: '第 2 年 · 汛期面源脉冲', text: '首场大雨把整个汛期的化肥退水一次送进湖，河口总磷瞬时超标。' });
  events.push({ y: 3, kind: 'warn', title: '第 3 年 · 连续高温', text: '7 月连续十多天 35℃ 以上，水温分层，藻类又迎来一轮机会。' });

  const axes = [
    { key: 'eco', name: '生态效益', value: clamp(b.eco + (variant === 'D' ? -14 : 6)) },
    { key: 'econ', name: '经济可行', value: clamp(b.econ - (quota >= 8 ? 8 : 0)) },
    { key: 'live', name: '民生收益', value: clamp(b.live) },
    { key: 'risk', name: '风险韧性', value: clamp(b.risk + (variant === 'D' ? -16 : 4)) },
  ];
  return { variant, events: events.sort((x, y) => x.y - y.y), axes, cost: route.cost };
}

const stages = [
  studyStage({
    brief: '先别写报告。跟着虎子去太湖边的示范段走一圈，四处现场都看过，再回队里。',
    title: '研习 · 太湖的四道防线',
    caseName: '太湖 · 湖畔示范段',
    intro: '示范段把治理拆成了四步。点场景里的标记，虎子会带你走到跟前看。',
    nextLabel: '回队，去湖上',
    scene: CASE_SCENE,
    steps: CASE_STEPS,
  }),
  {
    key: 'fieldwork',
    name: '作业取证',
    brief: '本次只有 6 个作业时段。湖比河更"闷"：风、流、泥、藻搅在一起，先定查哪一处。',
    mount(ctx) {
      return fieldwork(ctx, {
        title: '湖泊调查作业台',
        intro: '队里只批到六个作业时段。湖面看着都一样，可湖心、河口、闸门说的不是一回事——先定查哪一处。',
        points: POINTS,
        keys: KEYS,
        slots: 6,
        minOps: 4,
        hypotheses: [
          { id: 'external', label: '我怀疑：岸上外源为主' },
          { id: 'internal', label: '我怀疑：湖底内源为主' },
          { id: 'mix', label: '我怀疑：外源 + 内源 + 水不动' },
          { id: 'unknown', label: '还不确定，先采数据' },
        ],
        say: '湖面绿成一片，别急着下网捞；先想想肥料是从哪条沟进来的。',
      });
    },
  },
  causeStage({
    brief: '外源、内源、水动力，三条线索都在湖里。只抓一条，另外两条会在两三年后找上来。',
    sides: SIDES,
    causes: CAUSES,
    say: '岸上的账、湖底的账、水的账，你说该先查哪一本嘎嗷？',
  }),
  planStage({
    brief: '截污、清淤、调水，治的是三件不同的事，顺序和力度都得对得上调查数据。',
    routes: ROUTES,
    quota: {
      label: '年出湖水量', min: 0, max: 10, unit: ' 亿 m³', default: 0, target: 8,
      sliderLabel: '年出湖水量（调水与闸门调度，低于 5 亿 m³ 水还是转不动）',
      danger: (v) => v < 5,
    },
    choice: {
      label: '调水怎么调',
      default: 'all',
      options: [
        { id: 'all', name: '全年均匀引水', desc: '水量平稳，对蓝藻季的压制不够。' },
        { id: 'pre', name: '汛前预降 + 蓝藻季集中引水', desc: '把水用在最需要的时候，闸门调度更复杂。' },
        { id: 'none', name: '只在暴发时应急引水', desc: '平时不动，等暴发时往往已经来不及。' },
      ],
    },
    coupling(r, state) {
      const tips = [];
      if (r.id === 'I' && !has(state, 'external')) tips.push({ kind: 'bad', text: '没实测入湖总磷，截污和湿地规模会定小。' });
      if (r.id === 'II' && !has(state, 'internal')) tips.push({ kind: 'bad', text: '没测底泥释放通量，清淤范围会算错。' });
      if (r.id === 'III') {
        if (!has(state, 'flow')) tips.push({ kind: 'bad', text: '没测换水周期，调水量和闸门次数定不准。' });
        if (!has(state, 'external')) tips.push({ kind: 'bad', text: '外源没截住，引来的水也会很快变绿。' });
        if ((state.quota ?? 0) < 5) tips.push({ kind: 'bad', text: `年出湖水量只有 ${state.quota ?? 0} 亿 m³，水还是转不起来。` });
      }
      if (r.id === 'IV') tips.push({ kind: 'bad', text: '不投入，藻华年年复发，取水口先受冲击。' });
      return tips;
    },
    say: '截污是治本，清淤是还旧账，调水是借外力——三件事别指望一步到位。',
  }),
  aftermathStage({
    title: '三年回响',
    sceneTitle: '三年后的湖湾',
    variantName: { B: '截污控源', C: '清水恢复', D: '藻华反复' },
    resolve,
    sceneText: (v) => (v === 'B'
      ? '入湖河口立起湿地和监测站，湖水能见度回到半米，取水口不再闻到腥味。'
      : v === 'C' ? '闸门按季调度，湖心种下的水草连成片，西岸的藻膜只剩零星几条。'
        : '水面重新被绿膜盖住，岸边漂着死鱼，取水口改从长江调水。'),
    say: (out) => (out.variant === 'D' ? '又绿回来了。回看是岸上、湖底还是水动力那一笔没算。' : '水清了一点，可高温年和汛期还会来。'),
  }),
];

export default {
  id: 5,
  key: 'lake',
  title: '湖的呼吸',
  region: '安徽巢湖 · 半封闭浅水湖',
  problem: '蓝藻水华（富营养化）',
  thumb: '/art/scene/thumb_lake.png',
  brief: '约 40 条河流进出巢湖，主要出湖河道是闸控的裕溪河。先在太湖边学四道防线，再自己去巢湖找病根。',

  slots: 6,
  fieldwork: { points: POINTS, keys: KEYS },

  scene: {
    model: '/models/level5.glb',
    sky: '/art/scene/sky_lake.png',
    skyTint: 0xdcebe2,
    fog: 0xd6e2d6,
    fogNear: 105,
    fogFar: 370,
    camera: { radius: 132, phi: 0.55, theta: 0.02, target: [10, -2, 14] },
    tiltShift: 0.55,
    light: {
      sun: 0xfff4dc, sunIntensity: 3.0, dir: [-70, 95, 55],
      ambient: 0xc4dcd2, hemiIntensity: 1.3, fill: 0x9fc4cc,
    },
    npc: {
      sprite: 'crew_stand', at: at(36, 34), size: 3.0, name: '驻地调查员·虎子',
      lines: ['湖面一绿，是不是就该赶紧捞嘎嗷？', '你说，这湖里的肥料是从哪儿来的嘎嗷？', '水不动，藻就住下了，你信不信嘎嗷？'],
    },
    villagersVillageOnly: true,
    villagers: [
      { npcId: 'gate', sprite: 'npc_l5_gate', at: at(66, 14), size: 3.0 },
      { npcId: 'villager', sprite: 'npc_l5_villager', at: at(42, 40), size: 3.0 },
      { npcId: 'fishfarmer', sprite: 'npc_l5_fishfarmer', at: at(-44, 40), size: 3.0 },
    ],
    props: [
      ...[[22, 42, 2.48], [33, 38, 2.73], [14, 38, 2.42]].map(([x, y, z], i) => ({
        model: '/models/kit/house_lake.glb', fallbackSprite: 'house',
        at: [x, y, z], scale: 0.84, replacePrefixes: [`h5_${i}`, `h5r_${i}`],
      })),
      { model: '/models/kit/tree_poplar.glb', fallbackSprite: 'poplar', at: at(6, 44), scale: 1.04 },
      { model: '/models/kit/tree_poplar.glb', fallbackSprite: 'poplar', at: at(18, 46), scale: 0.98 },
      { model: '/models/kit/tree_poplar.glb', fallbackSprite: 'poplar', at: at(40, 30), scale: 0.96 },
      { model: '/models/kit/house_lake.glb', fallbackSprite: 'house', at: at(44, 44), scale: 0.72 },
      { sprite: 'inst_tripod', at: at(12, 34), size: 2.6, variant: 'B' },
      { sprite: 'weather_tower', at: at(30, 37), size: 3.4, variant: 'B' },
      { sprite: 'reed', at: [-58, 6, -0.2], size: 2.8, sway: 0.04, shadow: false },
      { sprite: 'reed', at: [-56, -6, -0.2], size: 2.6, sway: 0.04, shadow: false },
      { sprite: 'reed', at: [46, -10, -0.2], size: 2.6, sway: 0.04, shadow: false },
      { sprite: 'reed', at: [58, 2, -0.2], size: 2.4, sway: 0.04, shadow: false },
      { sprite: 'hyacinth', at: [-40, 24, -0.35], size: 2.0, shadow: false, variant: 'A' },
      { sprite: 'algae_bloom', at: [-48, 12, -0.38], size: 3.6, shadow: false, variant: 'A' },
      { sprite: 'algae_bloom', at: [-36, 20, -0.38], size: 3.2, shadow: false, variant: 'A' },
      { sprite: 'algae_bloom', at: [-28, 8, -0.38], size: 2.8, shadow: false, variant: 'A' },
      { model: '/models/kit/boat_lake.glb', fallbackSprite: 'boat', at: [-30, 18, -0.34], scale: 0.85 },
      { model: '/models/kit/boat_lake.glb', fallbackSprite: 'boat', at: [20, -14, -0.34], scale: 0.78, rotation: 0.35 },
      { sprite: 'grass_recover', at: at(-40, 42), size: 2.0, variant: 'B' },
      { sprite: 'grass_recover', at: at(-30, 44), size: 1.9, variant: 'B' },
      { sprite: 'algae_bloom', at: [-46, 16, -0.38], size: 4.2, shadow: false, variant: 'D' },
      { sprite: 'algae_bloom', at: [-30, 22, -0.38], size: 4.0, shadow: false, variant: 'D' },
      { sprite: 'algae_bloom', at: [-12, 14, -0.38], size: 3.8, shadow: false, variant: 'D' },
      { sprite: 'algae_bloom', at: [6, 20, -0.38], size: 4.0, shadow: false, variant: 'D' },
      { sprite: 'algae_bloom', at: [22, 6, -0.38], size: 3.6, shadow: false, variant: 'D' },
      { sprite: 'algae_bloom', at: [-20, -2, -0.38], size: 3.4, shadow: false, variant: 'D' },
    ],
  },

  entries: [
    {
      id: 'village-entry', level: 5, at: [33, 38], lift: 6.6,
      label: '进村', sub: '巢湖渔村', icon: '/art/book/nature/hb_nat_tab_field.png',
      hub: 'village', target: 'village5', visibleWhen: { stages: '*' }, bob: 3,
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
      hypoName: { external: '外源为主', internal: '内源为主', mix: '外源+内源+水动力', unknown: '先不预设' },
      variantName: { B: '截污控源', C: '清水恢复', D: '藻华反复' },
      resultLabel: (o) => (o.variant === 'D' ? '藻华反复' : '水质改善'),
    });
  },

  review: [
    {
      q: '水华暴发需要同时满足哪些条件？',
      a: '一是营养盐过量（氮、磷），相当于给藻类施了肥；二是水温高、光照足，藻类长得快；三是水流动慢、风浪小，藻类聚在一起不被带走。三个条件叠在一起，藻才可能堆成水华。',
    },
    {
      q: '为什么浅水湖比深水湖更难治？',
      a: '浅水湖的底泥离水面近，风浪一搅就把沉积多年的氮磷重新带回水体，形成持续供肥的内源。只截外源，湖水也要很多年才可能变清。太湖平均水深不足两米，四道防线里专门有一道对付湖底。',
    },
    {
      q: '换水周期为什么会影响水质？',
      a: '藻类繁殖需要时间。水在湖里停留越久，藻类积累的机会越多；出湖水量小、闸门控制严，换水周期就被拉长。巢湖约 40 条出入湖河流，主要出湖河道为裕溪河，必须靠调水和闸门调度把水"推"起来。',
    },
    {
      q: '跨流域调水能根治湖泊富营养化吗？',
      a: '不能。调水能稀释营养盐、打散藻团、缩短停留时间，但引来的水本身也带营养盐，还可能带来外来物种。如果岸上的污水和化肥没有截住，调水只是把污染往后推。调水治标，控源截污才治本。',
    },
  ],
};
