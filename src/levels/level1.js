import {
  h, sectionTitle, button, slider, meter, statRow, modal, clear,
} from '../ui/dom.js';
import { fieldwork, ledgerStats } from '../game/ops.js';
import {
  assessLedger, logDecision, scoreOf, starsOf, fmtData,
} from '../game/branch.js';
import { hasReceipt } from '../game/longline.js';
import { sfx } from '../engine/audio.js';
import { mountKouxian } from '../games/rhythmKouxian.js';
import { mountNoodle } from '../games/noodleCooking.js';

const smoothstep = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** 与 Blender 里完全一致的地形高度函数，保证精灵与作业点贴合地表 */
function terrainH(x, y) {
  const band = smoothstep(4.0, 9.0, Math.abs(y - 10));
  const base = 3.4 * Math.sin(x * 0.043 + 0.7) * Math.cos(y * 0.031)
    + 1.7 * Math.sin((x * 0.7 + y * 0.55) * 0.052 + 1.4)
    + 0.8 * Math.sin(x * 0.19 + y * 0.13);
  const crest = 0.9 * smoothstep(-14, -40, y) * (0.6 + 0.4 * Math.sin(x * 0.07 + 2.0));
  const far = 2.6 * smoothstep(24, 62, y) * (0.7 + 0.3 * Math.cos(x * 0.05));
  return -1.2 + base * band + 0.15 + crest + far;
}

const at = (x, y, lift = 0) => [x, y, terrainH(x, y) + lift];

// ------------------------------------------------------------ 指标与作业点
const KEYS = [
  { key: 'wind', name: '近地面风速 / 大风日数' },
  { key: 'drift', name: '沙丘移动速率' },
  { key: 'grain', name: '沙物质组成与含水率' },
  { key: 'moisture', name: '湿沙层埋深' },
  { key: 'coverage', name: '植被盖度' },
  { key: 'sand_source', name: '沙源与积沙量' },
  { key: 'stocking', name: '载畜量' },
  { key: 'gw', name: '地下水位埋深' },
  { key: 'disturb', name: '开垦与工程扰动' },
  { key: 'survival', name: '固沙植被成活率' },
];

const SIDES = {
  natural: ['wind', 'drift', 'grain', 'moisture', 'coverage', 'sand_source'],
  human: ['stocking', 'gw', 'disturb', 'survival'],
};

const POINTS = [
  {
    id: 'p1', name: '沙丘迎风坡', tag: '沙丘', at: at(-6, -2, 1.6), focus: at(-10, -6, 0.5),
    desc: '一处高约 7 m 的流动沙丘迎风坡，丘顶散落枯枝，脚踩下陷约 5 cm。',
    sub: '形态指标能测，物质组成也能测，但要看你怎么取。',
    yields: {
      sample: {
        key: 'grain', label: '表层粒径与含水率', value: 0.9, unit: '%', tier: 'best',
        text: '0.25–0.10 mm 细沙占 78%，分选好、磨圆度高；0–5 cm 含水率 0.9%，无生物结皮。',
        why: '风成沙的粒径组合 + 极低含水率，是风力搬运堆积的直接证据。',
      },
      remote: {
        key: 'drift', label: '沙丘年移动速率', value: 4.2, unit: 'm/年', tier: 'ok',
        text: '两期影像对比：丘脊线向东南方向年均位移 4.2 m，丘体前移方向与主风向一致。',
        why: '移动方向指向东南，说明主风向为西北风。',
      },
      trench: {
        key: 'sand_source', label: '沙层厚度', value: 6.8, unit: 'm', tier: 'ok',
        text: '剖面 0–6.8 m 全为松散细沙，底部见老耕作层残迹，说明沙丘是后来覆盖上去的。',
        why: '厚层风成沙压覆老地表，沙源就在本地与上风向沙漠。',
      },
    },
  },
  {
    id: 'p2', name: '铁路路基', tag: '铁路', at: at(2, 10, 2.6), focus: at(2, 10, 1.0),
    desc: '包兰铁路路基两侧积沙带宽 4–6 m，沙堆高约 0.8 m，工区刚清过沙。',
    sub: '这里的风速受路基抬升影响，和空旷沙面不一样。',
    yields: {
      instrument: {
        key: 'wind', label: '近地面 2 m 风速', value: 8.4, unit: 'm/s', tier: 'best',
        text: '风蚀桥连续观测 72 h：路肩处 2 m 高度风速均值 8.4 m/s，阵风 11.2 m/s，主风向 315°。',
        why: '实测风速是后面风沙模型唯一可信的输入，别再靠猜。',
      },
      trench: {
        key: 'sand_source', label: '积沙层理厚度', value: 0.8, unit: 'm', tier: 'ok',
        text: '开挖见 0.8 m 厚的新积沙，层理清晰，底部夹有枕木碎屑。',
        why: '层理说明这些沙是近期一次一次堆上来的，不是原地风化。',
      },
      interview: {
        key: 'disturb', label: '施工扰动与风道', value: 3, unit: '处', tier: 'ok',
        text: '工区记录：沿线 3 处取土场未复垦，路基两侧形成贯通风道。',
        why: '人为扰动让风更容易起沙，是加剧因素。',
      },
    },
  },
  {
    id: 'p3', name: '牧道草场', tag: '放牧', at: at(16, -16, 1.4), focus: at(16, -15, 0.4),
    desc: '羊道密布，草本被啃到贴地，粪粒密集，地表有踩踏结皮。',
    sub: '草场的数据多半不在土里，在人嘴里。',
    yields: {
      interview: {
        key: 'stocking', label: '实际载畜量', value: 12, unit: '只/hm²', tier: 'best',
        text: '牧户台账：全村 4.24 万只羊，草场 5.3 万亩（3533 hm²），折合 12 只/hm²；当地核定合理载畜量 5 只/hm²。',
        why: '为核定值的 2.4 倍（超载 1.4 倍），这是本区最硬的人为证据。',
      },
      quadrat: {
        key: 'coverage', label: '样方植被盖度', value: 11, unit: '%', tier: 'ok',
        text: '5 个 1 m 样方：平均盖度 11%，可食牧草生物量 28 g/m²，不足封育区的一半。',
        why: '盖度低既可能是干旱，也可能是啃食，需要和载畜量一起看。',
      },
      remote: {
        key: 'coverage', label: '多年盖度变化', value: 9, unit: '%', tier: 'ok',
        text: '2015—2024 年影像反演：盖度由 21% 降到 9%，下降最快的三年正好是羊只最多的三年。',
        why: '盖度下降与载畜量同步，人为影响的时间证据。',
      },
    },
  },
  {
    id: 'p4', name: '机井泵房', tag: '机井', at: at(-8, -26, 2.4), focus: at(-8, -26, 0.8),
    desc: '灌溉机井深 120 m，泵房地面出现环状沉降裂缝，出水管锈迹明显。',
    sub: '水位是"看不见的地表"，只能靠仪器和账本。',
    yields: {
      instrument: {
        key: 'gw', label: '静水位埋深', value: 18.6, unit: 'm', tier: 'best',
        text: '放下水位计实测：静水位埋深 18.6 m；对比 2019 年档案 12.6 m，5 年下降 6 m。',
        why: '水位持续下降，依赖地下水的固沙植被会被"断水"。',
      },
      interview: {
        key: 'gw', label: '灌溉用水与水位史', value: 6, unit: 'm/5年', tier: 'ok',
        text: '水管员回忆：2019 年后新打 7 眼井，灌溉面积扩大 40%，水位一年比一年深。',
        why: '打井数量与灌溉面积同步扩张，超采是人为的。',
      },
      sample: {
        key: null, label: '水样矿化度', value: null, unit: '', tier: 'bad',
        text: '取水样测矿化度 1.8 g/L，属于微咸水——这条数据不能说明荒漠化成因。',
        why: '测错了指标：矿化度在这里是干扰项。',
      },
    },
  },
  {
    id: 'p5', name: '丘间洼地', tag: '洼地', at: at(-26, 18, 1.2), focus: at(-26, 21, 0.4),
    desc: '两丘之间的低地，表层干沙下有潮湿沙层，零星生长芦苇状植物。',
    sub: '干沙下面是湿的，这个界面在哪儿很关键。',
    yields: {
      trench: {
        key: 'moisture', label: '湿沙层埋深', value: 1.8, unit: 'm', tier: 'best',
        text: '剖面显示：0–1.8 m 为干沙，1.8 m 以下出现明显湿沙层，含水率 6.4%。',
        why: '湿沙层埋深越深，说明地下水位在往下走的空间越大。',
      },
      sample: {
        key: 'grain', label: '分层含水率', value: 1.6, unit: '%', tier: 'ok',
        text: '分层取样：0.5 m 处 0.7%，1.5 m 处 2.1%，2.0 m 处 6.4%。',
        why: '含水率随深度陡增，说明毛细上升带被压低。',
      },
      quadrat: {
        key: null, label: '样方盖度（不具代表性）', value: null, unit: '', tier: 'bad',
        text: '洼地中心样方盖度 34%，但这是汇水微生境，不能代表整个草场。',
        why: '样方选在汇水洼地，代表性不足，误差偏大。',
      },
    },
  },
  {
    id: 'p6', name: '固沙灌木样地', tag: '灌木', at: at(-30, 26, 1.4), focus: at(-30, 26, 0.7),
    desc: '2016 年栽植的花棒、柠条样地，株行距 2×3 m，部分已经枯死。',
    sub: '成活率是最能说明"治了但没治好"的指标。',
    yields: {
      quadrat: {
        key: 'survival', label: '灌木成活率与株高', value: 46, unit: '%', tier: 'best',
        text: '标准地调查：成活率 46%，平均株高 62 cm（同期正常值 110 cm），根系多集中在 60 cm 以上。',
        why: '成活率不足一半且根系浅，说明水分供给出了问题。',
      },
      remote: {
        key: 'coverage', label: '样地绿度指数', value: 14, unit: '%', tier: 'ok',
        text: 'NDVI 反演：样地有效植被盖度 14%，与周边流动沙丘差异不大。',
        why: '花了钱治沙，盖度没起来，治理效果需要解释。',
      },
      sample: {
        key: null, label: '土壤有机质', value: null, unit: '', tier: 'bad',
        text: '有机质 0.28%，含量极低——这是结果不是原因，无法判断为何成活率低。',
        why: '指标选偏了，有机质低是荒漠化的表现。',
      },
    },
  },
  {
    id: 'p7', name: '治沙站', tag: '治沙站', at: at(12, -30, 1.6), focus: at(12, -30, 2.0),
    desc: '沙坡头治沙站，院里有气象观测场、标本室和三十年的治沙档案。',
    sub: '档案和气象记录，是唯一能给出"多年尺度"的地方。',
    yields: {
      instrument: {
        key: 'wind', label: '年大风日数与主风向', value: 32, unit: '天/年', tier: 'ok',
        text: '气象站记录：年均大风（≥8 级）32 天，主风向 315°（西北），集中于 3—5 月。',
        why: '大风季节与植被最稀疏的春季重合，风蚀窗口被放大。',
      },
      interview: {
        key: 'disturb', label: '治沙史与经费', value: 4, unit: '轮', tier: 'ok',
        text: '老站长：1958 年起共 4 轮治沙，前两轮因缺水与管理缺位失败，第三次才用草方格站稳。',
        why: '历史上失败的原因是人不是沙，说明管理变量很关键。',
      },
      remote: {
        key: 'sand_source', label: '沙丘范围变化', value: 1.3, unit: 'km²/10年', tier: 'ok',
        text: '1994—2024 年影像：流动沙丘面积先减后增，近十年又扩大 1.3 km²。',
        why: '沙源没有被真正固定住，一放松就反弹。',
      },
    },
  },
  {
    id: 'p8', name: '铁路工区', tag: '工区', at: at(34, -2, 1.4), focus: at(34, -3, 1.8),
    desc: '工区院内堆着清沙用的编织袋与推板，墙上贴着历年清沙台账。',
    sub: '清沙量是沙害强弱最直白的计量。',
    yields: {
      interview: {
        key: 'sand_source', label: '年清沙量', value: 2.0, unit: '万 m³/年', tier: 'best',
        text: '台账：近五年年均清沙 2.0 万 m³，清后 3 个月即回淤；2021 年沙害断道 4 次。',
        why: '回淤这么快，说明沙源近在咫尺且没有被固定。',
      },
      instrument: {
        key: 'wind', label: '路肩风速对比', value: 8.8, unit: 'm/s', tier: 'ok',
        text: '便携风速仪：路肩 8.8 m/s，同高度空旷沙面 7.1 m/s，路基使风速抬升 24%。',
        why: '工程构筑物本身也会加速起沙。',
      },
      remote: {
        key: 'drift', label: '积沙带扩展速率', value: 3.1, unit: 'm/年', tier: 'ok',
        text: '影像量测：铁路北侧积沙带年均向路基推进 3.1 m。',
        why: '积沙带向铁路推进，和沙丘前移同向。',
      },
    },
  },
  {
    id: 'p9', name: '盐霜洼地', tag: '可疑', at: at(30, -22, 1.0), focus: at(30, -22, 0.3),
    desc: '低洼处地表泛白、板结，踩上去有硬壳，附近有几处干涸的水洼。',
    sub: '看着像问题，但未必是本题的问题。',
    yields: {
      sample: {
        key: null, label: '表层含盐量', value: 0.45, unit: '%', tier: 'bad',
        text: '取样化验：0–5 cm 含盐量 0.45%，地表有盐结皮，属于盐碱化指标。',
        why: '这是盐碱化线索，不是荒漠化的成因证据。',
      },
    },
  },
];

// ------------------------------------------------------------ 成因分支
const CAUSES = [
  {
    id: 'A',
    name: '自然主导 + 人为加剧',
    brief: '干旱多风、沙源充足是基础，超载放牧与超采地下水把进程推快了。',
    open: '解锁全部三条治理路线',
    need: (a) => {
      const miss = [];
      if (a.natural < 2.5) miss.push('自然侧证据（风速 / 移动速率 / 含水率 / 沙源）');
      if (a.human < 1) miss.push('人为侧证据（载畜量或水位）');
      return miss;
    },
  },
  {
    id: 'B',
    name: '人为主导',
    brief: '认为放牧、开垦、超采才是主因，自然条件只是背景。',
    open: '只解锁「封育限牧」，沙源不处理',
    need: (a) => {
      const miss = [];
      if (a.human < 2) miss.push('人为侧证据（载畜量、地下水、开垦痕迹）');
      if (a.human < a.natural) miss.push('人为证据还压不过自然侧');
      return miss;
    },
  },
  {
    id: 'C',
    name: '自然主导 · 人为可忽略',
    brief: '认为就是气候与沙源的问题，人类活动影响很小。',
    open: '不做人为管控，治理易被牲畜啃食抵消',
    need: (a) => {
      const miss = [];
      if (a.natural < 2.5) miss.push('自然侧证据（风速、移动速率、含水率）');
      if (a.human >= 0.5) miss.push('已经测到人为数据，与"人为影响很小"对不上');
      return miss;
    },
  },
];

// ------------------------------------------------------------ 治理路线分支
const ROUTES = [
  {
    id: 'I', name: '工程固沙优先', cost: 55, speed: '1–2 年见效',
    body: '草方格 + 立式沙障 + 灌木带，先把流沙按住。',
    side: '生态多样性低；沙障走向必须与主风向垂直，否则被埋。',
    variant: 'B',
  },
  {
    id: 'II', name: '生物固沙优先', cost: 40, speed: '3 年见效',
    body: '灌木 + 滴灌 + 封育，靠植被自己把沙固定住。',
    side: '强依赖地下水：灌溉配额一旦超过 30 万 m³，抽水反而把灌木"抽死"。',
    variant: 'C',
  },
  {
    id: 'III', name: '封育限牧优先', cost: 22, speed: '3 年以上',
    body: '围栏封育 + 轮牧，让草场自己恢复。',
    side: '沙源没有被工程固定，铁路段积沙仍会持续；轮牧强度依赖实测载畜量。',
    variant: 'C',
  },
  {
    id: 'IV', name: '维持现状（不投入）', cost: 0, speed: '—',
    body: '不实施工程，把三年交给风。',
    side: '沙丘继续前移，铁路沙害加重。',
    variant: 'D',
  },
];

function baseOf(routeId) {
  if (routeId === 'I') return { eco: 64, econ: 46, live: 66, risk: 70 };
  if (routeId === 'II') return { eco: 80, econ: 60, live: 72, risk: 66 };
  if (routeId === 'III') return { eco: 72, econ: 80, live: 52, risk: 56 };
  return { eco: 26, econ: 72, live: 40, risk: 28 };
}

const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));

/** 用「调查数据 + 成因分支 + 路线 + 水配额」推出三年后的场景与四轴读数 */
function resolve(state) {
  const ledger = state.ledger || { records: [], slots: 6, used: 0 };
  const a = state.assessment || { natural: 0, human: 0 };
  const cause = state.cause || { id: 'A', grounded: false };
  const route = state.route || { id: 'IV', cost: 0 };
  const quota = state.quota ?? 0;
  const st = ledgerStats(ledger, KEYS);
  const stockKnown = ledger.records.some((r) => r.key === 'stocking' && r.tier !== 'bad');
  const gwKnown = ledger.records.some((r) => r.key === 'gw' && r.tier !== 'bad');

  const issues = [];
  const base = { ...baseOf(route.id) };
  let variant = route.variant || ROUTES.find((r) => r.id === route.id)?.variant || 'B';

  if (!cause.grounded) {
    issues.push({ kind: 'warn', y: 2, title: '第 2 年 · 措施与成因错配',
      text: '成因结论缺乏数据支撑，后续措施打在次要环节上，治理效率打了折扣，风险韧性下降。' });
    base.risk -= 12;
  }

  if (cause.id === 'B') {
    issues.push({ kind: 'bad', y: 3, title: '第 3 年 · 沙丘前移逼近铁路',
      text: '把主因归给人类活动、没有处理沙源，春季大风后沙丘前移 6 m，铁路北侧积沙带逼近路肩。' });
    base.risk -= 10;
    if (route.id === 'III' || route.id === 'IV') variant = 'D';
  }

  if (cause.id === 'C') {
    issues.push({ kind: 'bad', y: 3, title: '第 3 年 · 牲畜啃食新植植被',
      text: '未把放牧纳入管控，新恢复的植被被反复啃食，盖度回退到治理前水平。' });
    base.eco -= 10;
    if (route.id !== 'III') variant = 'D';
  }

  if (route.id === 'I') {
    if (a.natural < 2.5) {
      issues.push({ kind: 'bad', y: 2, title: '第 2 年 · 沙障布设方向偏差',
        text: '没测准主风向，沙障走向与风向夹角约 20°，西段沙障被积沙埋没 40%，等于白铺。' });
      variant = 'D';
    }
    if (quota < 10) {
      issues.push({ kind: 'warn', y: 2, title: '第 2 年 · 幼苗缺水',
        text: '工程区补灌配额只有 ' + quota + ' 万 m³，灌木幼苗成活率下降约 25%。' });
      base.eco -= 6;
    }
  }

  if (route.id === 'II') {
    if (quota > 30) {
      issues.push({ kind: 'bad', y: 2, title: '第 2 年 · 地下水位再降 1.2 m',
        text: '为了保滴灌把配额提到 ' + quota + ' 万 m³，机井水位再降 1.2 m，滴灌带上的灌木成片枯死。' });
      variant = 'D';
    } else if (quota < 8) {
      issues.push({ kind: 'warn', y: 2, title: '第 2 年 · 滴灌供水不足',
        text: '配额偏低，幼苗生长受抑，成活率下降约 18%，恢复期被拉长。' });
      base.eco -= 5;
    }
    if (gwKnown) {
      issues.push({ kind: 'good', y: 1, title: '第 1 年 · 水位监测到超采风险',
        text: '因为你实测过水位，方案里预留了限采红线，灌溉没有失控。' });
      base.risk += 4;
    }
  }

  if (route.id === 'III') {
    if (!stockKnown) {
      issues.push({ kind: 'bad', y: 2, title: '第 2 年 · 轮牧强度定不下来',
        text: '没有实测载畜量，围栏内外的放牧强度无法分配，第 3 年出现偷牧，植被回退。' });
      variant = 'D';
    }
    if (a.natural < 1.5) {
      issues.push({ kind: 'warn', y: 3, title: '第 3 年 · 铁路段积沙未缓解',
        text: '沙源没有被工程固定，封育只恢复了草场，铁路清沙量只降了 12%。' });
      base.risk -= 8;
    }
  }

  if (route.id === 'IV') {
    issues.push({ kind: 'bad', y: 1, title: '第 1 年 · 没有工程进场',
      text: '调查耗掉了全部作业时段，治理没有落地。第 3 年沙丘前移 9 m，工区清沙量翻倍。' });
  }

  // 常态扰动
  issues.push({ kind: 'warn', y: 2, title: '第 2 年 · 持续干旱',
    text: '年降水量比常年少 35%，天然植被盖度再降 3 个百分点，所有方案都要经受这一年的考验。' });
  issues.push({ kind: 'warn', y: 3, title: '第 3 年 · 春季沙尘暴',
    text: '连续 3 天大风，最大风速 18 m/s。工程与植被是否站得住，就看前面几步有没有走对。' });

  const dataBonus = clamp(st.high * 2 + st.mid * 1 - st.low * 2, -10, 12);
  const axes = [
    { key: 'eco', name: '生态效益', value: clamp(base.eco + dataBonus + (variant === 'D' ? -14 : 6)) },
    { key: 'econ', name: '经济可行', value: clamp(base.econ - Math.max(0, route.cost - 55) * 0.4) },
    { key: 'live', name: '民生收益', value: clamp(base.live + (quota >= 10 && quota <= 30 ? 5 : 0)) },
    { key: 'risk', name: '风险韧性', value: clamp(base.risk + dataBonus * 0.7 + (variant === 'D' ? -16 : 4)) },
  ];

  const events = issues.sort((x, y) => x.y - y.y);
  return { variant, events, axes, cost: route.cost, stockKnown, gwKnown };
}

export default {
  id: 1,
  key: 'desert',
  title: '沙进人退',
  region: '宁夏中卫 · 腾格里沙漠东南缘',
  problem: '土地荒漠化',
  thumb: '/art/scene/thumb_desert.png',
  brief: '包兰铁路沙坡头段，中国最早开展治沙的地方。调查队只批到六个作业时段，风不等报告。',

  // 第一关线性化（原型）：只接入开场过场与「第一天」交接，stages 与旧路径一律不动。
  // 用 story.enabled 做特性开关，第 2–6 关没有该字段即保持原行为。
  story: {
    version: 1,
    enabled: true,
    start: 'n01',
    prologue: {
      id: 'n01',
      kind: 'cutscene',
      title: '进站',
      scene: 'prologue1',
      skippable: true,
      poster: 'prologue.arrive.end',
      next: 'n02',
    },
    firstDay: {
      id: 'n02',
      kind: 'cutscene',
      kicker: '第一天 · 上午',
      place: '中卫站 → 村口',
      line: '风从铁路那边来。你拎着仪器箱走下站台，鞋底碾过一层细沙；铁路和沙丘离得很近。',
    },
    nodes: [
      { id: 'n01', kind: 'cutscene', title: '进站', next: 'n02' },
      { id: 'n02', kind: 'cutscene', title: '第一天', next: null },
    ],
  },

  slots: 6,
  fieldwork: { points: POINTS, keys: KEYS },

  scene: {
    model: '/models/level1.glb',
    heightAt: terrainH,
    sky: '/art/scene/sky_desert.png',
    skyTint: 0xffe6c0,
    fog: 0xe4dcc0,
    fogNear: 62,
    fogFar: 190,
    camera: { radius: 92, phi: 0.50, theta: 0.75, target: [10, 0, -4] },
    tiltShift: 0.7,
    light: {
      sun: 0xfff0cf, sunIntensity: 2.9, dir: [-90, 100, 70],
      ambient: 0xb6cbdc, hemiIntensity: 0.9, fill: 0x8fb6d0,
    },
    npc: {
      sprite: 'crew_stand', at: at(2, 5), size: 3.0, name: '驻地调查员·虎子',
      lines: ['你闻到了吗？风里有土腥味嘎嗷？', '这边沙子在往哪儿跑，你说该量哪一处嘎嗷？', '家伙都在脚边，你挑一件，我来记嘎嗷。'],
    },
    villagersVillageOnly: true,
    villagers: [
      { npcId: 'herder', sprite: 'npc_l1_herder', at: at(20, -12), size: 3.0 },
      { npcId: 'worker', sprite: 'npc_l1_worker', at: at(31, 2), size: 3.0 },
      { npcId: 'station', sprite: 'npc_l1_station', at: at(9, -27), size: 3.0 },
      { npcId: 'elder', sprite: 'npc_l1_elder', at: at(6, 8), size: 3.0 },
      { npcId: 'noodle', sprite: 'npc_l1_noodle', at: at(-2, 14), size: 3.0 },
    ],
    props: [
      { model: '/models/kit/house_desert.glb', fallbackSprite: 'house', at: [26, -18, 4.21], scale: 0.78, replacePrefixes: ['pump_'] },
      // 常驻：地貌杂物
      { sprite: 'rock_small', at: at(-18, -18), size: 2.2 },
      { sprite: 'rock_small', at: at(6, 30), size: 2.0 },
      { sprite: 'rock_small', at: at(-30, 36), size: 2.4 },
      { model: '/models/kit/tree_deadtree.glb', fallbackSprite: 'deadtree', at: at(-30, -34), scale: 1.15 },
      { sprite: 'rock_small', at: at(-40, -30), size: 4.2 },
      { sprite: 'dune_tongue', at: at(-14, -10), size: 9.0, shadow: false },
      { model: '/models/station.glb', fallbackSprite: 'house', at: at(9, -27, 0.1), rotation: 0.08, scale: 1.12, entry: 'station1' },
      { model: '/models/kit/house_desert.glb', fallbackSprite: 'house', at: at(34, -3), scale: 0.72 },
      { sprite: 'signpost', at: at(1, 4), size: 3.0 },
      { sprite: 'cloud', at: [-60, 150, 62], size: 34, shadow: false, anchor: 'center', variant: 'A' },
      { sprite: 'cloud', at: [30, 175, 74], size: 26, shadow: false, anchor: 'center', variant: 'A' },
      { sprite: 'bird', at: [-10, 120, 48], size: 3, shadow: false, anchor: 'center', sway: 1.2, variant: 'A' },
      // A 基线：放牧与退化痕迹
      { sprite: 'sheep', at: at(14, -14), size: 2.8, variant: 'A' },
      { sprite: 'sheep', at: at(17, -17), size: 2.6, variant: 'A' },
      { sprite: 'goat', at: at(20, -15), size: 2.6, variant: 'A' },
      { sprite: 'camel', at: at(24, -22), size: 5.2, variant: 'A' },
      { sprite: 'shrub_dead', at: at(-14, 6), size: 4.4, variant: 'A' },
      { sprite: 'shrub_dead', at: at(-12, 34), size: 3.6, variant: 'A' },
      { sprite: 'shrub_dry', at: at(14, -6), size: 4.6, sway: 0.05, variant: 'A' },
      { sprite: 'shrub_dry', at: at(34, 12), size: 4.0, sway: 0.04, variant: 'A' },
      { sprite: 'tumbleweed', at: at(-4, 28), size: 2.0, sway: 0.12, variant: 'A' },
      { sprite: 'pipe', at: at(38, -10), size: 2.6, variant: 'A' },
      { sprite: 'grass_dry', at: at(4, 20), size: 1.9, sway: 0.03, variant: 'A' },
      // B 工程固沙：成带灌木、幼苗、草方格边缘
      { sprite: 'shrub_band', at: at(-34, 4), size: 6.4, sway: 0.03, variant: 'B' },
      { sprite: 'shrub_band', at: at(-14, 0), size: 6.6, sway: 0.03, variant: 'B' },
      { sprite: 'shrub_band', at: at(8, 4), size: 6.2, sway: 0.03, variant: 'B' },
      { sprite: 'shrub_band', at: at(28, 0), size: 6.0, sway: 0.03, variant: 'B' },
      { sprite: 'seedling', at: at(-24, -4), size: 2.2, variant: 'B' },
      { sprite: 'seedling', at: at(-4, -6), size: 2.2, variant: 'B' },
      { sprite: 'seedling', at: at(18, -4), size: 2.2, variant: 'B' },
      { sprite: 'grass_recover', at: at(-20, 8), size: 2.0, variant: 'B' },
      { sprite: 'grass_recover', at: at(6, 8), size: 1.9, variant: 'B' },
      { sprite: 'inst_anemo', at: at(16, 16), size: 2.4, variant: 'B' },
      // C 封育恢复：围栏 + 轮牧牌 + 返青草斑
      { sprite: 'fence', at: at(-34, 6), size: 5.6, variant: 'C' },
      { sprite: 'fence', at: at(-22, 6), size: 5.6, variant: 'C' },
      { sprite: 'fence', at: at(-10, 6), size: 5.4, variant: 'C' },
      { sprite: 'rotat_sign', at: at(-40, 10), size: 3.2, variant: 'C' },
      { sprite: 'grass_recover', at: at(-38, 14), size: 2.2, variant: 'C' },
      { sprite: 'grass_recover', at: at(-28, 20), size: 2.2, variant: 'C' },
      { sprite: 'grass_recover', at: at(-18, 16), size: 2.1, variant: 'C' },
      { sprite: 'grass_recover', at: at(-8, 24), size: 2.0, variant: 'C' },
      { sprite: 'shrub_band', at: at(-30, 30), size: 6.0, sway: 0.03, variant: 'C' },
      { sprite: 'shrub_band', at: at(-14, 32), size: 5.8, sway: 0.03, variant: 'C' },
      { sprite: 'seedling', at: at(-20, 12), size: 2.2, variant: 'C' },
      { sprite: 'inst_tripod', at: at(-6, 28), size: 2.4, variant: 'C' },
      // D 退化：井群、枯死灌木带、扬尘
      { sprite: 'well_cluster', at: at(-16, -30), size: 5.4, variant: 'D' },
      { sprite: 'shrub_deadband', at: at(-34, 2), size: 7.0, variant: 'D' },
      { sprite: 'shrub_deadband', at: at(-14, 0), size: 6.8, variant: 'D' },
      { sprite: 'shrub_deadband', at: at(8, 4), size: 6.6, variant: 'D' },
      { sprite: 'shrub_deadband', at: at(28, 0), size: 6.2, variant: 'D' },
      { sprite: 'sheep', at: at(12, -10), size: 2.8, variant: 'D' },
      { sprite: 'goat', at: at(18, -12), size: 2.6, variant: 'D' },
    ],
  },

  // 场景入口锚点：村庄与治沙站各一个，点模型本体不再切换场景
  entries: [
    {
      id: 'village-entry', level: 1, at: [26, -18], lift: 5.2,
      label: '进村', sub: '沙漠村庄', icon: '/art/book/nature/hb_nat_tab_field.png',
      hub: 'village', target: 'village1', visibleWhen: { stages: '*' }, bob: 3,
    },
    {
      id: 'station-entry', level: 1, at: [9, -27], lift: 6.0,
      label: '进治沙站', sub: '室内', icon: '/art/book/nature/hb_nat_tab_read.png',
      hub: 'interior', target: 'station1', visibleWhen: { stages: '*' }, bob: 3,
    },
  ],

  // 村里的事：不占作业时段、不改变本关环境判定，只留下记忆与徽章
  branches: [
    {
      id: 'kouxian',
      npcId: 'elder',
      name: '修口弦',
      giver: '老村长',
      desc: '老村长的口弦缺了簧片。修好后，他起调，你和虎子跟着合一段。',
      receipt: { id: 'kouxian_recording', name: '口弦录音', kind: '声音', page: 1 },
      badge: 'kouxian',
      unlocked: (st) => !!st.clues?.collected?.['elder:kouxian'],
      done: () => hasReceipt('kouxian_recording'),
      mount: mountKouxian,
    },
    {
      id: 'noodle',
      npcId: 'noodle',
      name: '学做蒿子面',
      giver: '面食手艺人',
      desc: '从认料、和面到擀面、切面、下锅，做一碗给胡奶奶的蒿子面。',
      receipt: { id: 'haozi_recipe', name: '蒿子面方子', kind: '方子', page: 1 },
      badge: 'noodle',
      unlocked: (st) => !!st.clues?.collected?.['noodle:noodle'],
      done: () => hasReceipt('haozi_recipe'),
      mount: mountNoodle,
    },
  ],

  stages: [
    // -------------------------------------------------- 1 作业取证
    {
      key: 'fieldwork',
      name: '作业取证',
      brief: '我们只批到六个作业时段。一处地方，只有一两种查法问得出实话。',
      mount(ctx) {
        return fieldwork(ctx, {
          title: '调查队作业台',
          intro: '队里只批到六个作业时段。铁路就在脚下，先决定从哪儿下手——同一处地方，只有一两种查法问得出实话。',
          points: POINTS,
          keys: KEYS,
          slots: 6,
          minOps: 4,
          hypotheses: [
            { id: 'nat', label: '我初步怀疑：自然条件主导（干旱、大风、沙源）' },
            { id: 'hum', label: '我初步怀疑：人类活动主导（放牧、开垦、超采）' },
            { id: 'mix', label: '我初步怀疑：自然是基础，人为在加剧' },
            { id: 'unknown', label: '还不确定，先采数据再说' },
          ],
          say: '这里是腾格里沙漠的东南缘，铁路就在脚下。别急着下结论——先决定去哪儿、做什么作业。',
        });
      },
    },

    // -------------------------------------------------- 2 风沙建模
    {
      key: 'experiment',
      name: '建模推演',
      brief: '按实测的风速推一遍输沙量：沙障多密、盖度多高，才按得住这条铁路。',
      mount(ctx) {
        const { ui, state } = ctx;
        const ledger = state.ledger || { records: [] };
        const winds = ledger.records
          .filter((r) => r.key === 'wind' && r.unit === 'm/s')
          .sort((a, b) => (a.tier === 'best' ? -1 : 1) - (b.tier === 'best' ? -1 : 1));
        const wRec = winds[0];
        const WIND = wRec ? wRec.value : 9.6;
        const err = wRec ? wRec.precision : 45;

        let density = 20;
        let veg = 5;
        const Q0 = Math.pow(Math.max(0.1, WIND - 3.475), 3);

        ui.appendChild(sectionTitle('风沙输沙模型'));
        const src = h('div', 'hint', wRec
          ? `输入按 ${WIND.toFixed(1)} m/s 走：${wRec.pointName}·${wRec.methodName}，±${err}%。风改不了，能改的只有地表。`
          : `没有近地面风速，只能按区域经验值 ${WIND} m/s 推（±45%）。这样的结果，别拿去押注。`);
        ui.appendChild(src);

        const vtRow = statRow('起沙风速 v<sub>t</sub>', '—');
        const qRow = statRow('相对输沙量', '—');
        const edgeRow = statRow('对应草方格边长', '—');
        ui.append(vtRow, qRow, edgeRow);

        const qMeter = meter({ value: 0, target: 5 });
        ui.appendChild(qMeter);

        const denS = slider({
          label: '沙障密度', min: 0, max: 100, step: 1, value: density, unit: '%',
          onInput: (v) => { density = v; calc(); },
        });
        const vegS = slider({
          label: '植被盖度', min: 0, max: 50, step: 1, value: veg, unit: '%',
          onInput: (v) => { veg = v; calc(); },
        });
        ui.append(denS, vegS);

        const note = h('div', 'hint', '');
        ui.appendChild(note);

        const submit = button('提交模型结论', () => {
          const q = model();
          if (q > 5) return ctx.toast('输沙量还没压到 5 以下', 'bad');
          state.stageData = state.stageData || {};
          state.stageData.model = { wind: WIND, windErr: err, density, veg, vt: vt(), q };
          logDecision(state, {
            stage: '建模', title: `沙障密度 ${density}% / 盖度 ${veg}%`,
            detail: wRec ? `风速取自${wRec.pointName}实测 ${WIND} m/s，起沙风速抬到 ${vt().toFixed(2)} m/s。`
              : `未实测风速，按经验值 ${WIND} m/s 推演，结论置信度低。`,
            tag: wRec ? '数据驱动' : '沿用经验值', kind: wRec ? 'good' : 'warn',
          });
          const score = wRec ? 94 : 68;
          ctx.done({
            score,
            label: wRec ? '模型结论成立' : '模型结论勉强成立',
            detail: `密度 ${density}%（边长约 ${(3.0 - density / 100 * 2.5).toFixed(1)} m）+ 盖度 ${veg}%，起沙风速 ${vt().toFixed(2)} m/s ≥ 实测 ${WIND.toFixed(1)} m/s。`,
          });
        }, 'primary');
        submit.disabled = true;
        submit.style.marginTop = '10px';
        ui.appendChild(submit);

        function vt() {
          return 3.0 + 2.9 * (density / 100) + 0.06 * veg;
        }
        function model() {
          return 100 * Math.pow(Math.max(0, WIND - vt()), 3) / Q0;
        }
        function calc() {
          const v = vt();
          const q = model();
          vtRow.set(v.toFixed(2) + ' m/s', v >= WIND ? 'good' : 'bad');
          qRow.set(q.toFixed(1) + ' / 100', q <= 5 ? 'good' : 'bad');
          edgeRow.set((3.0 - density / 100 * 2.5).toFixed(1) + ' m');
          qMeter.set(q, q <= 5 ? '' : q <= 25 ? 'warn' : 'bad');
          submit.disabled = q > 5;
          if (v >= WIND) note.innerHTML = '起沙风速已高于实测风速，<span class="good">沙粒不再起动</span>，地表趋于稳定。';
          else if (q <= 25) note.innerHTML = '输沙量已经降下来。草方格再密些、苗再长起来，起沙风速就能顶到实测风速以上。';
          else note.innerHTML = '草方格太疏、植被太少，<span class="bad">起沙风速低于风速</span>，沙粒仍被大量搬运。';
        }
        calc();
        ctx.say('模型只回答"多密才拦得住"，不回答"该不该这么干"——那是下一步的事。');
        return () => {};
      },
    },

    // -------------------------------------------------- 3 草方格（主线非支线玩法）
    {
      key: 'checkerboard',
      name: '草方格',
      brief: '模型说要多密。到了沙丘上，草捆有限，先压哪片流沙，得自己拿主意。',
      mount(ctx) {
        const { ui, state } = ctx;
        const COLS = 10;
        const ROWS = 8;
        const BUDGET = 60;
        const cells = [];
        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            cells.push({ r, c, mob: 1 + ((r * 7 + c * 5 + r * c) % 3), on: false });
          }
        }
        const total = cells.reduce((a, c) => a + c.mob, 0);
        let used = 0;

        ui.appendChild(sectionTitle('草方格布设'));
        ui.appendChild(h('div', 'hint', '风从西北来。草方格要横着风铺，先把流沙最活的地方压住；草捆只有六十个。'));

        const bar = h('div', 'checker-bar');
        bar.innerHTML = '<span>草捆 <b class="used">0</b> / 60</span><span>压住流沙 <b class="cov">0%</b></span><span class="wind">西北风 →</span>';
        const board = h('div', 'checker-board');
        const note = h('div', 'hint', '');

        const paint = () => {
          const covered = cells.filter((c) => c.on).reduce((a, c) => a + c.mob, 0);
          const cov = covered / total;
          bar.querySelector('.used').textContent = used;
          bar.querySelector('.cov').textContent = `${Math.round(cov * 100)}%`;
          note.innerHTML = cov >= 0.7
            ? '草方格连成了片，风过沙面时被一道道格子绊住。'
            : cov >= 0.45
              ? '压住了一半，风口那几片还在走沙。'
              : '还散着，风一过就从空当里把沙带走。';
          submit.disabled = cov < 0.7;
        };

        for (const cell of cells) {
          const b = h('button', 'checker-cell');
          b.dataset.mob = cell.mob;
          b.title = cell.mob === 3 ? '流沙最活' : cell.mob === 2 ? '流沙较活' : '流沙较弱';
          if (cell.mob === 3) b.classList.add('hot');
          b.onclick = () => {
            if (!cell.on && used >= BUDGET) return ctx.toast('草捆用完了', 'bad');
            cell.on = !cell.on;
            used += cell.on ? 1 : -1;
            b.classList.toggle('on', cell.on);
            b.textContent = cell.on ? '草' : '';
            sfx.pick();
            paint();
          };
          board.appendChild(b);
        }

        ui.append(bar, board, note);

        const submit = button('把这片压住', () => {
          const covered = cells.filter((c) => c.on).reduce((a, c) => a + c.mob, 0);
          const cov = covered / total;
          if (cov < 0.7) return;
          state.stageData = state.stageData || {};
          state.stageData.checkerboard = { used, cov };
          logDecision(state, {
            stage: '草方格', title: `用草 ${used} 捆 · 压住 ${Math.round(cov * 100)}%`,
            detail: '草方格横着主风向铺，优先压住流动最快的沙面。',
            tag: '工程固沙', kind: 'good',
          });
          ctx.done({
            score: Math.round(72 + cov * 28),
            label: '草方格连成片',
            detail: `用草 ${used} 捆，压住 ${Math.round(cov * 100)}% 的流沙面，风口有了第一道格子。`,
          });
        }, 'primary');
        submit.disabled = true;
        submit.style.marginTop = '10px';
        ui.appendChild(submit);

        paint();
        ctx.say('草方格不是把沙挡在村外，是先让铁路和村子之间有一段能站住脚的地。');
        return () => {};
      },
    },

    // -------------------------------------------------- 4 判因分支
    {
      key: 'cause',
      name: '成因分支',
      brief: '数据都在台账上。把成因说清楚——凭主观下结论，三年后风会替你验收。',
      mount(ctx) {
        const { ui, state } = ctx;
        const ledger = state.ledger || { records: [] };
        const assess = assessLedger(ledger, SIDES);
        state.assessment = assess;
        let picked = null;

        ui.appendChild(sectionTitle('成因判定 · 分支'));

        // 证据盘
        const board = h('div', 'evidence-board');
        const col = (title, keys, hits, cls) => {
          const box = h('div', 'ev-col ' + cls);
          box.appendChild(h('div', 'ev-h', title));
          for (const k of keys) {
            const hit = hits.get(k);
            const row = h('div', 'ev-row' + (hit ? ' got' : ''));
            row.innerHTML = hit
              ? `<span>${hit.rec.label}</span><b>${hit.rec.value ?? ''}${hit.rec.unit ?? ''}</b><em class="cf ${hit.rec.tier}">${hit.rec.conf}</em>`
              : '<span>未测</span><b>—</b>';
            box.appendChild(row);
          }
          box.appendChild(h('div', 'ev-sum', `支撑分 ${(cls === 'nat' ? assess.natural : assess.human).toFixed(1)}`));
          return box;
        };
        board.append(
          col('自然侧', SIDES.natural, assess.natHits, 'nat'),
          col('人为侧', SIDES.human, assess.humHits, 'hum'),
        );
        ui.appendChild(board);

        ui.appendChild(h('div', 'hint', '同一指标只认最可靠的那一条。'));

        const cards = h('div', 'branch-cards');
        ui.appendChild(cards);
        const paintCards = () => {
          clear(cards);
          for (const c of CAUSES) {
            const miss = c.need(assess);
            const ok = miss.length === 0;
            const el = h('div', 'branch-card' + (picked === c.id ? ' picked' : '') + (ok ? ' ok' : ''));
            el.innerHTML = `<div class="bh"><span class="bid">${c.id}</span>${c.name}
                <em class="${ok ? 'good' : 'bad'}">${ok ? '依据充分' : '依据不足'}</em></div>
              <div class="bd">${c.brief}</div>
              <div class="bw">影响：${c.open}</div>
              ${miss.length ? `<div class="bm bad">缺少：${miss.join('；')}</div>` : ''}`;
            el.onclick = () => { picked = c.id; paintCards(); sync(); };
            cards.appendChild(el);
          }
        };
        const hint = h('div', 'hint', '');
        ui.appendChild(hint);

        const submit = button('提交成因结论', () => {
          const c = CAUSES.find((x) => x.id === picked);
          const miss = c.need(assess);
          const grounded = miss.length === 0;
          const apply = () => {
            state.cause = { id: c.id, grounded };
            state.branch = { ...(state.branch || {}), cause: c.id };
            logDecision(state, {
              stage: '判因', title: `结论 ${c.id} · ${c.name}`,
              detail: `自然侧 ${assess.natural.toFixed(1)} 分 / 人为侧 ${assess.human.toFixed(1)} 分。`
                + (grounded ? '支撑数据充分。' : `依据不足：${miss.join('；')}。`),
              tag: grounded ? '依据充分' : '依据不足', kind: grounded ? 'good' : 'bad',
            });
            ctx.done({
              score: grounded ? 92 : 58,
              label: grounded ? '成因结论有数据支撑' : '成因结论依据不足',
              detail: `${c.name}；自然 ${assess.natural.toFixed(1)} / 人为 ${assess.human.toFixed(1)}。`,
            });
          };
          if (!grounded) {
            modal({
              title: '依据不足，仍要提交吗？',
              body: `<p>你的结论缺少支撑：${miss.join('；')}。</p>
                <p class="quote">也可以就这么签字。只是往后两三年，没测过的变量会挨个找上来。</p>`,
              actions: [
                { label: '回去补数据', onClick: () => {} },
                { label: '坚持提交', cls: 'primary', onClick: apply },
              ],
            });
            return;
          }
          apply();
        }, 'primary');
        submit.disabled = true;
        submit.style.marginTop = '10px';
        ui.appendChild(submit);

        function sync() {
          submit.disabled = !picked;
          if (!picked) hint.textContent = '三条结论各有各的理，代价也各不相同。';
          else {
            const c = CAUSES.find((x) => x.id === picked);
            const miss = c.need(assess);
            hint.innerHTML = miss.length
              ? `<span class="bad">这条结论目前依据不足：${miss.join('；')}</span>`
              : `<span class="good">这条结论有数据支撑，三年后不容易翻车。</span>`;
          }
        }
        paintCards();
        sync();
        ctx.say('自然侧看风速、沙源、含水率；人为侧看载畜量、水位、扰动。哪边证据硬，结论就往哪边落。');
        return () => {};
      },
    },

    // -------------------------------------------------- 4 治理路线
    {
      key: 'plan',
      name: '治理路线',
      brief: '几条路互斥，只能走一条。钱只是量级，真正决定成败的是它和调查结论对不对得上。',
      mount(ctx) {
        const { ui, state } = ctx;
        const ledger = state.ledger || { records: [], slots: 6, used: 0 };
        const usedN = ledger.used ?? ledger.records.length;
        const assess = state.assessment || { natural: 0, human: 0 };
        let picked = null;
        state.quota = state.quota ?? 0;

        ui.appendChild(sectionTitle('治理路线 · 分支'));
        ui.appendChild(h('div', 'hint',
          `调查用掉 ${usedN}/${ledger.slots || 6} 个作业时段。路线的代价不在账面上，在往后三年里。`));

        const cards = h('div', 'branch-cards');
        ui.appendChild(cards);

        const quotaRow = statRow('灌溉配额', '0 万 m³');
        const quotaMeter = meter({ value: 0, target: 30 });
        const quotaS = slider({
          label: '年灌溉配额（水权上限 30 万 m³）', min: 0, max: 40, step: 1, value: state.quota,
          unit: ' 万 m³',
          onInput: (v) => { state.quota = v; paintQuota(); },
        });
        ui.append(quotaRow, quotaMeter, quotaS);

        const preview = h('div', 'hint', '');
        ui.appendChild(preview);

        const submit = button('提交治理方案', () => {
          const r = ROUTES.find((x) => x.id === picked);
          if (!r) return;
          const quota = state.quota;
          let risk = '';
          if (r.id === 'II' && quota > 30) risk = '配额超过 30 万 m³，抽水会反噬灌木。';
          if (r.id === 'I' && quota < 10) risk = '工程区补灌不足，幼苗会缺水。';
          if (r.id === 'III' && !state.ledger.records.some((x) => x.key === 'stocking' && x.tier !== 'bad')) {
            risk = '没有实测载畜量，轮牧强度定不下来。';
          }
          const apply = () => {
            state.route = { id: r.id, cost: r.cost, name: r.name, variant: r.variant };
            logDecision(state, {
              stage: '施策', title: `${r.id} · ${r.name}（参考投入 ${r.cost}）`,
              detail: `灌溉配额 ${quota} 万 m³。${risk || '路线与成因结论匹配。'}`,
              tag: risk ? '存在耦合风险' : '耦合合理', kind: risk ? 'warn' : 'good',
            });
            ctx.done({
              score: risk ? 66 : 90,
              label: r.name,
              detail: `参考投入 ${r.cost} 万元；灌溉配额 ${quota} 万 m³。`,
            });
          };
          if (risk) {
            modal({
              title: '这条路线有耦合风险',
              body: `<p>${risk}</p><p class="quote">可以照常提交，风险会在第 2–3 年的事件里兑现。</p>`,
              actions: [{ label: '再想想' }, { label: '仍然提交', cls: 'primary', onClick: apply }],
            });
            return;
          }
          apply();
        }, 'primary');
        submit.style.marginTop = '10px';
        ui.appendChild(submit);

        function paintQuota() {
          quotaRow.set(`${state.quota} 万 m³`, state.quota > 30 ? 'bad' : state.quota >= 10 ? 'good' : '');
          quotaMeter.set(state.quota / 40 * 100, state.quota > 30 ? 'bad' : '');
          paintPreview();
        }

        function paintPreview() {
          const r = ROUTES.find((x) => x.id === picked);
          if (!r) { preview.textContent = '还没有定下路线。'; return; }
          const tips = [];
          if (r.id === 'II' && state.quota > 30) tips.push('<span class="bad">配额已超过水权上限：地下水会被继续抽低，灌木可能成片枯死。</span>');
          if (r.id === 'I' && state.quota < 10) tips.push('<span class="bad">补灌太少，幼苗成活率会掉。</span>');
          if (r.id === 'III' && !state.ledger.records.some((x) => x.key === 'stocking' && x.tier !== 'bad')) {
            tips.push('<span class="bad">你还没实测载畜量，围栏内外的放牧强度只能拍脑袋。</span>');
          }
          if (r.id === 'I' && assess.natural < 2.5) tips.push('<span class="bad">沙源与风向数据不足，沙障走向可能布错。</span>');
          if (r.id === 'IV') tips.push('<span class="bad">不投入等于把三年交给风。</span>');
          preview.innerHTML = tips.length ? tips.join('<br>') : '<span class="good">按目前的数据与配额，这条路线没有明显硬伤。</span>';
        }

        for (const r of ROUTES) {
          const el = h('div', 'branch-card' + (picked === r.id ? ' picked' : ''));
          el.innerHTML = `<div class="bh"><span class="bid">${r.id}</span>${r.name}
              <em class="good">参考投入 ${r.cost}</em></div>
            <div class="bd">${r.body}</div>
            <div class="bw">见效：${r.speed}　·　副作用：${r.side}</div>`;
          el.onclick = () => {
            picked = r.id;
            for (const c of cards.children) c.classList.remove('picked');
            el.classList.add('picked');
            paintPreview();
          };
          cards.appendChild(el);
        }
        paintQuota();
        ctx.say('工程快、生物稳、封育省，但三条路各有一只"回旋镖"。配额和路线是耦合的。');
        return () => {};
      },
    },

    // -------------------------------------------------- 5 三年回响
    {
      key: 'aftermath',
      name: '三年回响',
      brief: '往后三年，一年一年见分晓。',
      mount(ctx) {
        const { ui, state } = ctx;
        const out = resolve(state);
        state.outcome = out;

        ui.appendChild(sectionTitle('三年回响'));
        const body = h('div', 'aftermath');
        ui.appendChild(body);
        const hint = h('div', 'hint', '');
        ui.appendChild(hint);
        const nextBtn = button('推进一年', () => step(), 'primary');
        nextBtn.style.marginTop = '10px';
        ui.appendChild(nextBtn);

        const years = [...new Set(out.events.map((e) => e.y))].sort();
        let yi = 0;
        let shown = 0;
        const list = h('div', 'event-list');
        body.appendChild(list);

        function step() {
          const y = years[yi];
          const items = out.events.filter((e) => e.y === y);
          for (const e of items) {
            const row = h('div', 'event ' + e.kind);
            row.innerHTML = `<div class="eh">${e.title}</div><div class="et">${e.text}</div>`;
            list.appendChild(row);
          }
          yi += 1;
          shown += 1;
          if (yi >= years.length) {
            nextBtn.disabled = true;
            nextBtn.remove();
            finish();
          } else {
            hint.textContent = `第 ${y} 年的账，记下了。`;
          }
        }

        function finish() {
          ctx.scene.setVariant(out.variant, { animate: true, push: 8 });
          const vName = { B: '工程固沙', C: '封育恢复', D: '退化' }[out.variant] || '现场';
          const tail = h('div', 'scene-note');
          tail.innerHTML = `<b>三年后的现场 · ${vName}</b>
            <span>${
              out.variant === 'B' ? '草方格与沙障成片铺开，灌木成带，铁路段干净。'
                : out.variant === 'C' ? '围栏里草返青、灌木成丛，沙丘边缘还没完全固定。'
                  : '井群抽水、灌木成片枯死，沙丘舌已经压到铁路边坡。'}</span>`;
          ui.appendChild(tail);
          const done = button('提交结案', () => {
            ctx.done({
              score: scoreOf(out.axes),
              label: `三年后场景 · ${vName}`,
              detail: `生态 ${Math.round(out.axes[0].value)} / 经济 ${Math.round(out.axes[1].value)} / 民生 ${Math.round(out.axes[2].value)} / 韧性 ${Math.round(out.axes[3].value)}。`,
            });
          }, 'primary');
          done.style.marginTop = '10px';
          ui.appendChild(done);
          ctx.say(out.variant === 'D'
            ? '代价兑现了。风不跟谁商量。'
            : '三年下来站住了。沙坡头能站住，就是本事。');
        }
        ctx.say('往后三年，风一年比一年急。');
        return () => {};
      },
    },
  ],

  grade(state) {
    const s = state.stages;
    const out = state.outcome || resolve(state);
    const total = scoreOf(out.axes);
    const fw = state.stageData?.fieldwork || { high: 0, mid: 0, low: 0, cover: 0 };
    return {
      total,
      stars: starsOf(total),
      axes: out.axes,
      parts: [
        { h: '取证', s: s.fieldwork?.score ?? 0, l: s.fieldwork?.detail ?? '未完成' },
        { h: '建模', s: s.experiment?.score ?? 0, l: s.experiment?.detail ?? '未完成' },
        { h: '草方格', s: s.checkerboard?.score ?? 0, l: s.checkerboard?.detail ?? '未完成' },
        { h: '判因', s: s.cause?.score ?? 0, l: s.cause?.detail ?? '未完成' },
        { h: '施策', s: s.plan?.score ?? 0, l: s.plan?.detail ?? '未完成' },
      ],
      replay: [
        ...(state.hypothesis ? [{
          stage: '假设',
          title: { nat: '自然主导', hum: '人为主导', mix: '自然为基、人为加剧', unknown: '先不预设' }[state.hypothesis] || '未写',
          detail: `调查结束时自然侧 ${(state.assessment?.natural ?? 0).toFixed(1)} 分、人为侧 ${(state.assessment?.human ?? 0).toFixed(1)} 分。`,
          tag: '初始假设', kind: 'warn',
        }] : []),
        ...(state.decisions || []).map((d) => ({
          stage: d.stage, title: d.title, detail: d.detail, tag: d.tag, kind: d.kind,
        })),
        ...(state.clues?.notes?.length ? [{
          stage: '走访',
          title: `走访村民 ${state.clues.notes.length} 条线索`,
          detail: state.clues.notes.slice(0, 3).map((n) => `${n.npc}：${n.title}`).join('；'),
          tag: '口述证据', kind: 'good',
        }] : []),
        {
          stage: '结果',
          title: `高置信数据 ${fw.high} 条 / 中 ${fw.mid} 条 / 低 ${fw.low} 条`,
          detail: `最终现场：${{ B: '工程固沙', C: '封育恢复', D: '退化' }[out.variant] || out.variant}。`,
          tag: out.variant === 'D' ? '代价兑现' : '站住了',
          kind: out.variant === 'D' ? 'bad' : 'good',
        },
      ],
    };
  },

  review: [
    {
      q: '分析沙坡头一带荒漠化形成的自然原因。',
      a: '深居内陆，年降水量不足 200 mm 而蒸发量超过 1900 mm，气候干旱；紧邻腾格里沙漠，流动沙丘提供充足沙源；大风日数多、主风向西北，风力搬运作用强；天然植被盖度不足 15%，地表缺乏保护。这些是物质与动力基础。',
    },
    {
      q: '说明人类活动在荒漠化过程中的作用，并说明为什么不能说"人定胜天"。',
      a: '过度放牧与开垦破坏植被、扰动地表，使脆弱的沙地失去固沙屏障；灌溉机井超采地下水，导致依赖地下水的固沙植被死亡。人类活动不是起因，但显著加快进程。治理必须顺着自然规律（风向、水分）布设措施，逆着来就会像沙障布错方向一样白费。',
    },
    {
      q: '比较工程固沙、生物固沙、封育限牧三条路线的适用条件。',
      a: '工程固沙见效快、成本高，适合沙害紧迫的铁路、公路段，但必须先测准主风向；生物固沙靠植被长期固定，成本中等，强依赖地下水，灌溉配额不能超过水权；封育限牧成本最低、最慢，必须先落实载畜量与生计替代，否则会偷牧反弹。真实治理往往是先工程、再生物、后封育的组合，而不是单选题。',
    },
    {
      q: '同一份现场，为什么可以得出不同结论？如何判断哪个更可靠？',
      a: '结论的差别来自证据结构与置信度：自然侧和人为侧各采集了哪些指标、用的是不是最佳作业方式。判断可靠性看三件事——支撑数据的数量、置信度（方法是否正确）、以及结论与数据的自洽性。依据不足的结论也能提交，但会在延迟反馈中以事件形式付出代价，这是真实决策的常态。',
    },
  ],
};
