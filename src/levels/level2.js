import { h, sectionTitle, button, modal, slider } from '../ui/dom.js';
import { fieldwork } from '../game/ops.js';
import { causeStage, planStage, aftermathStage, finalGrade, clamp } from '../game/branchStages.js';
import { logDecision } from '../game/branch.js';
import { hasReceipt } from '../game/longline.js';
import { mountClay } from '../games/clayVoxel.js';
import { mountSunflowerRace } from '../games/sunflowerRace.js';

const terrainH = (x, y) => -0.4 + 0.5 * Math.sin(x * 0.03) * Math.cos(y * 0.025);
const at = (x, y, lift = 0) => [x, y, terrainH(x, y) + lift];

const KEYS = [
  { key: 'salt', name: '土壤含盐量' },
  { key: 'gw', name: '地下水位埋深' },
  { key: 'texture', name: '土体构型与夹层' },
  { key: 'parent', name: '母质含盐量' },
  { key: 'evap', name: '蒸发与盐斑面积' },
  { key: 'irrig', name: '灌溉定额' },
  { key: 'drain', name: '排水条件' },
  { key: 'leak', name: '渠道渗漏' },
];

const SIDES = {
  natural: ['gw', 'texture', 'parent', 'evap'],
  human: ['irrig', 'drain', 'leak'],
  name: { natural: '自然背景', human: '人为诱发' },
};

const POINTS = [
  {
    id: 'p1', name: '田块中心', tag: '田块', at: at(0, 0, 0.6), focus: at(4, 2, 0.62),
    desc: '麦苗出苗不齐，地表一层白色盐霜，脚踩有硬壳，土表板结。',
    sub: '同样的水肥，为什么中间这块最白？',
    yields: {
      sample: {
        key: 'salt', label: '0–20 cm 含盐量', value: 0.62, unit: '%', tier: 'best',
        text: '五点混合样：0–20 cm 含盐量 0.62%，是正常田块的 3 倍；盐分以硫酸盐—氯化物为主。',
        why: '表层积盐是结果，还要看盐从哪一层来。',
      },
      trench: {
        key: 'texture', label: '土体构型', value: 1.4, unit: 'm', tier: 'ok',
        text: '剖面：0–1.4 m 为壤土，1.4 m 以下出现黏土夹层，透水性骤降。',
        why: '黏土夹层托住上行水，盐分容易在表层富集。',
      },
      quadrat: {
        key: null, label: '出苗率', value: null, unit: '', tier: 'bad',
        text: '出苗率 54%，只能说明减产，无法说明盐从哪来。',
        why: '出苗率是后果指标，对判因帮助有限。',
      },
    },
  },
  {
    id: 'p2', name: '田埂', tag: '田埂', at: at(12, 10, 0.6), focus: at(12.5, 10.5, 0.85),
    desc: '田埂高出田面 30 cm，埂坡上盐霜更厚，土块掰开可见白色盐晶。',
    sub: '蒸发最强烈的位置，往往最能说明问题。',
    yields: {
      trench: {
        key: 'parent', label: '母质含盐量', value: 0.18, unit: '%', tier: 'best',
        text: '挖到 2 m 见砂层：母质含盐量 0.18%，属低盐母质，本身不足以形成现在的盐斑。',
        why: '母质不咸，说明盐是后天随水搬上来的——次生盐碱化。',
      },
      sample: {
        key: 'salt', label: '埂坡盐结皮含盐量', value: 1.35, unit: '%', tier: 'ok',
        text: '盐结皮厚 1–2 cm，含盐量 1.35%，明显高于田面。',
        why: '蒸发面越强积盐越重，符合次生盐渍化规律。',
      },
    },
  },
  {
    id: 'p3', name: '排水沟', tag: '排水沟', at: at(52, 0, 0.8), focus: at(52, 0, -0.9),
    desc: '一条南北向土沟，沟底有水但流动缓慢，沟壁长满碱蓬。',
    sub: '排水沟是灌区的"下水道"，它通不通决定盐能不能走。',
    yields: {
      trench: {
        key: 'drain', label: '沟深与沟内水位', value: 0.8, unit: 'm', tier: 'best',
        text: '沟深仅 0.8 m，沟内水位距沟底 0.15 m，下游 3 km 处被农田挤占断头。',
        why: '沟太浅且不通，盐分排不出去，只能留在田里。',
      },
      instrument: {
        key: 'gw', label: '沟边地下水位', value: 1.1, unit: 'm', tier: 'ok',
        text: '沟边观测井：地下水位埋深 1.1 m，处于强烈蒸发影响的临界深度以内。',
        why: '水位埋深小于 1.5 m，毛管水可以直达地表。',
      },
    },
  },
  {
    id: 'p4', name: '引黄渠首', tag: '渠首', at: at(-58, -40, 1.0), focus: at(-58, -43, 0.3),
    desc: '引黄闸前水面宽阔，渠道两侧渗湿明显，闸后量水堰记录着每天的引水量。',
    sub: '大水漫灌的账，只能从用水记录里查。',
    yields: {
      interview: {
        key: 'irrig', label: '亩均灌溉定额', value: 780, unit: 'm³/亩', tier: 'best',
        text: '灌区台账：亩均引水 780 m³，比定额 420 m³ 高出近一倍；仍按亩收费、不计量到户。',
        why: '大水漫灌抬高地下水位，是次生盐碱化最直接的人为原因。',
      },
      instrument: {
        key: 'leak', label: '渠道渗漏量', value: 28, unit: '%', tier: 'ok',
        text: '渠首渠尾流量对比：输水损失约 28%，土渠未衬砌段渗漏最严重。',
        why: '渗漏补给地下水，同样抬高水位。',
      },
    },
  },
  {
    id: 'p5', name: '机井', tag: '机井', at: at(-30, 20, 0.9), focus: at(-30, 20, 1.0),
    desc: '一眼灌溉机井，井口有量水表，井房墙上贴着地下水埋深观测表。',
    sub: '地下水位是盐碱化的"水位线"，必须实测。',
    yields: {
      instrument: {
        key: 'gw', label: '地下水埋深', value: 1.2, unit: 'm', tier: 'best',
        text: '实测静水位埋深 1.2 m；近十年长期在 1.0–1.5 m 之间波动，雨季更浅。',
        why: '埋深小于临界深度 1.8 m，盐分必然随毛管水上升到表层。',
      },
      sample: {
        key: 'salt', label: '地下水矿化度', value: 2.6, unit: 'g/L', tier: 'ok',
        text: '水样矿化度 2.6 g/L，属微咸水，灌溉后盐分留在土中。',
        why: '用微咸水灌溉会持续输入盐分。',
      },
    },
  },
  {
    id: 'p6', name: '村口', tag: '村口', at: at(70, 34, 0.8), focus: at(70, 34, 2.0),
    desc: '村口小卖部门前坐着几位农户，远处田块白一块绿一块。',
    sub: '种了多少年、浇了多少水、排到哪儿去，只有农户说得清。',
    yields: {
      interview: {
        key: 'drain', label: '排水与土地经营', value: 2, unit: '处', tier: 'ok',
        text: '农户说：排水沟两年没清淤，2 处被填平种地；年轻人都外出，没人愿意出工清沟。',
        why: '排水系统无人维护，是制度性的人为因素。',
      },
      remote: {
        key: 'evap', label: '盐斑面积变化', value: 23, unit: '%', tier: 'ok',
        text: '两期影像：明显盐斑面积占比由 11% 扩大到 23%，扩大区集中在地势低洼处。',
        why: '盐斑扩张与低洼、排水不畅的位置高度吻合。',
      },
    },
  },
];

const CAUSES = [
  {
    id: 'A', name: '次生盐碱化（人为诱发）',
    brief: '气候干旱是背景，大水漫灌 + 排水不畅抬高了地下水位，盐分被带到地表。',
    open: '三条路线都可选，排水与节水是主线',
    need: (a) => {
      const miss = [];
      if (a.human < 2) miss.push('人为侧证据（灌溉定额、排水条件、渗漏）');
      if (a.natural < 1.5) miss.push('自然侧证据（水位、土体构型、母质）');
      return miss;
    },
  },
  {
    id: 'B', name: '原生盐渍化（自然主导）',
    brief: '认为盐来自母质与地下水，人类灌溉只是次要因素。',
    open: '只走封育与耐盐作物，不改排水',
    need: (a) => {
      const miss = [];
      if (a.natural < 2.5) miss.push('自然侧证据（水位、母质含盐）');
      if (a.human >= 1) miss.push('已经测到灌溉与排水的问题，与"人为只是次要"对不上');
      return miss;
    },
  },
  {
    id: 'C', name: '海水入侵',
    brief: '怀疑是海水沿河道入侵补给地下水。',
    open: '本区无海岸线，结论必然立不住',
    need: () => ['本区距海 600 km 以上，任何作业都测不到海水入侵的证据'],
  },
];

const ROUTES = [
  {
    id: 'I', name: '排水洗盐（工程为主）', cost: 60, speed: '1–2 年',
    body: '加深加密排水沟 + 引淡水洗盐 + 健全排水出路。',
    side: '成本高；排水必须有承泄区，否则把盐搬到下游。',
    variant: 'B',
  },
  {
    id: 'II', name: '节水控盐（管理为主）', cost: 40, speed: '2–3 年',
    body: '控灌定额 + 秸秆覆盖 + 耐盐作物，先止住水位上升。',
    side: '见效慢；定额定不准就会既费水又压不住盐。',
    variant: 'C',
  },
  {
    id: 'III', name: '井渠双灌（抽咸补淡）', cost: 45, speed: '2 年',
    body: '打井抽咸水降低水位，配淡水灌溉压盐。',
    side: '抽水过量会引起咸水入侵，水质一旦变咸很难回头。',
    variant: 'C',
  },
  {
    id: 'IV', name: '维持现状（不投入）', cost: 0, speed: '—',
    body: '调查时段用尽，暂不实施工程。',
    side: '盐斑继续扩大，三年后大部分田块绝收。',
    variant: 'D',
  },
];

const clampV = clamp;
const has = (state, key) => (state.ledger?.records || []).some((r) => r.key === key && r.tier !== 'bad');

function resolve(state) {
  const a = state.assessment || { natural: 0, human: 0 };
  const cause = state.cause || { id: 'A', grounded: false };
  const route = state.route || { id: 'IV', cost: 0 };
  const quota = state.quota ?? 0;
  const events = [];
  const base = {
    I: { eco: 66, econ: 44, live: 62, risk: 68 },
    II: { eco: 58, econ: 72, live: 66, risk: 60 },
    III: { eco: 70, econ: 58, live: 64, risk: 54 },
    IV: { eco: 24, econ: 76, live: 40, risk: 24 },
  }[route.id] || { eco: 40, econ: 60, live: 50, risk: 40 };
  let variant = route.variant || 'B';
  const b = { ...base };

  if (!cause.grounded) {
    events.push({ y: 2, kind: 'warn', title: '第 2 年 · 措施与成因错配', text: '结论缺乏支撑，治理打在次要环节，投入产出比明显偏低。' });
    b.risk -= 12;
  }
  if (cause.id === 'B') {
    events.push({ y: 2, kind: 'bad', title: '第 2 年 · 盐随水回到地表', text: '没动排水与灌溉，只种耐盐作物：来年春灌后盐斑重新泛白，压盐等于没做。' });
    b.risk -= 10;
    if (route.id !== 'II') variant = 'D';
  }
  if (cause.id === 'C') {
    events.push({ y: 1, kind: 'bad', title: '第 1 年 · 结论立不住', text: '评审会上一句"这里没有海"就把方案退回来了，错过了春灌前的施工窗口。' });
    b.risk -= 14; b.econ -= 10;
  }

  if (route.id === 'I') {
    if (!has(state, 'drain')) {
      events.push({ y: 2, kind: 'bad', title: '第 2 年 · 排水没有出路', text: '没测排水沟的深度与去向，新沟接到断头沟上，洗盐的水又渗回田里，返盐更重。' });
      variant = 'D';
    }
    const dest = state.choice || 'wetland';
    if (dest === 'wetland' && quota > 0) {
      events.push({ y: 3, kind: 'bad', title: '第 3 年 · 盐搬到了下游', text: `洗盐水量 ${quota} 万 m³ 排入下游湿地，下游两个村出现新盐斑，跨区协调会开了三次。` });
      b.live -= 12;
    }
    if (dest === 'canal' && quota > 25) {
      events.push({ y: 2, kind: 'bad', title: '第 2 年 · 干渠超载回流', text: '干渠输水能力不足，含盐水在渠尾漫溢，又渗回灌区，洗盐等于白洗。' });
      variant = 'D';
    }
    if (dest === 'pond') {
      events.push({ y: 2, kind: 'warn', title: '第 2 年 · 蒸发池占地与盐尘', text: '蒸发池占掉 40 亩耕地，风大时盐尘吹到邻近村，居民投诉不断。' });
      b.eco -= 8;
    }
  }
  if (route.id === 'II') {
    if (!has(state, 'irrig')) {
      events.push({ y: 2, kind: 'bad', title: '第 2 年 · 定额定不下来', text: '没测实际灌溉定额，节水指标拍脑袋定，农户照旧大水漫灌，水位继续上升。' });
      variant = 'D';
    }
    if (quota < 10) {
      events.push({ y: 3, kind: 'warn', title: '第 3 年 · 压盐水量不足', text: '节水节过了头，返盐期没有足够的淡水压盐，表层含盐量回升。' });
      b.eco -= 6;
    }
  }
  if (route.id === 'III') {
    if (!has(state, 'gw')) {
      events.push({ y: 2, kind: 'bad', title: '第 2 年 · 抽水抽过头', text: '没测水位就布井，抽水量超过补给量，周边井水矿化度升到 4.1 g/L。' });
      variant = 'D';
    } else if (quota > 30) {
      events.push({ y: 2, kind: 'bad', title: '第 2 年 · 咸水入侵', text: '抽水量偏大，咸水沿含水层侵入，灌溉水变咸，越浇越盐。' });
      variant = 'D';
    }
  }
  if (route.id === 'IV') {
    events.push({ y: 1, kind: 'bad', title: '第 1 年 · 没有工程进场', text: '调查用尽了全部作业时段，工程没有落地。第 3 年盐斑占比升到 41%，三个村减产过半。' });
  }
  events.push({ y: 2, kind: 'warn', title: '第 2 年 · 春季返盐期', text: '3—4 月蒸发量是降水的 12 倍，是一年中返盐最凶的时段。' });
  events.push({ y: 3, kind: 'warn', title: '第 3 年 · 水价与配额收紧', text: '引黄水量指标压减 10%，所有靠大水压盐的方案都要重新算账。' });

  const axes = [
    { key: 'eco', name: '生态效益', value: clampV(b.eco + (variant === 'D' ? -14 : 6)) },
    { key: 'econ', name: '经济可行', value: clampV(b.econ) },
    { key: 'live', name: '民生收益', value: clampV(b.live) },
    { key: 'risk', name: '风险韧性', value: clampV(b.risk + (variant === 'D' ? -16 : 4)) },
  ];
  return { variant, events: events.sort((x, y) => x.y - y.y), axes, cost: route.cost };
}

const stages = [
  {
    key: 'fieldwork',
    name: '作业取证',
    brief: '本次只有 6 个作业时段。盐看不见，只能靠取样、挖剖面、测水位、查台账——每一件工具都对应一层证据。',
    mount(ctx) {
      return fieldwork(ctx, {
        title: '灌区调查作业台',
        intro: '队里只批到六个作业时段。盐藏在土里，也藏在账上——下哪一手，看着办。',
        points: POINTS,
        keys: KEYS,
        slots: 6,
        minOps: 4,
        hypotheses: [
          { id: 'sec', label: '我怀疑：次生盐碱化（灌溉与排水出了问题）' },
          { id: 'pri', label: '我怀疑：原生盐渍（母质与地下水本来就咸）' },
          { id: 'sea', label: '我怀疑：海水入侵' },
          { id: 'unknown', label: '还不确定，先采数据' },
        ],
        say: '这片田的白色不是雪，是盐。先弄清楚盐是从哪一层爬上来的。',
      });
    },
  },
  {
    key: 'profile',
    name: '剖面复原',
    brief: '把打乱的土壤剖面复原，看看盐分是怎么从潜水层爬到地表的。',
    mount(ctx) {
      const { ui, state } = ctx;
      const LAYERS = [
        { id: 'crust', name: '盐结皮', desc: '白色盐霜，厚 1–2 cm' },
        { id: 'topsoil', name: '表土（耕作层）', desc: '盐斑密布，含盐 0.6%' },
        { id: 'subsoil', name: '心土', desc: '结构紧实，含少量盐分' },
        { id: 'capillary', name: '毛管水上升带', desc: '盐随水上升的通道' },
        { id: 'aquifer', name: '潜水含水层', desc: '埋深 1.0–1.5 m' },
        { id: 'aquitard', name: '隔水黏土层', desc: '阻隔上下水力联系' },
      ];
      const CORRECT = ['crust', 'topsoil', 'subsoil', 'capillary', 'aquifer', 'aquitard'];
      ui.appendChild(sectionTitle('土壤剖面复原'));
      ui.appendChild(h('div', 'hint', '上为地表，下为深部。按沉积的先后，把这段剖面摆回去。'));

      const area = h('div', '');
      area.style.cssText = 'display:flex;gap:8px;margin-top:8px;';
      const pool = h('div', '');
      pool.style.cssText = 'flex:1;display:flex;flex-direction:column;gap:5px;';
      const slots = h('div', '');
      slots.style.cssText = 'flex:1;display:flex;flex-direction:column;gap:5px;';
      area.append(pool, slots);
      ui.appendChild(area);
      const tip = h('div', 'hint', '');
      ui.appendChild(tip);
      const submit = button('确认剖面', () => check(), 'primary');
      submit.style.marginTop = '8px';
      ui.appendChild(submit);

      const placed = new Array(6).fill(null);
      let selected = null;
      let tries = 0;

      const thumb = (id) => `<div style="background:url('/art/scene/p_${id}.png') 0 0/100% 100%;height:20px;image-rendering:pixelated;"></div>`;

      function paint() {
        pool.innerHTML = '';
        LAYERS.forEach((l) => {
          if (placed.includes(l.id)) return;
          const c = h('div', 'card');
          c.style.cssText = 'padding:4px;flex:none;min-width:0;';
          c.innerHTML = `${thumb(l.id)}<div class="tagline" style="margin-top:2px">${l.name}</div>`;
          if (selected === l.id) c.classList.add('picked');
          c.onclick = () => { selected = l.id; paint(); };
          pool.appendChild(c);
        });
        slots.innerHTML = '';
        placed.forEach((id, i) => {
          const s = h('div', 'card');
          s.style.cssText = 'padding:4px;flex:none;min-width:0;min-height:44px;';
          if (id) {
            const l = LAYERS.find((x) => x.id === id);
            s.innerHTML = `${thumb(id)}<div class="tagline">${l.name}</div>`;
            s.classList.add('ok');
            s.onclick = () => { placed[i] = null; paint(); };
          } else {
            s.innerHTML = `<span style="opacity:.45">第 ${i + 1} 层（${i === 0 ? '地表' : i === 5 ? '深部' : '…'}）</span>`;
            s.onclick = () => {
              if (!selected) return;
              placed[i] = selected;
              selected = null;
              paint();
            };
          }
          slots.appendChild(s);
        });
        submit.disabled = placed.some((p) => !p);
        tip.textContent = placed.some((p) => !p) ? '把六层都放满后再确认。' : '剖面已摆满，可以确认。';
      }
      paint();

      function check() {
        const wrong = placed.filter((id, i) => id !== CORRECT[i]).length;
        if (wrong > 0) {
          tries += 1;
          modal({
            title: '剖面顺序不对',
            body: `<p>有 ${wrong} 层放错了位置。</p><p class="quote">盐来自最深处：先找「潜水含水层」和它下面的「隔水黏土层」。</p>`,
            actions: [{ label: '重新摆放' }],
          });
          return;
        }
        const score = Math.max(60, 98 - tries * 12);
        logDecision(state, {
          stage: '剖面', title: '复原土壤剖面',
          detail: '盐结皮 ← 表土 ← 心土 ← 毛管水上升带 ← 潜水含水层 ← 隔水黏土层，盐随毛管水上行至地表。',
          tag: '模型建立', kind: 'good',
        });
        ctx.done({
          score, label: '剖面复原正确',
          detail: `六层顺序正确，试错 ${tries} 次。毛管水上升带是盐分上行的通道。`,
        });
      }
      ctx.say('剖面顺序不是背出来的：盐是从下面上来的，所以越深越"源头"。');
      return () => {};
    },
  },
  {
    key: 'dispatch',
    name: '渠系配水',
    brief: '上游多引一勺，下游就少一勺；闸门开大，盐往下走，下游的水又咸了。三季水，看你怎么分。',
    mount(ctx) {
      const { ui, state } = ctx;
      let up = 55;
      let gate = 30;
      let season = 0;
      const maxSeason = 3;
      const w = { up: 1.25, mid: 1.45, down: 1.65 };
      const salt = { up: 42, mid: 32, down: 20 };
      const NAMES = { up: '上游田', mid: '中游田', down: '下游田' };

      ui.appendChild(sectionTitle('渠系配水 · 三季'));
      ui.appendChild(h('div', 'hint', '上游引水越大，水位抬得越高；排水闸门开大，盐随水走，但下游会接到更多咸水。三季后，三片田的盐都要压到 38 以下。'));

      const fields = h('div', 'salina-fields');
      const cards = {};
      for (const k of ['up', 'mid', 'down']) {
        const c = h('div', 'salina-card');
        c.innerHTML = `<b>${NAMES[k]}</b>
          <div class="sf-row"><span>水位埋深</span><em class="wv">—</em></div>
          <div class="sf-meter"><i class="wbar"></i></div>
          <div class="sf-row"><span>表土含盐</span><em class="sv">—</em></div>
          <div class="sf-meter salt"><i class="sbar"></i></div>
          <div class="sf-state">—</div>`;
        fields.appendChild(c);
        cards[k] = c;
      }
      ui.appendChild(fields);

      const seasonLine = h('div', 'hint', '');
      ui.appendChild(seasonLine);

      const upS = slider({
        label: '上游引水', min: 20, max: 90, step: 1, value: up, unit: '%',
        onInput: (v) => { up = v; paint(); },
      });
      const gateS = slider({
        label: '排水闸门', min: 0, max: 90, step: 1, value: gate, unit: '%',
        onInput: (v) => { gate = v; paint(); },
      });
      ui.append(upS, gateS);

      const note = h('div', 'hint', '');
      ui.appendChild(note);

      const run = button('放一季水', () => {
        if (season >= maxSeason) return;
        season += 1;
        const irr = up - 50;
        w.up = clamp(w.up - irr * 0.012 + gate * 0.010, 0.6, 3.2);
        w.mid = clamp(w.mid - irr * 0.008 + gate * 0.007, 0.6, 3.2);
        w.down = clamp(w.down - irr * 0.002 - gate * 0.004, 0.6, 3.2);
        const risk = (d) => Math.max(0, 1.8 - d) * 9;
        salt.up = clamp(salt.up + risk(w.up) - gate * 0.060, 0, 100);
        salt.mid = clamp(salt.mid + risk(w.mid) - gate * 0.055, 0, 100);
        salt.down = clamp(salt.down + risk(w.down) + gate * 0.045, 0, 100);
        paint();
        if (season >= maxSeason) finishSeason();
        else ctx.say(`第 ${season} 季过去了。水往低处走，盐往高处爬，账还在后头。`);
      }, 'primary');
      run.style.marginTop = '10px';
      ui.appendChild(run);

      const reset = button('重调三季', () => {
        up = 55; gate = 30; season = 0;
        w.up = 1.25; w.mid = 1.45; w.down = 1.65;
        salt.up = 42; salt.mid = 32; salt.down = 20;
        upS.set(up);
        gateS.set(gate);
        run.disabled = false;
        submit.style.display = 'none';
        note.textContent = '';
        paint();
      });
      reset.style.marginTop = '6px';
      reset.style.display = 'none';
      ui.appendChild(reset);

      const submit = button('把配水方案交上去', () => {
        const avg = (salt.up + salt.mid + salt.down) / 3;
        const ok = salt.up < 38 && salt.mid < 38 && salt.down < 38 && w.down >= 1.0;
        logDecision(state, {
          stage: '配水', title: `上游引水 ${up}% · 闸门 ${gate}%`,
          detail: `三季后含盐 上游 ${salt.up.toFixed(0)} / 中游 ${salt.mid.toFixed(0)} / 下游 ${salt.down.toFixed(0)}，下游水位 ${w.down.toFixed(2)} m。`,
          tag: ok ? '水盐平衡' : '按下游代价换上游', kind: ok ? 'good' : 'warn',
        });
        ctx.done({
          score: clamp(Math.round(96 - avg * 0.9 - (ok ? 0 : 8)), 55, 96),
          label: ok ? '三片田都稳住了' : '上游稳住了，下游还咸',
          detail: `上游引水 ${up}%，排水闸门 ${gate}%；三季后含盐 ${salt.up.toFixed(0)} / ${salt.mid.toFixed(0)} / ${salt.down.toFixed(0)}。`,
        });
      }, 'primary');
      submit.style.marginTop = '8px';
      submit.style.display = 'none';
      ui.appendChild(submit);

      function finishSeason() {
        const ok = salt.up < 38 && salt.mid < 38 && salt.down < 38 && w.down >= 1.0;
        run.disabled = true;
        reset.style.display = '';
        submit.style.display = '';
        note.innerHTML = ok
          ? '<span class="good">三片田的盐都压住了，下游也没有被抽干。</span>'
          : '<span class="warn">有一片田还没稳住。可以重调三季，也可以把代价写清楚再交。</span>';
        seasonLine.textContent = `三季水放完 · ${ok ? '水盐平衡' : '仍有短板'}`;
        ctx.say('配水不是算一道题：你多引的那一勺，总得有人少用。');
      }

      function paint() {
        for (const k of ['up', 'mid', 'down']) {
          const c = cards[k];
          const depth = w[k];
          const s = salt[k];
          c.querySelector('.wv').textContent = `${depth.toFixed(2)} m`;
          c.querySelector('.sv').textContent = `${s.toFixed(0)}%`;
          c.querySelector('.wbar').style.width = `${clamp((depth - 0.6) / 2.6 * 100, 0, 100)}%`;
          c.querySelector('.wbar').style.background = depth < 1.1 ? 'var(--c-bad)' : depth < 1.6 ? 'var(--c-warn)' : 'var(--c-good)';
          c.querySelector('.sbar').style.width = `${clamp(s, 0, 100)}%`;
          c.querySelector('.sbar').style.background = s >= 45 ? 'var(--c-bad)' : s >= 38 ? 'var(--c-warn)' : 'var(--c-good)';
          c.querySelector('.sf-state').textContent = s >= 45 ? '盐斑压不住' : s >= 38 ? '还在返盐' : '稳住了';
          c.querySelector('.sf-state').className = 'sf-state ' + (s >= 45 ? 'bad' : s >= 38 ? 'warn' : 'good');
        }
        seasonLine.textContent = season === 0 ? '还没放水。先定上游引多少、闸门开多大。' : `已放 ${season} / ${maxSeason} 季。`;
        if (season === 0) submit.style.display = 'none';
      }

      paint();
      ctx.say('先看三片田的底子：上游最浅，下游最深。你的每一勺水，都会改这三个数。');
      return () => {};
    },
  },
  causeStage({
    brief: '自然背景是干旱与浅水位，人为诱发是大水漫灌与排水不畅。你要给出哪一边为主。',
    sides: SIDES,
    causes: CAUSES,
    say: '母质不咸、水位很浅、定额翻倍、排水不通——四条线摆在一起，答案其实不唯一，但有的更站得住。',
  }),
  planStage({
    brief: '盐只有一条出路：水带走它，或者水位降下去。',
    routes: ROUTES,
    quota: {
      label: '洗盐水量 / 调控水量', min: 0, max: 40, unit: ' 万 m³', default: 0, target: 30,
      sliderLabel: '年洗盐水量（配额上限 30 万 m³）',
      danger: (v) => v > 30,
    },
    choice: {
      label: '洗盐水的去向（代价落在谁头上）',
      default: 'wetland',
      options: [
        { id: 'wetland', name: '排入下游湿地', desc: '工程最省，但把盐转移给下游，跨区矛盾随之而来。' },
        { id: 'canal', name: '排入干渠', desc: '需要干渠有输水余量，否则会在渠尾漫溢回流灌区。' },
        { id: 'pond', name: '就地蒸发池', desc: '不外排，但占地、风起盐尘，邻村会有意见。' },
      ],
    },
    coupling(r, state) {
      const tips = [];
      if (r.id === 'I' && !has(state, 'drain')) tips.push({ kind: 'bad', text: '你还没测排水沟深度与去向，新沟可能接到断头沟上。' });
      if (r.id === 'I' && state.choice === 'canal' && state.quota > 25) tips.push({ kind: 'bad', text: '洗盐水量超过干渠余量，渠尾会漫溢回流。' });
      if (r.id === 'I' && state.choice === 'wetland' && state.quota > 0) tips.push({ kind: 'warn', text: '排入下游湿地会把盐转移给下游两个村。' });
      if (r.id === 'I' && state.choice === 'pond') tips.push({ kind: 'warn', text: '蒸发池占耕地且风起盐尘。' });
      if (r.id === 'II' && !has(state, 'irrig')) tips.push({ kind: 'bad', text: '没有实测灌溉定额，节水指标只能拍脑袋。' });
      if (r.id === 'II' && state.quota < 10) tips.push({ kind: 'warn', text: '压盐水量偏低，返盐期可能压不住。' });
      if (r.id === 'III' && !has(state, 'gw')) tips.push({ kind: 'bad', text: '没测水位就布井，抽水量无法控制。' });
      if (r.id === 'III' && state.quota > 30) tips.push({ kind: 'bad', text: '抽水量偏大，可能引起咸水入侵。' });
      if (r.id === 'IV') tips.push({ kind: 'bad', text: '不投入等于把三年交给蒸发。' });
      return tips;
    },
    say: '排水洗盐是"动手术"，节水控盐是"改习惯"，井渠双灌是"以水治水"——三把刀都有刃。',
  }),
  aftermathStage({
    title: '三年回响',
    sceneTitle: '三年后的田',
    variantName: { B: '排水洗盐', C: '节水控盐', D: '返盐退化' },
    resolve,
    sceneText: (v) => (v === 'B'
      ? '排水沟成网、田面湿润，盐结皮被洗掉，麦苗出得齐了。'
      : v === 'C' ? '秸秆覆盖成条、耐盐作物成行，盐斑停止扩张但仍可见白斑。'
        : '盐斑连片、沟渠断头，部分田块已经弃耕，地表白得刺眼。'),
    say: (out) => (out.variant === 'D' ? '盐又回来了。看看哪一步没把水盐平衡算清楚。' : '田不白了，但这只是三年，返盐随时可能卷土重来。'),
  }),
];

export default {
  id: 2,
  key: 'saline',
  title: '白色的田',
  region: '内蒙古河套灌区 · 巴彦淖尔',
  problem: '土壤次生盐碱化',
  thumb: '/art/scene/thumb_saline.png',
  brief: '这片田的白色不是雪，是盐。调查队只批到六个时段：查哪一段、采什么，得自己拿主意。',

  slots: 6,
  fieldwork: { points: POINTS, keys: KEYS },

  scene: {
    model: '/models/level2.glb',
    sky: '/art/scene/sky_saline.png',
    skyTint: 0xf3f0d8,
    fog: 0xdcdcc4,
    fogNear: 70,
    fogFar: 230,
    camera: { radius: 132, phi: 0.62, theta: 0.24, target: [34, 0, 16] },
    tiltShift: 0.62,
    light: {
      sun: 0xfff4dc, sunIntensity: 2.9, dir: [-80, 100, 60],
      ambient: 0xc2d2dc, hemiIntensity: 1.15, fill: 0x8fb6d0,
    },
    npc: {
      sprite: 'crew_stand', at: at(0, -4), size: 3.0, name: '驻地调查员·虎子',
      lines: ['这田白得发亮，你说这是雪还是盐嘎嗷？', '盐是从底下来的，那先挖哪儿才对嘎嗷？', '别光看表面，挖开一铲才知道嘎嗷。'],
    },
    villagersVillageOnly: true,
    villagers: [
      { npcId: 'canal', sprite: 'npc_l2_canal', at: at(-56, -37), size: 3.0 },
      { npcId: 'farmer', sprite: 'npc_l2_farmer', at: at(67, 31), size: 3.0 },
      { npcId: 'wellman', sprite: 'npc_l2_wellman', at: at(-28, 18), size: 3.0 },
      { npcId: 'dough', sprite: 'npc_l2_dough', at: at(56, 20), size: 3.0 },
      { npcId: 'sunflower', sprite: 'npc_l2_sunflower', at: at(64, 6), size: 3.0 },
    ],
    props: [
      // 入口锚点依附的村舍：主地图原无村庄建筑，补一栋现有 kit 房屋
      { model: '/models/kit/house_desert.glb', fallbackSprite: 'house', at: at(44, 30, 0), scale: 0.9 },
      { sprite: 'pump', at: at(-30, 20), size: 3.0 },
      { sprite: 'reed', at: at(-30, -41), size: 2.6, sway: 0.04 },
      { sprite: 'reed', at: at(22, -41), size: 2.5, sway: 0.04 },
      { sprite: 'pipe', at: at(-52, -40), size: 3.0, variant: 'A' },
      { sprite: 'cloud', at: [-70, 160, 66], size: 32, shadow: false, anchor: 'center', variant: 'A' },
      { sprite: 'bird', at: [20, 130, 50], size: 3, shadow: false, anchor: 'center', sway: 1.0, variant: 'A' },
      { sprite: 'sheep', at: at(60, 44), size: 2.6, variant: 'A' },
      { sprite: 'grass_recover', at: at(-8, 6), size: 2.0, variant: 'C' },
      { sprite: 'grass_recover', at: at(20, 6), size: 1.9, variant: 'C' },
      { sprite: 'tumbleweed', at: at(10, 20), size: 2.2, sway: 0.1, variant: 'D' },
    ],
  },

  entries: [
    {
      id: 'village-entry', level: 2, at: [44, 30], lift: 5.2,
      label: '进村', sub: '灌区村庄', icon: '/art/book/nature/hb_nat_tab_field.png',
      hub: 'village', target: 'village2', visibleWhen: { stages: '*' }, bob: 3,
    },
  ],

  // 村里的事：不占作业时段、不改变本关环境判定，只留下记忆与徽章
  branches: [
    {
      id: 'clay',
      npcId: 'dough',
      name: '捏面塑',
      giver: '面塑婆婆',
      desc: '面塑不照着样子捏，手怎么走，面就怎么长。捏一件寄回胡奶奶家。',
      receipt: { id: 'dough_bird', name: '面塑小像', kind: '物件', page: 2 },
      badge: 'clay',
      unlocked: (st) => !!st.clues?.collected?.['dough:dough'],
      done: () => hasReceipt('dough_bird'),
      mount: mountClay,
    },
    {
      id: 'sunflower',
      npcId: 'sunflower',
      name: '收葵花',
      giver: '葵花种植户',
      desc: '跟虎子比一场。拢盘、贴地、斜割，手稳的人先到田头。',
      receipt: { id: 'sunflower_seeds', name: '葵花籽', kind: '物件', page: 2 },
      badge: 'sunflower',
      unlocked: (st) => !!st.clues?.collected?.['sunflower:sunflower'],
      done: () => hasReceipt('sunflower_seeds'),
      mount: mountSunflowerRace,
    },
  ],

  stages,

  grade(state) {
    return finalGrade(state, {
      resolve,
      parts: [
        { h: '取证', key: 'fieldwork' },
        { h: '剖面', key: 'profile' },
        { h: '配水', key: 'dispatch' },
        { h: '判因', key: 'cause' },
        { h: '施策', key: 'plan' },
      ],
      hypoName: { sec: '次生盐碱化', pri: '原生盐渍', sea: '海水入侵', unknown: '先不预设' },
      variantName: { B: '排水洗盐', C: '节水控盐', D: '返盐退化' },
      resultLabel: (o) => (o.variant === 'D' ? '返盐退化' : '治理见效'),
    });
  },

  review: [
    {
      q: '分析河套灌区土壤次生盐碱化的形成过程。',
      a: '气候干旱、蒸发量远大于降水量是背景；引黄大水漫灌且排水不畅，抬高了地下水位；地下水沿毛管上升到地表，水分蒸发后盐分留在表层，形成盐结皮。母质含盐量不高，说明盐是"被水搬上来的"，属于次生盐碱化。',
    },
    {
      q: '为什么"多浇水"既可能压盐、又可能致盐？',
      a: '浇水可以淋洗表层盐分，但前提是排水系统能把含盐水排走。若排水不畅，多浇的水抬高地下水位，反而让更多盐随毛管水回到地表。水盐平衡的关键不是水量多少，而是"灌—排—水位"三者是否配套。',
    },
    {
      q: '比较排水洗盐、节水控盐、井渠双灌的适用条件与风险。',
      a: '排水洗盐见效快、成本高，必须有承泄区，否则把盐转移到下游；节水控盐成本低、慢，依赖灌溉定额计量到户，压盐水量不足会返盐；井渠双灌能降水位，但抽水过量会引起咸水入侵。三者常常需要组合，而不是替代。',
    },
    {
      q: '同一片田，为什么可能得出"原生"与"次生"两种结论？',
      a: '差别在于证据结构：是否测了母质含盐量、地下水位、灌溉定额与排水条件。只看地表白斑会误判为原生；补上母质与用水台账，才能把人为诱发这一步坐实。依据不足的结论不是"不成立"，而是会在返盐事件中付出代价。',
    },
  ],
};
