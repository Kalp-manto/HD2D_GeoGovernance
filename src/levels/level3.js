import { h, sectionTitle, button, modal } from '../ui/dom.js';
import { fieldwork } from '../game/ops.js';
import { causeStage, planStage, aftermathStage, finalGrade, clamp } from '../game/branchStages.js';
import { logDecision } from '../game/branch.js';

const terrainH = (x, y) => -x * 0.09 - y * 0.05
  + 1.2 * Math.sin(x * 0.09) * Math.cos(y * 0.07)
  + 0.7 * Math.sin((x + y) * 0.13);
const at = (x, y, lift = 0) => [x, y, terrainH(x, y) + lift];

const KEYS = [
  { key: 'soil_depth', name: '土层厚度' },
  { key: 'rock', name: '裸岩率与碳酸盐反应' },
  { key: 'rain', name: '降水与产沙' },
  { key: 'slope', name: '坡度与坡长' },
  { key: 'reclaim', name: '开垦年限' },
  { key: 'fuel', name: '薪柴樵采' },
  { key: 'livestock', name: '放牧强度' },
];

const SIDES = {
  natural: ['soil_depth', 'rock', 'rain', 'slope'],
  human: ['reclaim', 'fuel', 'livestock'],
  name: { natural: '自然基底', human: '人为触发' },
};

const POINTS = [
  {
    id: 'p1', name: '坡顶', tag: '坡顶', at: at(-40, 40, 1.2), focus: at(-40, 38, 1.2),
    desc: '坡顶几乎全是裸露的灰白色岩石，石芽间只有薄薄一层土，雨后有细流冲刷的痕迹。',
    sub: '坡顶的土最薄，但坡度最缓——这两件事要分开测。',
    yields: {
      trench: {
        key: 'soil_depth', label: '土层厚度', value: 12, unit: 'cm', tier: 'best',
        text: '三个剖面：土层厚度 8–15 cm，平均 12 cm；下伏连续碳酸盐岩，无成层土壤结构。',
        why: '石灰岩溶蚀成土极慢，每万年才能形成约 1 cm 土——土层薄是自然基底。',
      },
      instrument: {
        key: 'rain', label: '暴雨产沙量', value: 420, unit: 'g/m²·次', tier: 'ok',
        text: '径流小区观测：一次 50 mm 暴雨产沙 420 g/m²，是土石山区平均值的 2 倍。',
        why: '土层薄加上暴雨集中，产沙量被放大。',
      },
      remote: {
        key: 'slope', label: '坡度与坡长', value: 22, unit: '°', tier: 'ok',
        text: 'DEM 解译：坡顶至坡脚平均坡度 22°，坡长 480 m，属长坡缓坡组合。',
        why: '坡长越长，径流汇集越多，侵蚀越强。',
      },
    },
  },
  {
    id: 'p2', name: '坡面耕地', tag: '坡耕地', at: at(-30, 0, 1.0), focus: at(-28, -8, 0.5),
    desc: '顺坡开垦的玉米地，垄沟直上直下，土埂矮小，雨后沟蚀明显。',
    sub: '这块地有"账"：什么时候开的、开了多少年，村里最清楚。',
    yields: {
      interview: {
        key: 'reclaim', label: '开垦年限与方式', value: 35, unit: '年', tier: 'best',
        text: '村支书：这片坡地 1990 年前后开垦，35 年来一直顺坡耕作，从没修过梯田。',
        why: '长期顺坡耕作把原本就薄的土层持续刮走，这是典型的人为加速。',
      },
      trench: {
        key: 'soil_depth', label: '坡耕地土层厚度', value: 26, unit: 'cm', tier: 'ok',
        text: '剖面：耕作层 18 cm + 心土 8 cm，下伏基岩；比封育坡面厚，但远薄于山脚。',
        why: '坡面能耕作，是因为土层被反复翻动，实际上正在变薄。',
      },
      quadrat: {
        key: null, label: '玉米长势', value: null, unit: '', tier: 'bad',
        text: '玉米株高 140 cm，长势一般——这条信息说明不了石漠化的成因。',
        why: '作物长势受品种、施肥影响，不能作为判因依据。',
      },
    },
  },
  {
    id: 'p3', name: '石芽区', tag: '石芽', at: at(-46, -22, 1.0), focus: at(-49, -23, 1.0),
    desc: '一片石芽与溶蚀沟槽，岩石表面粗糙，滴上稀盐酸有细小气泡。',
    sub: '岩石本身的性质，决定了这块地方"天生就难长树"。',
    yields: {
      sample: {
        key: 'rock', label: '碳酸盐反应', value: 1, unit: '级', tier: 'best',
        text: '稀盐酸滴试：剧烈起泡，岩石为纯质石灰岩；溶蚀沟槽深 20–40 cm。',
        why: '碳酸盐岩易溶蚀、成土慢，是石漠化的物质基础。',
      },
      remote: {
        key: 'rock', label: '裸岩率', value: 43, unit: '%', tier: 'ok',
        text: '高分影像解译：石芽区裸岩率 43%，近十年上升 6 个百分点。',
        why: '裸岩率上升说明土在被冲走，而新的土补不上来。',
      },
    },
  },
  {
    id: 'p4', name: '山脚洼地', tag: '洼地', at: at(30, -54, 1.0), focus: at(30, -54, -0.2),
    desc: '山脚缓坡处土层明显变厚，长着几株高大的樟树，旁边是蓄水池。',
    sub: '被冲走的土都去哪儿了？山脚会告诉你。',
    yields: {
      trench: {
        key: 'soil_depth', label: '山脚土层厚度', value: 120, unit: 'cm', tier: 'ok',
        text: '剖面：山脚土层厚 1.2 m 以上，夹有坡积碎石，是坡面流失土壤的堆积区。',
        why: '山脚厚土正是坡面薄土的对照——土没有消失，只是搬了家。',
      },
      instrument: {
        key: 'rain', label: '径流与含沙量', value: 12, unit: 'kg/m³', tier: 'ok',
        text: '雨季实测：山脚沟道含沙量 12 kg/m³，一场雨能把坡面细土带下来。',
        why: '含沙量高，说明侵蚀正在持续发生。',
      },
    },
  },
  {
    id: 'p5', name: '村寨', tag: '村寨', at: at(-0.5, -61.5, 1.3), focus: at(-6, -60, 1.4), focusRadius: 46,
    desc: '石板房依山而建，房前屋后堆着柴垛，附近坡面上的灌木有明显被砍过的茬口。',
    sub: '柴火和羊，是石漠化最容易被忽略的两条人为线索。',
    yields: {
      interview: {
        key: 'fuel', label: '薪柴消耗', value: 2.4, unit: 't/户·年', tier: 'best',
        text: '入户调查：每户年均烧柴 2.4 t，全村 186 户；近山 500 m 内灌木已被砍光，取柴距离从 1 km 增到 4 km。',
        why: '樵采直接把坡面植被剥掉，根系失去固土作用。',
      },
      quadrat: {
        key: 'livestock', label: '放牧强度', value: 8, unit: '只/hm²', tier: 'ok',
        text: '样方记录：草坡上常年放养山羊约 8 只/hm²，幼树和草本被反复啃食。',
        why: '山羊啃食幼苗，封育成果很难留住。',
      },
    },
  },
  {
    id: 'p6', name: '封育对比样地', tag: '封育区', at: at(-52, 20, 1.0), focus: at(-52, 17, 0.9),
    desc: '铁丝围栏内外的对比十分明显：栏内灌草茂密，栏外还是光秃的坡面。',
    sub: '一处现成的对照实验：同样的坡、同样的雨，只差一个"人"。',
    yields: {
      quadrat: {
        key: 'soil_depth', label: '封育区植被与枯落物', value: 78, unit: '%', tier: 'ok',
        text: '围栏内盖度 78%，枯落物厚 2 cm；栏外盖度 21%，几乎无枯落物。',
        why: '封育能恢复植被，说明人为干扰是可控变量。',
      },
      remote: {
        key: 'rock', label: '封育区裸岩率变化', value: -3, unit: '%/10年', tier: 'ok',
        text: '十年影像：封育区裸岩率下降 3 个百分点，栏外上升 5 个百分点。',
        why: '同一片坡面，管理方式不同结果相反——人为因素权重被坐实。',
      },
      sample: {
        key: null, label: '土壤 pH', value: null, unit: '', tier: 'bad',
        text: 'pH 7.6，微碱性——这是石灰岩区的普遍特征，不能用来区分成因。',
        why: '指标选错了。',
      },
    },
  },
];

const CAUSES = [
  {
    id: 'A', name: '溶蚀成土慢 + 陡坡开垦加速',
    brief: '碳酸盐岩成土极慢是基底，陡坡开垦、樵采、放牧把薄土持续刮走。',
    open: '三条路线都可选，梯田与封育都要做',
    need: (a) => {
      const miss = [];
      if (a.natural < 2) miss.push('自然侧证据（土层厚度、裸岩、坡度）');
      if (a.human < 1.5) miss.push('人为侧证据（开垦、樵采、放牧）');
      return miss;
    },
  },
  {
    id: 'B', name: '陡坡开垦主导',
    brief: '认为石漠化主要是人砍出来的，岩石条件只是限制。',
    open: '只走坡改梯与经果林，忽略溶蚀基底',
    need: (a) => {
      const miss = [];
      if (a.human < 2) miss.push('人为侧证据（开垦年限、樵采量、放牧）');
      if (a.human < a.natural) miss.push('人为证据还压不过自然侧');
      return miss;
    },
  },
  {
    id: 'C', name: '纯自然溶蚀（人为可忽略）',
    brief: '认为就是喀斯特自然过程，人怎么管都没用。',
    open: '不做生计替代，封育成果会被偷砍',
    need: (a) => {
      const miss = [];
      if (a.natural < 2.5) miss.push('自然侧证据（土层厚度、裸岩率）');
      if (a.human >= 0.5) miss.push('已经测到人为数据，与"人怎么管都没用"对不上');
      return miss;
    },
  },
];

const ROUTES = [
  {
    id: 'I', name: '封育 + 生态移民', cost: 30, speed: '3 年以上',
    body: '围栏封育、禁止樵采放牧，把深山住户迁出来。',
    side: '成本低但见效最慢，生计不解决就会偷砍偷牧。',
    variant: 'C',
  },
  {
    id: 'II', name: '坡改梯 + 经果林', cost: 55, speed: '2–3 年',
    body: '坡耕地改石坎梯田，种花椒、金银花等经果林，缩短坡长、兼顾生计。',
    side: '成本高；坡度与土层数据不准，梯田会溃坎。',
    variant: 'B',
  },
  {
    id: 'III', name: '就地拦蓄（水池水窖 + 植物篱）', cost: 40, speed: '2 年',
    body: '修蓄水池、水窖，沿等高线种植物篱，把水沙拦在坡上。',
    side: '拦蓄标准按常年雨量设计，遇到极端暴雨会溢流垮塌。',
    variant: 'C',
  },
  {
    id: 'IV', name: '维持现状（不投入）', cost: 0, speed: '—',
    body: '调查时段用尽，暂不实施工程。',
    side: '裸岩继续扩大，坡耕地三年内弃耕。',
    variant: 'D',
  },
];

const has = (state, key) => (state.ledger?.records || []).some((r) => r.key === key && r.tier !== 'bad');

function resolve(state) {
  const a = state.assessment || { natural: 0, human: 0 };
  const cause = state.cause || { id: 'A', grounded: false };
  const route = state.route || { id: 'IV', cost: 0 };
  const quota = state.quota ?? 0;
  const events = [];
  const base = {
    I: { eco: 74, econ: 78, live: 48, risk: 58 },
    II: { eco: 70, econ: 50, live: 76, risk: 64 },
    III: { eco: 66, econ: 66, live: 62, risk: 58 },
    IV: { eco: 26, econ: 74, live: 42, risk: 24 },
  }[route.id] || { eco: 40, econ: 60, live: 50, risk: 40 };
  let variant = route.variant || 'B';
  const b = { ...base };

  if (!cause.grounded) {
    events.push({ y: 2, kind: 'warn', title: '第 2 年 · 措施与成因错配', text: '结论缺支撑，工程打偏，投入没有形成合力。' });
    b.risk -= 12;
  }
  if (cause.id === 'B') {
    events.push({ y: 3, kind: 'bad', title: '第 3 年 · 石芽区继续裸露', text: '只顾坡耕地，忽略溶蚀基底与樵采，石芽区裸岩率又升 4 个百分点。' });
    b.eco -= 8;
  }
  if (cause.id === 'C') {
    events.push({ y: 2, kind: 'bad', title: '第 2 年 · 封育区被偷砍', text: '没有生计替代，围栏被剪开缺口，灌木又被砍走，恢复的植被三年内回到原点。' });
    b.eco -= 12;
    if (route.id !== 'II') variant = 'D';
  }

  if (route.id === 'I') {
    if (!has(state, 'reclaim') && !has(state, 'fuel')) {
      events.push({ y: 2, kind: 'bad', title: '第 2 年 · 不知道谁在扰动', text: '没测开垦年限与薪柴来源，封育对象搞错了，砍柴的照样上山。' });
      variant = 'D';
    }
    if (state.choice === 'none') {
      events.push({ y: 2, kind: 'bad', title: '第 2 年 · 围栏被剪开', text: '没有生计替代，农户夜里剪开围栏放羊砍柴，封育三年等于白封。' });
      variant = 'D';
    } else if (state.choice === 'orchard') {
      b.econ -= 6; b.live += 8;
      events.push({ y: 3, kind: 'good', title: '第 3 年 · 经果林挂果', text: '花椒与金银花进入初产期，农户有了替代收入，上山砍柴的人明显少了。' });
    } else if (state.choice === 'livestock') {
      b.risk -= 6; b.live += 4;
      events.push({ y: 3, kind: 'warn', title: '第 3 年 · 林下养殖遇市场波动', text: '鸡价下跌，部分农户想扩群，林下植被承受新的压力。' });
    } else if (state.choice === 'migrant') {
      b.econ += 5; b.live -= 10;
      events.push({ y: 2, kind: 'warn', title: '第 2 年 · 空心化', text: '劳动力外出，坡面压力小了，但村里没人管护，设施坏了没人修。' });
    }
    if (quota < 2) {
      events.push({ y: 3, kind: 'warn', title: '第 3 年 · 移民安置资金不足', text: '搬迁补助标准偏低，部分农户回迁继续种坡地。' });
      b.live -= 10;
    }
  }
  if (route.id === 'II') {
    if (a.natural < 1.5) {
      events.push({ y: 2, kind: 'bad', title: '第 2 年 · 梯田溃坎', text: '没测准坡度与土层厚度，石坎基础落在裸岩上，一场暴雨冲垮 6 处田坎。' });
      variant = 'D';
    }
    if (quota > 3 && state.quota > 30) {
      events.push({ y: 3, kind: 'warn', title: '第 3 年 · 经果林管护成本高', text: '果园灌溉与管护投入超出预期，部分农户想改回种玉米。' });
      b.econ -= 8;
    }
  }
  if (route.id === 'III') {
    if (!has(state, 'rain')) {
      events.push({ y: 2, kind: 'bad', title: '第 3 年 · 拦蓄标准不足', text: '没测暴雨产沙量，水池按常年雨量设计，一场 80 mm 暴雨就溢流垮塌。' });
      variant = 'D';
    }
  }
  if (route.id === 'IV') {
    events.push({ y: 1, kind: 'bad', title: '第 1 年 · 没有工程进场', text: '调查用尽了全部作业时段。第 3 年坡耕地弃耕一半，裸岩率升到 52%。' });
  }
  events.push({ y: 2, kind: 'warn', title: '第 2 年 · 暴雨年', text: '6 月一次 80 mm 暴雨，坡面产沙量是常年的 3 倍——所有工程都要过这一关。' });
  events.push({ y: 3, kind: 'warn', title: '第 3 年 · 生态补偿标准调整', text: '补偿标准下调，靠补助维持的管护面临断档风险。' });

  const axes = [
    { key: 'eco', name: '生态效益', value: clamp(b.eco + (variant === 'D' ? -14 : 6)) },
    { key: 'econ', name: '经济可行', value: clamp(b.econ) },
    { key: 'live', name: '民生收益', value: clamp(b.live) },
    { key: 'risk', name: '风险韧性', value: clamp(b.risk + (variant === 'D' ? -16 : 4)) },
  ];
  return { variant, events: events.sort((x, y) => x.y - y.y), axes, cost: route.cost };
}

const stages = [
  {
    key: 'fieldwork',
    name: '作业取证',
    brief: '本次只有 6 个作业时段。石漠化的证据一半在土里，一半在人身上——两种都得取。',
    mount(ctx) {
      return fieldwork(ctx, {
        title: '喀斯特调查作业台',
        intro: '队里只批到六个作业时段。土层薄、裸岩多，手底下要是没挑对，什么也问不出来。',
        points: POINTS,
        keys: KEYS,
        slots: 6,
        minOps: 4,
        hypotheses: [
          { id: 'nat', label: '我怀疑：喀斯特自然过程为主（成土慢、坡度大）' },
          { id: 'hum', label: '我怀疑：陡坡开垦与樵采为主' },
          { id: 'mix', label: '我怀疑：自然基底 + 人为加速' },
          { id: 'unknown', label: '还不确定，先采数据' },
        ],
        say: '这里的土层薄得像一层皮。别急着说"石头山就这样"，先看看人在上面做了什么。',
      });
    },
  },
  {
    key: 'compare',
    name: '前后比对',
    brief: '治理前后各一张影像，找出 5 处真实变化。',
    mount(ctx) {
      const { ui, state } = ctx;
      ui.appendChild(sectionTitle('治理前后比对'));
      const hintEl = h('div', 'hint', '圈出治理前后真正变了的地方。云和鸟也会动，但那不算数。');
      ui.appendChild(hintEl);
      const wrap = h('div', '');
      wrap.style.cssText = 'margin-top:6px;display:flex;flex-direction:column;gap:6px;';
      ui.appendChild(wrap);
      const found = new Set();
      let meta = null;
      const marks = [];

      const build = () => {
        wrap.innerHTML = '';
        for (const [img, tag] of [['/art/scene/l3_before.png', '治理前'], ['/art/scene/l3_after.png', '治理后']]) {
          const box = h('div', '');
          box.style.cssText = 'position:relative;border:1px solid #46564f;';
          const im = h('img');
          im.src = img;
          im.style.cssText = 'width:100%;display:block;image-rendering:pixelated;';
          const lab = h('span', '', tag);
          lab.style.cssText = 'position:absolute;left:4px;top:4px;font-size:10px;background:rgba(8,11,12,.75);color:#e8be68;padding:1px 5px;';
          box.append(im, lab);
          box.addEventListener('click', (e) => {
            if (!meta) return;
            const r = im.getBoundingClientRect();
            hit((e.clientX - r.left) / r.width * meta.width, (e.clientY - r.top) / r.height * meta.height, im.src.includes('before') ? 0 : 1);
          });
          wrap.appendChild(box);
        }
        for (const m of marks) {
          const d = h('div', '');
          d.style.cssText = `position:absolute;left:${m.x / meta.width * 100}%;top:${m.y / meta.height * 100}%;width:${m.w / meta.width * 100}%;height:${m.h / meta.height * 100}%;border:2px solid ${m.ok ? '#8cc47f' : '#d4695a'};pointer-events:none;`;
          wrap.children[m.img]?.appendChild(d);
        }
        hintEl.textContent = `已找到真实变化 ${found.size} / 5。`;
      };

      function hit(x, y, img) {
        const list = [...meta.hotspots].sort((a, b) => a.w * a.h - b.w * b.h);
        const spot = list.find((s) => x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h);
        if (!spot || marks.some((m) => m.id === spot.id)) return;
        if (spot.type === 'fake') {
          marks.push({ ...spot, ok: false, img });
          ctx.toast('这不是治理措施带来的差异', 'bad');
          build();
          return;
        }
        found.add(spot.id);
        marks.push({ ...spot, ok: true, img });
        ctx.toast(`找到了：${spot.label}`, 'good');
        build();
        if (found.size >= 5) {
          logDecision(state, {
            stage: '比对', title: '识别 5 处真实治理变化',
            detail: '蓄水池、封育围栏、经果林、裸岩减少、坡改梯——排除了云与鸟的干扰。',
            tag: '影像判读', kind: 'good',
          });
          ctx.done({
            score: Math.max(70, 100 - (marks.length - found.size) * 6),
            label: '比对完成',
            detail: `找到 5 处真实变化，误判 ${marks.length - found.size} 处。`,
          });
        }
      }

      fetch('/data/l3_compare.json').then((r) => r.json()).then((j) => {
        meta = j;
        build();
      }).catch(() => {
        ctx.toast('比对数据加载失败', 'bad');
      });
      ctx.say('同一片坡面，治理前后差了什么？云在动、鸟在飞，那些都不算。');
      return () => {};
    },
  },
  causeStage({
    brief: '自然基底是"成土慢、坡又陡"，人为触发是"开垦、樵采、放牧"。给出哪一边为主。',
    sides: SIDES,
    causes: CAUSES,
    say: '封育区内外只差一道围栏，结果却差了三倍——把这条证据用起来。',
  }),
  planStage({
    brief: '石漠化的治理，绕不开"土"和"人"两件事。',
    routes: ROUTES,
    quota: {
      label: '生态补偿 / 管护投入', min: 0, max: 40, unit: ' 万元', default: 0, target: 12,
      sliderLabel: '年管护与补偿投入', danger: () => false,
    },
    choice: {
      label: '生计替代方式（决定封育能不能封得住）',
      default: 'none',
      options: [
        { id: 'none', name: '暂不安排替代', desc: '只封不管生计，围栏迟早被剪开。' },
        { id: 'orchard', name: '经果林', desc: '花椒、金银花上山，有收益但前三年要投入。' },
        { id: 'livestock', name: '林下养殖', desc: '短期增收快，受市场价格波动影响大。' },
        { id: 'migrant', name: '劳务输出', desc: '坡面压力立减，但村子空心化、管护缺人。' },
      ],
    },
    coupling(r, state) {
      const tips = [];
      if (r.id === 'I' && !has(state, 'reclaim') && !has(state, 'fuel')) {
        tips.push({ kind: 'bad', text: '没测开垦与樵采，封育对象可能搞错。' });
      }
      if (r.id === 'I' && state.choice === 'none') {
        tips.push({ kind: 'bad', text: '没有生计替代，封育大概率被偷砍偷牧。' });
      }
      if (r.id === 'II' && (state.assessment?.natural ?? 0) < 1.5) {
        tips.push({ kind: 'bad', text: '坡度与土层数据不足，石坎梯田可能溃坎。' });
      }
      if (r.id === 'III' && !has(state, 'rain')) {
        tips.push({ kind: 'bad', text: '没测暴雨产沙量，拦蓄工程的设计标准没有依据。' });
      }
      if (r.id === 'IV') tips.push({ kind: 'bad', text: '不投入，坡耕地三年内就会弃耕。' });
      return tips;
    },
    say: '封育最省，但人要吃饭；梯田最稳，但钱要够；拦蓄最巧，但要算准暴雨。',
  }),
  aftermathStage({
    title: '三年回响',
    sceneTitle: '三年后的山坡',
    variantName: { B: '梯田经果林', C: '封育恢复', D: '石漠扩大' },
    resolve,
    sceneText: (v) => (v === 'B'
      ? '石坎梯田沿等高线铺开，经果林成行，坡脚蓄水池蓄满了水。'
      : v === 'C' ? '围栏里灌草返青，空屋安静地立着，裸岩边缘开始长草。'
        : '梯田溃口、裸岩连片，坡面上的土又被冲走了一层。'),
    say: (out) => (out.variant === 'D' ? '石头又露出来了。回看哪一步没算到。' : '坡面站住了，但经果林的价格和补偿标准，都还是变量。'),
  }),
];

export default {
  id: 3,
  key: 'karst',
  title: '石头的山',
  region: '贵州黔南 · 喀斯特高原斜面',
  problem: '石漠化',
  thumb: '/art/scene/thumb_karst.png',
  brief: '这里的土层薄得像一层皮。调查队只批到六个时段：是石头的问题还是人的问题，得自己找答案。',

  slots: 6,
  fieldwork: { points: POINTS, keys: KEYS },

  scene: {
    model: '/models/level3.glb',
    sky: '/art/scene/sky_karst.png',
    skyTint: 0xdfe9df,
    fog: 0xcfd8cc,
    fogNear: 80,
    fogFar: 300,
    camera: { radius: 122, phi: 0.54, theta: -0.12, target: [-6, 0, -18] },
    tiltShift: 0.6,
    light: {
      sun: 0xfff6e2, sunIntensity: 3.05, dir: [-52, 96, 72],
      ambient: 0xd6e2dc, hemiIntensity: 1.9, fill: 0xafcbd6,
    },
    npc: {
      sprite: 'crew_stand', at: at(-22, -36), size: 3.0, name: '驻地调查员·虎子',
      lines: ['柴火和羊，是不是这儿最容易被漏掉的两条线嘎嗷？', '石头缝里的土，会不会比坡面上的土更说明问题嘎嗷？', '这村子守着几块薄地，你说该先问谁嘎嗷？'],
    },
    villagersVillageOnly: true,
    villagers: [
      { npcId: 'chief', sprite: 'npc_l3_chief', at: at(4, -57), size: 3.0 },
      { npcId: 'elder', sprite: 'npc_l3_elder', at: at(-7, -59), size: 3.0 },
      { npcId: 'goatherd', sprite: 'npc_l3_goatherd', at: at(-25, 4), size: 3.0 },
    ],
    props: [
      // 旧村舍由 kits/house_karst.glb 统一替换；保留院墙与地形。
      ...[
        [-14, -64, 0.015, 4.45], [6, -66, -0.08, 2.10], [-30, -72, 0.10, 5.78],
        [-6, -77.5, 0.02, 4.75], [20, -71, -0.05, 2.20],
      ].map(([x, y, rotation, z], i) => ({
        model: '/models/kit/house_karst.glb', fallbackSprite: 'house',
        at: [x, y, z], rotation, scale: 0.92,
        replacePrefixes: [`h3_${i}_`],
      })),
      { model: '/models/kit/house_karst.glb', fallbackSprite: 'house', at: [15, -57.5, 0.67], scale: 0.76, replacePrefixes: ['barn_'] },
      { sprite: 'karst_rock', at: at(-40, -8), size: 4.0, variant: 'A' },
      { sprite: 'karst_rock', at: at(-18, 2), size: 3.6, variant: 'A' },
      { sprite: 'stone_pile', at: at(-30, 14), size: 3.4, variant: 'A' },
      { sprite: 'stone_pile', at: at(-40, 38), size: 3.0 },
      { sprite: 'grass_dry', at: at(-36, 41), size: 1.9, sway: 0.03 },
      { sprite: 'rock_small', at: at(-45, 36), size: 2.2 },
      { sprite: 'stone_pile', at: at(-14, -58), size: 3.2, variant: 'A' },
      { sprite: 'stone_pile', at: at(13, -50), size: 2.8, variant: 'A' },
      { model: '/models/kit/house_karst.glb', fallbackSprite: 'house', at: at(33, -82), scale: 0.72 },
      { sprite: 'fruit_tree', at: at(-4, -20), size: 5.0, variant: 'B', replacePrefixes: ['B_fruit_0_'] },
      { sprite: 'fruit_tree', at: at(6, -28), size: 4.6, variant: 'B', replacePrefixes: ['B_fruit_1_'] },
      { sprite: 'fruit_tree', at: at(-16, -24), size: 4.8, variant: 'B', replacePrefixes: ['B_fruit_2_'] },
      { sprite: 'fruit_tree', at: at(14, -18), size: 4.4, variant: 'B' },
      { sprite: 'fence', at: at(-12, -38), size: 4.4, shadow: false, variant: 'C' },
      { sprite: 'fence', at: at(-30, -34), size: 4.2, shadow: false, variant: 'C' },
      { sprite: 'grass_recover', at: at(-24, -16), size: 2.0, variant: 'C' },
      { sprite: 'grass_recover', at: at(-8, -10), size: 1.9, variant: 'C' },
      { sprite: 'grass_recover', at: at(-34, -34), size: 2.1, variant: 'C' },
      { sprite: 'karst_rock', at: at(-46, -22), size: 5.4, variant: 'D' },
      { sprite: 'karst_rock', at: at(-22, -12), size: 5.0, variant: 'D' },
      { sprite: 'stone_pile', at: at(-14, -28), size: 4.4, variant: 'D' },
      { sprite: 'stone_pile', at: at(-36, -6), size: 4.0, variant: 'D' },
      { sprite: 'cloud', at: [-80, 170, 70], size: 34, shadow: false, anchor: 'center', variant: 'A' },
      { sprite: 'bird', at: [-20, 140, 52], size: 3, shadow: false, anchor: 'center', sway: 1.2, variant: 'A' },
    ],
  },

  entries: [
    {
      id: 'village-entry', level: 3, at: [-14, -64], lift: 7.2,
      label: '进村', sub: '喀斯特村寨', icon: '/art/book/nature/hb_nat_tab_field.png',
      hub: 'village', target: 'village3', visibleWhen: { stages: '*' }, bob: 3,
    },
  ],

  stages,

  grade(state) {
    return finalGrade(state, {
      resolve,
      parts: [
        { h: '取证', key: 'fieldwork' },
        { h: '比对', key: 'compare' },
        { h: '判因', key: 'cause' },
        { h: '施策', key: 'plan' },
      ],
      hypoName: { nat: '自然过程为主', hum: '人为开垦樵采为主', mix: '自然基底+人为加速', unknown: '先不预设' },
      variantName: { B: '梯田经果林', C: '封育恢复', D: '石漠扩大' },
      resultLabel: (o) => (o.variant === 'D' ? '石漠扩大' : '坡面站住'),
    });
  },

  review: [
    {
      q: '说明喀斯特地区土层薄的自然原因。',
      a: '碳酸盐岩以化学溶蚀为主，溶蚀残留物极少，成土速度极慢（每形成 1 cm 土需上万年）；地形陡、坡长，降水集中且多暴雨，薄土容易被地表径流带走；土层与基岩之间缺乏过渡，一旦流失很难补充。',
    },
    {
      q: '分析人类活动如何加速石漠化。',
      a: '陡坡开垦破坏植被与土壤结构，顺坡耕作加剧水土流失；樵采把坡面灌木连根剥走，根系固土作用消失；过度放牧啃食幼苗，使植被无法恢复。封育区内外的对比说明：同样的自然条件，只差人的干扰，结果差三倍以上。',
    },
    {
      q: '比较封育移民、坡改梯经果林、就地拦蓄三种治理思路。',
      a: '封育移民成本低、见效慢，必须配套生计替代，否则偷砍偷牧；坡改梯经果林能同时固土与增收，但成本高、依赖坡度与土层数据，基础不牢会溃坎；就地拦蓄（水池水窖+植物篱）投资中等，但设计标准必须按暴雨量校核。真实治理通常是"先封育、再改梯、配拦蓄"的组合。',
    },
    {
      q: '为什么同一座山可以有不同结论？',
      a: '结论取决于证据结构：只看裸岩与薄土会归因于自然；补上开垦年限、薪柴消耗与封育对比，才能确认人为加速的权重。依据不足的结论不是"错"，而是会在暴雨年、偷砍事件中付代价——这也是真实规划中反复补测的原因。',
    },
  ],
};
