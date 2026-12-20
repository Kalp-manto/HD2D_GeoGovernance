import { h, sectionTitle, button, slider, statRow, meter } from '../ui/dom.js';
import { fieldwork } from '../game/ops.js';
import { causeStage, planStage, aftermathStage, finalGrade, clamp } from '../game/branchStages.js';
import { logDecision } from '../game/branch.js';

const smoothstep = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const riverY = (x) => 6 * Math.sin(x * 0.022) - 4;
const terrainH = (x, y) => {
  const d = Math.abs(y - riverY(x));
  return -3.2 + smoothstep(8, 30, d) * 3.4
    + 0.7 * Math.sin(x * 0.05) * Math.cos(y * 0.04) * smoothstep(8, 30, d);
};
const at = (x, y, lift = 0) => [x, y, terrainH(x, y) + lift];

const KEYS = [
  { key: 'point', name: '点源排放（COD / 氨氮 / 重金属）' },
  { key: 'nonpoint', name: '面源（总磷 / 施肥 / 退水）' },
  { key: 'flow', name: '流量与水文条件' },
  { key: 'eco', name: '水生生物与水华' },
];

const SIDES = {
  natural: ['point'],
  human: ['nonpoint'],
  name: { natural: '点源', human: '面源' },
};

const POINTS = [
  {
    id: 'p1', name: '工业园排口', tag: '排口', at: at(-40, 18, 1.2), focus: at(-40, 16.5, 0.5),
    desc: '一根混凝土圆管伸进河岸，出水呈灰白色、有刺鼻气味，下游 30 m 水面发暗。',
    sub: '点源最好查，因为它有"口"。',
    yields: {
      sample: {
        key: 'point', label: '排口水质', value: 68, unit: 'mg/L COD', tier: 'best',
        text: '采样：COD 68 mg/L、氨氮 6.4 mg/L，分别为河段Ⅲ类水质限值（20、1.0 mg/L）的 3.4 倍和 6.4 倍。排口执行的是排放标准，这里用水质限值对比，是为了判断它对下游水体的影响。',
        why: '排口浓度是点源最直接的证据；浓度乘以流量才是负荷。',
      },
      instrument: {
        key: 'flow', label: '排口流量', value: 0.32, unit: 'm³/s', tier: 'ok',
        text: '流速仪实测：排口流量 0.32 m³/s，日排放约 2.8 万 m³。',
        why: '流量决定污染负荷，光看浓度不够。',
      },
      trench: {
        key: 'point', label: '底泥重金属', value: 1.9, unit: '倍背景值', tier: 'ok',
        text: '底泥取样：铜、锌含量为背景值的 1.9 倍，镉 1.4 倍，说明排放已持续多年。',
        why: '底泥是"历史账本"，能证明长期排放。',
      },
    },
  },
  {
    id: 'p2', name: '上游对照断面', tag: '对照', at: at(-70, 20, 1.2), focus: at(-70, 18, 0.4),
    desc: '工业园上游 2 km，河水清澈见底，河床有卵石，岸边水草丰茂。',
    sub: '没有对照，就没有"变差"这件事。',
    yields: {
      instrument: {
        key: 'flow', label: '流量与流速', value: 12.4, unit: 'm³/s', tier: 'best',
        text: '断面测流：流量 12.4 m³/s，平均流速 0.6 m/s，枯水期占全年 7 个月。',
        why: '枯水期流量小，同样的排污量会让浓度更高。',
      },
      sample: {
        key: 'flow', label: '上游本底水质', value: 14, unit: 'mg/L COD', tier: 'ok',
        text: '本底 COD 14 mg/L、总磷 0.06 mg/L，达到Ⅱ类水标准。',
        why: '本底干净，下游超标就不是"天然背景"造成的。',
      },
      quadrat: {
        key: 'eco', label: '底栖动物', value: 18, unit: '种', tier: 'ok',
        text: '底栖动物 18 种，EPT 类群占 42%，属清洁水体指示。',
        why: '生物指标可以反推水质，作为对照基准。',
      },
    },
  },
  {
    id: 'p3', name: '灌区退水口', tag: '退水', at: at(-14, 30, 1.2), focus: at(-14, 34, 0.4),
    desc: '稻田退水渠汇入河道，水色偏绿、带土腥味，渠边有化肥袋。',
    sub: '面源没有"口"，只能顺着沟渠和水质找。',
    yields: {
      sample: {
        key: 'nonpoint', label: '退水总磷与氨氮', value: 0.35, unit: 'mg/L TP', tier: 'best',
        text: '退水采样：总磷 0.35 mg/L（超Ⅲ类 1.75 倍）、氨氮 2.1 mg/L，悬浮物偏高。',
        why: '总磷是农业面源最典型的指标。',
      },
      interview: {
        key: 'nonpoint', label: '施肥量与退水时段', value: 28, unit: 'kg/亩·年', tier: 'ok',
        text: '农技站：亩均施复合肥 28 kg，6—8 月集中追肥，退水与降雨同步。',
        why: '施肥强度与时段，决定面源污染的脉冲特征。',
      },
      quadrat: {
        key: null, label: '水稻长势', value: null, unit: '', tier: 'bad',
        text: '水稻长势良好——这只能说明施肥有效，不能说明污染来源。',
        why: '指标选错了。',
      },
    },
  },
  {
    id: 'p4', name: '村镇排口', tag: '村镇', at: at(36, 30, 1.2), focus: at(38, 27, 2.2),
    desc: '一根 PVC 管从村边直排入河，附近水面有泡沫，岸边晾着衣物。',
    sub: '生活污水的账，要问村里有多少人、有没有处理设施。',
    yields: {
      interview: {
        key: 'point', label: '生活污水量与处理率', value: 1400, unit: 't/日', tier: 'best',
        text: '镇干部：常住 2.1 万人，生活污水约 1400 t/日，管网建成但污水处理厂只试运行过 3 个月。',
        why: '生活污水直排是第二类点源，不能只盯着工业园。',
      },
      sample: {
        key: 'point', label: '排口水质', value: 52, unit: 'mg/L COD', tier: 'ok',
        text: '采样：COD 52 mg/L、氨氮 8.2 mg/L，生活污水特征明显（阴离子表面活性剂检出）。',
        why: '氨氮高、有洗涤剂，指向生活源。',
      },
    },
  },
  {
    id: 'p5', name: '取水口', tag: '取水口', at: at(20, -8, 1.4), focus: at(20, -8, -0.8),
    desc: '县城自来水取水口，泵船停在河心，取水头部有格栅，岸边竖着饮用水源保护区标志。',
    sub: '这里是所有争论的落点：下游的人要喝水。',
    yields: {
      sample: {
        key: 'point', label: '取水口水质', value: 44, unit: 'mg/L COD', tier: 'ok',
        text: '取水口：COD 44 mg/L（Ⅲ类限值 20）、氨氮 4.1 mg/L，已不适合作为饮用水源。',
        why: '取水口超标，说明污染已经影响到民生底线。',
      },
      instrument: {
        key: 'flow', label: '断面流量与稀释能力', value: 9.8, unit: 'm³/s', tier: 'ok',
        text: '枯水期流量 9.8 m³/s，稀释比不足 1:3，污染物难以自然降解。',
        why: '枯水期稀释能力弱，是污染加重的自然条件。',
      },
    },
  },
  {
    id: 'p6', name: '河心断面', tag: '河心', at: at(0, 0, 1.2), focus: at(0, 0, -2.3),
    desc: '河心水面漂着零星水葫芦，水色发绿，透明度不足 30 cm。',
    sub: '水华是结果，但它能告诉你营养盐从哪来。',
    yields: {
      instrument: {
        key: 'flow', label: '溶解氧与水温', value: 3.2, unit: 'mg/L DO', tier: 'best',
        text: '多参数仪：溶解氧 3.2 mg/L（饱和值 42%），水温 28℃，pH 8.6。',
        why: '低氧 + 高温 + 高 pH，是藻类暴发的典型条件。',
      },
      sample: {
        key: 'eco', label: '叶绿素 a', value: 38, unit: 'μg/L', tier: 'ok',
        text: '叶绿素 a 38 μg/L，已达富营养化水平；总氮 2.6 mg/L。',
        why: '藻类暴发需要氮磷，说明营养盐输入过量。',
      },
    },
  },
  {
    id: 'p7', name: '河口湿地', tag: '湿地', at: at(58, 12, 1.2), focus: at(62, 16, 0.6),
    desc: '一片人工湿地，芦苇长势好，但进水口附近水体仍发绿，底泥发黑。',
    sub: '湿地在拦，但它拦得住多少？',
    yields: {
      quadrat: {
        key: 'eco', label: '底栖动物与自净能力', value: 7, unit: '种', tier: 'best',
        text: '底栖调查：仅 7 种，以耐污的摇蚊幼虫为主；湿地进水 COD 38、出水 31，去除率不足 20%。',
        why: '湿地已接近饱和，单靠它兜不住上游来水。',
      },
      remote: {
        key: 'eco', label: '水华面积', value: 12, unit: '%', tier: 'ok',
        text: '影像解译：河段水华面积占比 12%，集中在缓流段与湿地入口。',
        why: '水华分布与流速、营养盐输入位置吻合。',
      },
    },
  },
];

const CAUSES = [
  {
    id: 'A', name: '点源 + 面源复合',
    brief: '工业与生活污水是主要负荷，农业退水在汛期叠加，两者共同把指标顶上去。',
    open: '三条路线都可选，必须两头一起抓',
    need: (a) => {
      const miss = [];
      if (a.natural < 1.5) miss.push('点源证据（排口水质、流量、底泥）');
      if (a.human < 1) miss.push('面源证据（退水总磷、施肥量）');
      return miss;
    },
  },
  {
    id: 'B', name: '工业点源为主',
    brief: '认为只要把园区排口管住，水质就能恢复。',
    open: '只走工业提标，汛期仍会反弹',
    need: (a) => {
      const miss = [];
      if (a.natural < 2) miss.push('点源证据（排口浓度、流量）');
      if (a.human >= 1) miss.push('已经测到面源数据，与"面源可忽略"对不上');
      return miss;
    },
  },
  {
    id: 'C', name: '农业面源为主',
    brief: '认为化肥退水才是主因，工业园只是背锅。',
    open: '只走面源拦截，枯水期仍超标',
    need: (a) => {
      const miss = [];
      if (a.human < 2) miss.push('面源证据（退水总磷、化肥用量）');
      if (a.natural >= 1) miss.push('已经测到点源数据，与"点源可忽略"对不上');
      return miss;
    },
  },
];

const ROUTES = [
  {
    id: 'I', name: '工业提标 + 中水回用', cost: 60, speed: '2 年',
    body: '园区提标改造、在线监测、中水回用于生产，压掉点源负荷。',
    side: '成本高；没有实测排放数据，提标容易提到"纸面"上。',
    variant: 'B',
  },
  {
    id: 'II', name: '面源拦截（生态沟渠 + 湿地）', cost: 45, speed: '2–3 年',
    body: '生态沟渠、缓冲带、湿地扩容，拦住氮磷。',
    side: '占地多；没测退水浓度，湿地规模会算错。',
    variant: 'C',
  },
  {
    id: 'III', name: '河道内修复（曝气 + 清淤）', cost: 30, speed: '1 年',
    body: '曝气增氧、清淤、投放水生植物，先救急。',
    side: '治标不治本，排口不停就很快反弹。',
    variant: 'C',
  },
  {
    id: 'IV', name: '维持现状（不投入）', cost: 0, speed: '—',
    body: '调查时段用尽，暂不实施工程。',
    side: '水质继续恶化，取水口被迫改址。',
    variant: 'D',
  },
];

const has = (state, key) => (state.ledger?.records || []).some((r) => r.key === key && r.tier !== 'bad');

function resolve(state) {
  const a = state.assessment || { natural: 0, human: 0 };
  const cause = state.cause || { id: 'A', grounded: false };
  const route = state.route || { id: 'IV', cost: 0 };
  const mon = state.quota ?? 0;
  const events = [];
  const base = {
    I: { eco: 74, econ: 52, live: 70, risk: 70 },
    II: { eco: 68, econ: 68, live: 66, risk: 62 },
    III: { eco: 54, econ: 62, live: 58, risk: 40 },
    IV: { eco: 22, econ: 76, live: 36, risk: 20 },
  }[route.id] || { eco: 40, econ: 60, live: 50, risk: 40 };
  let variant = route.variant || 'B';
  const b = { ...base };

  if (!cause.grounded) {
    events.push({ y: 2, kind: 'warn', title: '第 2 年 · 措施与成因错配', text: '结论缺支撑，治理打偏，钱花了但指标没下来。' });
    b.risk -= 12;
  }
  if (cause.id === 'B') {
    events.push({ y: 2, kind: 'bad', title: '第 2 年 · 汛期水质反弹', text: '只控工业，6—8 月一场雨把农田退水全冲进河，总磷又回到 0.3 mg/L。' });
    b.eco -= 10;
    if (route.id === 'III') variant = 'D';
  }
  if (cause.id === 'C') {
    events.push({ y: 3, kind: 'bad', title: '第 3 年 · 枯水期毒性超标', text: '只拦面源，枯水期工业排口浓度被稀释不足，氨氮冲到 6 mg/L，取水口被迫停水。' });
    b.eco -= 10;
    if (route.id === 'III') variant = 'D';
  }

  if (route.id === 'I' && !has(state, 'point')) {
    events.push({ y: 2, kind: 'bad', title: '第 2 年 · 提标只提到纸上', text: '没实测排口浓度与流量，在线监测装在了清水管上，偷排照旧。' });
    variant = 'D';
  }
  if (route.id === 'II' && !has(state, 'nonpoint')) {
    events.push({ y: 2, kind: 'bad', title: '第 2 年 · 湿地规模不足', text: '没测退水总磷，湿地面积按低值设计，进水负荷超设计值 1.8 倍，去除率不到 20%。' });
    variant = 'D';
  }
  if (route.id === 'III') {
    if (a.natural >= 1.5 && a.human >= 1) {
      events.push({ y: 3, kind: 'bad', title: '第 3 年 · 曝气一停就反弹', text: '河里治了两年，排口一天没停，溶解氧一停曝气就掉回 2 mg/L，水华重新暴发。' });
      variant = 'D';
    }
  }
  if (route.id === 'IV') {
    events.push({ y: 1, kind: 'bad', title: '第 1 年 · 没有工程进场', text: '调查用尽了全部作业时段。第 3 年取水口 COD 升到 58 mg/L，县城被迫切换备用水源。' });
  }

  if (mon < 40) {
    events.push({ y: 2, kind: 'bad', title: '第 2 年 · 夜间偷排', text: '在线监测覆盖率只有 ' + mon + '%，园区在夜间绕过监测管偷排，治了等于没治。' });
    variant = 'D';
  } else if (mon >= 80) {
    events.push({ y: 1, kind: 'good', title: '第 1 年 · 监测到位', text: '监测覆盖率达到 ' + mon + '%，偷排被抓现行，治理措施才真正落到排口上。' });
    b.risk += 5;
  }
  events.push({ y: 2, kind: 'warn', title: '第 2 年 · 汛期面源脉冲', text: '首场大雨把整个汛期的化肥退水一次带进河道，总磷瞬时超标 3 倍。' });
  events.push({ y: 3, kind: 'warn', title: '第 3 年 · 连续高温', text: '7 月连续 12 天 35℃ 以上，藻类暴发风险陡增，溶解氧被压到 3 mg/L 以下。' });

  const axes = [
    { key: 'eco', name: '生态效益', value: clamp(b.eco + (variant === 'D' ? -14 : 6)) },
    { key: 'econ', name: '经济可行', value: clamp(b.econ - (mon >= 80 ? 8 : 0)) },
    { key: 'live', name: '民生收益', value: clamp(b.live) },
    { key: 'risk', name: '风险韧性', value: clamp(b.risk + (variant === 'D' ? -16 : 4)) },
  ];
  return { variant, events: events.sort((x, y) => x.y - y.y), axes, cost: route.cost };
}

const stages = [
  {
    key: 'fieldwork',
    name: '作业取证',
    brief: '本次只有 6 个作业时段。水会流动，同一条河上下游差别巨大——对照断面不能省。',
    mount(ctx) {
      return fieldwork(ctx, {
        title: '河段调查作业台',
        intro: '队里只批到六个作业时段。水会走，上游和下游说的不是一回事——先定查哪一段。',
        points: POINTS,
        keys: KEYS,
        slots: 6,
        minOps: 4,
        hypotheses: [
          { id: 'point', label: '我怀疑：工业与生活点源为主' },
          { id: 'nonpoint', label: '我怀疑：农业面源为主' },
          { id: 'mix', label: '我怀疑：点源 + 面源复合' },
          { id: 'unknown', label: '还不确定，先采数据' },
        ],
        say: '上游干净、下游发绿，中间一定有人往里排东西。先决定查哪一段。',
      });
    },
  },
  {
    key: 'model',
    name: '断面推演',
    brief: '用实测数据调减排比例，把取水口的 COD 压到 40 mg/L 以下。',
    mount(ctx) {
      const { ui, state } = ctx;
      const ledger = state.ledger || { records: [] };
      const pRec = ledger.records.filter((r) => r.key === 'point' && r.unit.includes('COD'))[0];
      const nRec = ledger.records.filter((r) => r.key === 'nonpoint')[0];
      const P0 = pRec ? pRec.value : 68;
      const N0 = nRec ? nRec.value : 0.35;
      let redI = 0;
      let redN = 0;

      ui.appendChild(sectionTitle('取水口断面推演'));
      ui.appendChild(h('div', 'hint',
        `模型输入：排口 COD 取 ${pRec ? `${P0} mg/L（${pRec.pointName}实测）` : '经验值 68 mg/L（未实测，±45%）'}；`
        + `退水总磷取 ${nRec ? `${N0} mg/L（实测）` : '经验值 0.35 mg/L（未实测）'}。`));

      const cRow = statRow('取水口 COD', '—');
      const nRow = statRow('取水口总磷', '—');
      ui.append(cRow, nRow);
      const m = meter({ value: 0, target: 40 });
      ui.appendChild(m);

      ui.appendChild(slider({
        label: '工业与生活点源减排率', min: 0, max: 90, step: 1, value: 0, unit: '%',
        onInput: (v) => { redI = v; calc(); },
      }));
      ui.appendChild(slider({
        label: '农业面源拦截率', min: 0, max: 70, step: 1, value: 0, unit: '%',
        onInput: (v) => { redN = v; calc(); },
      }));

      const note = h('div', 'hint', '');
      ui.appendChild(note);
      const submit = button('提交推演结论', () => {
        const cod = 14 + P0 * 0.6 * (1 - redI / 100);
        const tp = 0.08 + N0 * 0.8 * (1 - redN / 100);
        if (cod > 40) return ctx.toast('取水口 COD 还没压到 40 以下', 'bad');
        state.stageData = state.stageData || {};
        state.stageData.model = { cod, tp, redI, redN };
        logDecision(state, {
          stage: '推演', title: `点源减排 ${redI}% / 面源拦截 ${redN}%`,
          detail: `取水口 COD 降到 ${cod.toFixed(0)} mg/L、总磷 ${tp.toFixed(2)} mg/L。${pRec && nRec ? '输入来自实测。' : '部分输入沿用经验值，结论置信度偏低。'}`,
          tag: pRec && nRec ? '数据驱动' : '含经验值', kind: pRec && nRec ? 'good' : 'warn',
        });
        ctx.done({
          score: pRec && nRec ? 94 : 70,
          label: '推演达标',
          detail: `COD ${cod.toFixed(0)} mg/L、总磷 ${tp.toFixed(2)} mg/L（目标 COD ≤ 40）。`,
        });
      }, 'primary');
      submit.disabled = true;
      submit.style.marginTop = '10px';
      ui.appendChild(submit);

      function calc() {
        const cod = 14 + P0 * 0.6 * (1 - redI / 100);
        const tp = 0.08 + N0 * 0.8 * (1 - redN / 100);
        cRow.set(cod.toFixed(0) + ' mg/L', cod <= 40 ? 'good' : 'bad');
        nRow.set(tp.toFixed(2) + ' mg/L', tp <= 0.2 ? 'good' : 'bad');
        m.set(cod, cod <= 40 ? '' : 'warn');
        submit.disabled = cod > 40;
        note.innerHTML = cod <= 40
          ? '<span class="good">取水口达标。</span>可减排能不能落地，还得看后面走哪条路。'
          : '点源减排不够，COD 仍然超标。面源拦得再狠，也压不住排口。';
      }
      calc();
      ctx.say('模型能算出"要减多少"，但算不出"谁去减"——那是下一步的事。');
      return () => {};
    },
  },
  causeStage({
    brief: '点源和面源哪个更重？两组证据摆在一起，结论要经得起枯水期与汛期的双重检验。',
    sides: SIDES,
    causes: CAUSES,
    say: '上游本底干净，下游超标——中间至少两个排污口，别只抓一个。',
  }),
  planStage({
    brief: '点源、面源、河道内修复，三条路治的是三个不同的东西。',
    routes: ROUTES,
    quota: {
      label: '在线监测覆盖率', min: 0, max: 100, unit: '%', default: 0, target: 80,
      sliderLabel: '园区在线监测覆盖率（低于 40% 会被偷排）',
      danger: (v) => v < 40,
    },
    coupling(r, state) {
      const tips = [];
      if (r.id === 'I' && !has(state, 'point')) tips.push({ kind: 'bad', text: '没实测排口浓度与流量，提标容易停在纸面。' });
      if (r.id === 'II' && !has(state, 'nonpoint')) tips.push({ kind: 'bad', text: '没测退水总磷，湿地规模会算错。' });
      if (r.id === 'III' && (state.assessment?.natural ?? 0) >= 1.5 && (state.assessment?.human ?? 0) >= 1) {
        tips.push({ kind: 'bad', text: '点源面源都还在，河道内修复只能治标，会反弹。' });
      }
      if (state.quota < 40) tips.push({ kind: 'bad', text: `监测覆盖率只有 ${state.quota}%，夜间偷排抓不到。` });
      if (r.id === 'IV') tips.push({ kind: 'bad', text: '不投入，取水口只能改址。' });
      return tips;
    },
    say: '管住排口、拦住退水、再给河道做急救——顺序错了，钱就白花。',
  }),
  aftermathStage({
    title: '三年回响',
    sceneTitle: '三年后的河段',
    variantName: { B: '点源管控', C: '面源拦截', D: '水质恶化' },
    resolve,
    sceneText: (v) => (v === 'B'
      ? '排口清了，河水能见度提高，取水口恢复取水，岸边立起在线监测站。'
      : v === 'C' ? '生态沟渠与湿地成网，退水被拦在田里，河面水华明显减少。'
        : '水面重新发绿、漂着水葫芦，取水口停用，河岸一片死寂。'),
    say: (out) => (out.variant === 'D' ? '水又绿了。回看是哪一头的负荷没算进去。' : '水清了一些，但汛期和高温年还会来。'),
  }),
];

export default {
  id: 4,
  key: 'river',
  title: '河的体检',
  region: '湘江中游 · 工业—农业混合河段',
  problem: '水污染（点源 + 面源）',
  thumb: '/art/scene/thumb_river.png',
  brief: '上游工业园、中游灌区、下游取水口。调查队只批到六个时段：先查哪一段，得自己拿主意。',

  slots: 6,
  fieldwork: { points: POINTS, keys: KEYS },

  scene: {
    model: '/models/level4.glb',
    sky: '/art/scene/sky_river.png',
    skyTint: 0xe2ecda,
    fog: 0xd9e2cf,
    fogNear: 110,
    fogFar: 380,
    camera: { radius: 140, phi: 0.52, theta: -0.20, target: [20, 0, 12] },
    tiltShift: 0.6,
    light: {
      sun: 0xfff2d8, sunIntensity: 3.1, dir: [-70, 95, 55],
      ambient: 0xc0d4de, hemiIntensity: 1.3, fill: 0x9ec0d4,
    },
    npc: {
      sprite: 'crew_stand', at: at(20, -4), size: 3.0, name: '驻地调查员·虎子',
      lines: ['水面看着清，你说就真的干净吗嘎嗷？', '上游下游各取一次，是不是才说得上话嘎嗷？', '河边的芦苇总先知道水质变了，你信不信嘎嗷？'],
    },
    villagersVillageOnly: true,
    villagers: [
      { npcId: 'agri', sprite: 'npc_l4_agri', at: at(-20, 34, 0.3), size: 3.0 },
      { npcId: 'cadre', sprite: 'npc_l4_cadre', at: at(42, 38, 0.3), size: 3.0 },
      { npcId: 'fisher', sprite: 'npc_l4_fisher', at: at(58, 22), size: 3.0 },
    ],
    props: [
      ...[[36, 30, 0.64], [46, 24, -0.21], [32, 20, -0.77]].map(([x, y, z], i) => ({
        model: '/models/kit/house_river.glb', fallbackSprite: 'house',
        at: [x, y, z], scale: 0.84, replacePrefixes: [`h4_${i}`, `hr4_${i}`],
      })),
      { model: '/models/kit/tree_poplar.glb', fallbackSprite: 'poplar', at: at(-18, 26), scale: 1.05 },
      { model: '/models/kit/tree_poplar.glb', fallbackSprite: 'poplar', at: at(-4, 26), scale: 0.98 },
      { model: '/models/kit/tree_poplar.glb', fallbackSprite: 'poplar', at: at(10, 26), scale: 1.02 },
      { model: '/models/kit/house_river.glb', fallbackSprite: 'house', at: at(52, 40), scale: 0.74 },
      { sprite: 'factory', at: at(-64, 36), size: 9.0 },
      { sprite: 'sheep', at: at(22, 48), size: 2.6, variant: 'A' },
      { sprite: 'hyacinth', at: at(-42, riverY(-42)), size: 2.4, shadow: false, variant: 'A' },
      { sprite: 'hyacinth', at: at(-34, riverY(-34) + 2), size: 2.2, shadow: false, variant: 'A' },
      { sprite: 'hyacinth', at: at(30, riverY(30) - 1.5), size: 2.2, shadow: false, variant: 'A' },
      { sprite: 'pipe', at: at(-40, 14), size: 3.2, variant: 'A' },
      { sprite: 'inst_tripod', at: at(20, -6), size: 2.6, variant: 'B' },
      { sprite: 'weather_tower', at: at(34, 30), size: 3.4, variant: 'B' },
      { sprite: 'reed', at: at(-30, riverY(-30) + 8.5), size: 2.8, sway: 0.04, variant: 'C' },
      { sprite: 'reed', at: at(-6, riverY(-6) + 8.5), size: 2.6, sway: 0.04, variant: 'C' },
      { sprite: 'grass_recover', at: at(-14, 26), size: 2.0, variant: 'C' },
      { sprite: 'grass_recover', at: at(8, 32), size: 1.9, variant: 'C' },
      { sprite: 'hyacinth', at: at(-42, riverY(-42)), size: 3.2, shadow: false, variant: 'D' },
      { sprite: 'hyacinth', at: at(-30, riverY(-30) + 1.5), size: 3.0, shadow: false, variant: 'D' },
      { sprite: 'hyacinth', at: at(-18, riverY(-18) - 1), size: 2.8, shadow: false, variant: 'D' },
      { sprite: 'hyacinth', at: at(30, riverY(30) - 1.5), size: 3.0, shadow: false, variant: 'D' },
      { sprite: 'hyacinth', at: at(44, riverY(44) + 1), size: 2.8, shadow: false, variant: 'D' },
      { sprite: 'reed', at: at(52, riverY(52) - 8.5), size: 2.6, sway: 0.04 },
    ],
  },

  entries: [
    {
      id: 'village-entry', level: 4, at: [46, 24], lift: 6.6,
      label: '进村', sub: '湘江边的村子', icon: '/art/book/nature/hb_nat_tab_field.png',
      hub: 'village', target: 'village4', visibleWhen: { stages: '*' }, bob: 3,
    },
  ],

  stages,

  grade(state) {
    return finalGrade(state, {
      resolve,
      parts: [
        { h: '取证', key: 'fieldwork' },
        { h: '推演', key: 'model' },
        { h: '判因', key: 'cause' },
        { h: '施策', key: 'plan' },
      ],
      hypoName: { point: '点源为主', nonpoint: '面源为主', mix: '点源+面源复合', unknown: '先不预设' },
      variantName: { B: '点源管控', C: '面源拦截', D: '水质恶化' },
      resultLabel: (o) => (o.variant === 'D' ? '水质恶化' : '水质改善'),
    });
  },

  review: [
    {
      q: '比较点源污染与面源污染的特点。',
      a: '点源有固定排口，浓度高、可监测、可追责，如工业与生活污水；面源无固定排口，随降雨与灌溉退水脉冲式进入，浓度低但总量大、范围广，如化肥农药流失。治理上点源靠提标与在线监测，面源靠沟渠湿地拦截与施肥调控。',
    },
    {
      q: '为什么"只治工业"或"只治农业"都不够？',
      a: '两类污染在水体中是叠加的：枯水期流量小，点源浓度主导；汛期面源脉冲式输入，总磷骤升。只治一头，另一头仍在，指标会在不同季节反复超标。案例中只控工业，汛期总磷反弹；只拦面源，枯水期氨氮超标。',
    },
    {
      q: '分析水文条件对水质的影响。',
      a: '流量决定稀释与自净能力：枯水期流量不足常年一半，同样排污量浓度更高；流速慢的缓流段易形成水华；高温低溶解氧进一步加剧富营养化。因此同一排口在不同水期的影响完全不同，治理方案必须按最不利水期校核。',
    },
    {
      q: '在线监测覆盖率为什么是治理成败的关键变量？',
      a: '排污是隐蔽行为，没有监测就没有证据，提标改造容易停留在纸面。覆盖率低时，企业夜间绕过监测管偷排，前面的工程投入全部失效；覆盖率高时，偷排被抓现行，治理措施才真正落到排口。监管能力本身就是治理方案的一部分。',
    },
  ],
};
