/** 蒿子面：从认料到捞面的完整厨艺模拟。
 *
 *  交互按"厨房里的动作"组织：认料、和面、醒面、擀面、切面、煮面。
 *  素材为 public/art/game 下的自制像素图，不依赖外部资源。
 */
import { h, button, meter, sectionTitle, modal } from '../ui/dom.js';
import { sfx } from '../engine/audio.js';
import { mountNoodleKitchen3D } from './kitchen3d.js';

const ING = [
  {
    id: 'flour', name: '小麦面粉', img: '/art/game/ing_flour.png', need: true, line: '面是底子。',
    trait: '小麦磨成的粉，加水后形成面筋，能擀薄、切条、久煮而不易断。蒿子面选用筋度较高的面粉，面团才撑得住后续的反复揉擀。',
    geo: '中宁位于黄河灌区，黄河水滋养了成片麦田；南面又紧接腾格里沙漠。这里既有水浇地种麦，也有风沙、干旱和温差，麦子是当地最稳的粮食底子。',
    why: '只吃杂粮口感粗，纯白面又金贵。把麦面作为主料、少量蒿籽粉作为辅料，既能让有限的粮食做出耐饿、待客的一碗面，也适合干燥环境下长期存放与手工制作。',
  },
  {
    id: 'haozi', name: '沙蒿籽粉', img: '/art/game/ing_haozi.png', need: true, line: '蒿子粉掺匀了，面才有那股清香。',
    trait: '用当地沙蒿（黑沙蒿）的种子碾磨成粉，遇水后有黏性，带特殊清香；它不是普通香草，而是让面团更柔韧、爽滑的关键辅料。',
    geo: '腾格里沙漠边缘的沙蒿能在干旱、多风的沙地上生长，是当地人熟悉的固沙植物。沙蒿籽来自沙地，不需要占用黄河水浇的良田，是沙漠边缘就地可取的物产。',
    why: '在面里掺入少量蒿籽粉，既能借它的黏性和香气改善口感，也把“沙地物产”带进了主食。旱年、蔬菜少的时候，这种就地取材的做法尤其重要；如今它也是中宁蒿子面区别于普通白面的标志。',
  },
  {
    id: 'water', name: '黄河水', img: '/art/game/ing_water.png', need: true, line: '水要一点点加，面才不散。',
    trait: '和面时水量决定面团软硬：太少揉不拢，太多会黏手、擀不开。要分次加水，把面揉到“手光、盆光、面光”。',
    geo: '中卫—中宁地处黄河两岸，黄河是灌区农业和生活用水的主要来源；但周边沙漠降水少、蒸发强，水从来不是可以随手浪费的东西。',
    why: '所以和面讲究“一点点添”，醒面还要用湿布盖严，减少水分蒸发。这套做法不是繁琐的规矩，而是在干燥、缺水的环境里把每一滴水和每一把面都用到位。',
  },
  {
    id: 'salt', name: '盐', img: '/art/game/ing_salt.png', need: true, line: '一点盐，面才筋道。',
    trait: '少量盐能强化面筋、让面条更筋道，也能提味。用量只需一点，不能盖住蒿籽的清香。',
    geo: '宁夏北部多盐碱地，黄河灌区地下水位浅、蒸发强，盐分容易在地表聚集；盐既是日常调味，也是这片土地“白霜”一样的环境印记。',
    why: '在体力消耗大、蔬菜和副食相对简单的年代，一点盐能让主食更有滋味，也更耐存放。蒿子面的盐要克制，目的是托住麦香与蒿香，而不是做成重口味。',
  },
  {
    id: 'chili', name: '辣椒（可选）', img: '/art/game/ing_chili.png', need: false, line: '这碗面不放辣椒。',
    trait: '辣椒能提供辣味和香气，但不是传统蒿子面面团的组成部分；它属于上桌后的调味选择，不应放进和面的料里。',
    geo: '中卫的光照和温差适合多种蔬菜种植，但过去冬季新鲜蔬菜少，当地人常用干货、腌菜和酱料补充滋味；吃辣与否更多是各家口味。',
    why: '这一步要认的是“面团里放什么”。辣椒可以炒进臊子或按口味另加，但不能代替蒿籽粉，也不参与和面，所以先放在一边。',
  },
];
const ORDER = ['flour', 'haozi', 'water', 'salt'];

const CUT_LINES = [0.14, 0.24, 0.34, 0.44, 0.54, 0.64, 0.74, 0.84];

export function mountNoodle({ root, onComplete }) {
  const wrap = h('div', 'cook');
  const stage = h('div', 'cook-stage');
  const scene = h('div', 'cook-scene');
  stage.appendChild(scene);
  const side = h('div', 'cook-side panel');
  wrap.append(stage, side);
  root.appendChild(wrap);

  const state = {
    step: 0, scores: {}, wrong: 0, turns: 0, resting: false, restStart: 0,
    strokes: 0, cuts: [], boilStart: 0, boiling: false, done: false,
  };
  const qs = new URLSearchParams(location.search);
  if (qs.get('cookStep')) state.step = Math.max(0, Math.min(6, Number(qs.get('cookStep'))));
  let raf = 0;
  let cleanupFns = [];

  const STEPS = [
    { name: '认料', tip: '先认料，再动手。' },
    { name: '和面', tip: '手要顺着一个方向转，把面揉光。' },
    { name: '醒面', tip: '盖上湿布，等面自己松下来。' },
    { name: '擀面', tip: '擀面要匀，别只擀中间。' },
    { name: '切面', tip: '刀要稳，宽窄差不多。' },
    { name: '煮面', tip: '水开下面，面浮起来就捞。' },
  ];

  function setSide(title, tip, actionLabel, action, opts = {}) {
    side.innerHTML = '';
    side.appendChild(sectionTitle(title));
    side.appendChild(h('div', 'cook-tip', tip));
    if (opts.body) side.appendChild(opts.body);
    if (opts.meter) side.appendChild(opts.meter);
    if (actionLabel) {
      const b = button(actionLabel, action, 'primary');
      b.style.marginTop = '10px';
      b.disabled = !!opts.disabled;
      side.appendChild(b);
      side._action = b;
    }
    if (opts.tail) side.appendChild(opts.tail);
    // 每次重绘都是一套新的操作区，不能沿用上一步的按钮引用
    side._action = actionLabel ? side.querySelector('.btn') : null;
  }

  function stepDots() {
    const dots = h('div', 'cook-steps');
    STEPS.forEach((s, i) => {
      const d = h('span', 'cook-dot' + (i < state.step ? ' done' : i === state.step ? ' on' : ''));
      d.textContent = s.name;
      dots.appendChild(d);
    });
    return dots;
  }

  function baseSide(title, tip, actionLabel, action, opts = {}) {
    const body = h('div', '');
    body.appendChild(stepDots());
    if (opts.body) body.appendChild(opts.body);
    setSide(title, tip, actionLabel, action, { ...opts, body });
  }

  function advance(score, note) {
    state.scores[STEPS[state.step].name] = Math.round(score);
    state.step += 1;
    if (note) side.dataset.note = note;
    sfx.good();
    render();
  }

  function render() {
    if (state.done) return;
    clearScene();
    const s = state.step;
    if (s === 0) renderIngredients();
    else if (s === 1) renderKnead();
    else if (s === 2) renderRest();
    else if (s === 3) renderRoll();
    else if (s === 4) renderCut();
    else if (s === 5) renderBoil();
    else renderDone();
  }

  function clearScene() {
    scene.innerHTML = '';
    cancelAnimationFrame(raf);
    cleanupFns.forEach((f) => f());
    cleanupFns = [];
    side._action = null;
  }

  function addSprite(src, cls, style = {}) {
    const img = document.createElement('img');
    img.src = src;
    img.className = 'cook-sprite ' + cls;
    Object.assign(img.style, style);
    scene.appendChild(img);
    return img;
  }

  function chefLine(text) {
    scene.querySelector('.cook-chef')?.remove();
    const box = h('div', 'cook-chef');
    box.innerHTML = `<img src="/art/portrait/portrait_l1_noodle.png" alt="面食手艺人"><div><b>面食手艺人</b><span></span></div>`;
    box.querySelector('span').textContent = text;
    scene.appendChild(box);
    // 重新触发气泡弹出动画
    box.animate?.(
      [{ opacity: 0, transform: 'translateY(8px) scale(.97)' }, { opacity: 1, transform: 'translateY(0) scale(1)' }],
      { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' },
    );
    return box;
  }

  /* ------------------------------------------------------------ 1 认料 */
  function renderIngredients() {
    const kitchen = mountNoodleKitchen3D(scene, 'ingredients');
    cleanupFns.push(() => kitchen.destroy());
    const bowl = h('div', 'cook-bowl-chips');
    scene.appendChild(bowl);
    chefLine('和面不着急。先点一点每样料，弄清它为什么在这碗面里。');

    const chosen = [];
    const grid = h('div', 'ing-grid');
    const orderHint = h('div', 'cook-note', '按：面粉 → 蒿子籽粉 → 水 → 盐。点卡片可看详细说明。');

    function addToBowl(ing) {
      chosen.push(ing.id);
      const chip = h('span', 'bowl-chip');
      chip.innerHTML = `<img src="${ing.img}" alt="">${ing.name}`;
      bowl.appendChild(chip);
      kitchen.addIngredient(ing.id);
      sfx.pick();
      chefLine(ing.line);
    }

    function finishIngredients() {
      const score = Math.max(45, 100 - state.wrong * 12);
      baseSide('认料', '面、蒿子粉、水、盐，都齐了。', '开始和面', () => advance(score),
        { body: grid, tail: h('div', 'cook-note', `错手 ${state.wrong} 次。`) });
      side.querySelector('.cook-tip')?.appendChild(orderHint);
    }

    function tryAdd(ing) {
      if (chosen.includes(ing.id)) return;
      if (!ing.need) {
        state.wrong += 1;
        chefLine(ing.line);
        sfx.bad();
        return;
      }
      if (ORDER[chosen.length] !== ing.id) {
        state.wrong += 1;
        chefLine(ORDER[chosen.length] === 'water' ? '先有面，再添水。' : '顺序乱了，面就散了。');
        sfx.bad();
        return;
      }
      addToBowl(ing);
      const card = [...grid.children].find((c) => c.dataset.id === ing.id);
      card?.classList.add('got');
      if (chosen.length === ORDER.length) finishIngredients();
    }

    ING.forEach((ing) => {
      const c = h('button', 'ing-card');
      c.dataset.id = ing.id;
      c.innerHTML = `<img src="${ing.img}" alt=""><span>${ing.name}</span><em>查看</em>`;
      c.onclick = () => {
        const already = chosen.includes(ing.id);
        const body = h('div', 'ing-detail');
        body.innerHTML = `
          <div class="ing-detail-hd"><img src="${ing.img}" alt=""><div><b>${ing.name}</b><span>${ing.need ? '和面用料' : '另作调味，不加入面团'}</span></div></div>
          <section><h4>食材本身</h4><p>${ing.trait}</p></section>
          <section><h4>水土与生计</h4><p>${ing.geo}</p></section>
          <section><h4>为什么这样做</h4><p>${ing.why}</p></section>`;
        const actions = already
          ? [{ label: '知道了', cls: 'primary' }]
          : [
            { label: '再看看', cls: '' },
            {
              label: ing.need ? '按这道顺序加入' : '知道了，先不放',
              cls: 'primary',
              onClick: () => tryAdd(ing),
            },
          ];
        modal({ title: '认料 · ' + ing.name, body, closable: true, actions });
      };
      grid.appendChild(c);
    });

    baseSide('认料', '先认识每一样食材，再按顺序加入。', '', null, { body: grid });
    side.appendChild(orderHint);
  }

  /* ------------------------------------------------------------ 2 和面 */
  function renderKnead() {
    chefLine('按住面团来回揉。鼠标往哪儿走，面就往哪儿变；把面揉光，手也光了，才算和到。');

    const m = meter({ value: 0, target: 100 });
    const note = h('div', 'cook-note', '按住面团来回揉；按压和滑动都会改变 3D 面团形状。');
    baseSide('和面', '按住面团来回揉，揉够三圈的手感。', '', null, { body: note, meter: m });

    let finished = false;
    function finishKnead() {
      if (finished) return;
      finished = true;
      note.innerHTML = '<span class="good">面光了。</span>';
      chefLine('好，面光盆也光。盖上湿布醒一醒，面筋松下来，待会儿才擀得开。');
      const b = button('盖上湿布', () => advance(100), 'primary');
      b.style.marginTop = '10px';
      side.appendChild(b);
      side._action = b;
      sfx.good();
    }

    const kitchen = mountNoodleKitchen3D(scene, 'knead', {
      onKnead(p) {
        const pct = Math.min(100, Math.round(p * 100));
        m.set(pct);
        state.turns = p * 3;
        if (p > 0.35 && p < 0.42) chefLine('对，就这个劲道。别只揉一处，边上也要带到。');
      },
      onComplete: finishKnead,
    });
    cleanupFns.push(() => kitchen.destroy());
  }

  /* ------------------------------------------------------------ 3 醒面 */
  function renderRest() {
    const kitchen = mountNoodleKitchen3D(scene, 'rest');
    cleanupFns.push(() => kitchen.destroy());
    chefLine('醒面要等，急不得。盖上湿布，别让表面见风；面上的水分保住了，才擀得匀。');
    const m = meter({ value: 0, target: 62 });
    const note = h('div', 'cook-note', '盖上湿布，等五到七分钟的“手感时间”，再掀布。');
    const startBtn = button('盖上湿布', () => {
      state.resting = true;
      state.restStart = performance.now();
      kitchen.setCovered(true);
      startBtn.remove();
      chefLine('就让它静静歇着。咱们这儿干燥，湿布一盖，面就不容易起皮。');
      tick();
    }, 'primary');
    startBtn.style.marginTop = '10px';
    baseSide('醒面', '布盖严，别让面见风。', '', null, { body: note, meter: m });
    side.appendChild(startBtn);

    let ended = false;
    let lastAdvice = 0;
    function tick() {
      if (ended) return;
      const t = (performance.now() - state.restStart) / 1000;
      m.set(Math.min(100, t / 8 * 100));
      if (t > 3 && !lastAdvice) {
        lastAdvice = 1;
        chefLine('差不多让面松一口气。等它按上去慢慢回弹，就可以掀布了。');
      }
      if (t > 8) {
        ended = true;
        finishRest(55, '面醒过了头，有点软。');
        return;
      }
      raf = requestAnimationFrame(tick);
    }

    function finishRest(score, line) {
      ended = true;
      note.innerHTML = line;
      const old = side.querySelector('.btn');
      if (old) old.remove();
      const b = button('掀布，擀面', () => advance(score), 'primary');
      b.style.marginTop = '10px';
      side.appendChild(b);
      side._action = b;
      chefLine(score === 100 ? '正好，面松开了。接下来擀的时候，手要匀。' : line + ' 下回记着时辰。');
      sfx.good();
    }

    const reveal = button('掀布', () => {
      if (!state.resting) return;
      const t = (performance.now() - state.restStart) / 1000;
      const score = t >= 5 && t <= 7 ? 100 : t >= 3.5 && t <= 7.5 ? 82 : 58;
      const line = score === 100 ? '正好，面松开了。' : score === 82 ? '差一点，面还有点紧。' : '早了，面还没松透。';
      kitchen.setCovered(false);
      reveal.remove();
      finishRest(score, line);
    });
    reveal.style.marginTop = '8px';
    side.appendChild(reveal);
  }

  /* ------------------------------------------------------------ 4 擀面 */
  function renderRoll() {
    chefLine('擀面要匀，中间厚一点，边上薄一点。擀面杖来回走，别只压中间一处。');
    const note = h('div', 'cook-note', '按住 3D 擀面杖左右来回擀，擀满进度。');
    const m = meter({ value: 0, target: 100 });
    baseSide('擀面', '手要匀，别只擀中间。', '', null, { body: note, meter: m });

    let finished = false;
    let advised = false;
    function finishRoll() {
      if (finished) return;
      finished = true;
      note.innerHTML = '<span class="good">面擀匀了。</span>';
      chefLine('这张面擀得匀。接下来叠好、下刀，宽窄尽量一致，煮的时候才一起熟。');
      const b = button('切面', () => advance(100), 'primary');
      b.style.marginTop = '10px';
      side.appendChild(b);
      side._action = b;
      sfx.good();
    }

    const kitchen = mountNoodleKitchen3D(scene, 'roll', {
      onRoll(p) {
        m.set(Math.round(p * 100));
        state.strokes = p * 8;
        if (p > 0.45 && !advised) {
          advised = true;
          chefLine('对，边边角角也要带到。面张厚薄一致，切出来的条子才整齐。');
        }
      },
      onComplete: finishRoll,
    });
    cleanupFns.push(() => kitchen.destroy());
  }

  /* ------------------------------------------------------------ 5 切面 */
  function renderCut() {
    chefLine('刀要稳，宽窄差不多。照着面案上的金线一刀一刀切，别急着剁。');
    const note = h('div', 'cook-note', '在 3D 面张的金色参考线上按下鼠标，菜刀会落下。');
    const m = meter({ value: 0, target: 100 });
    baseSide('切面', '一刀一刀，别急。', '', null, { body: note, meter: m });

    let idx = 0;
    let devSum = 0;
    let finished = false;
    const kitchen = mountNoodleKitchen3D(scene, 'cut', {
      cutLines: CUT_LINES,
      onCut({ dev }) {
        if (finished) return;
        devSum += dev;
        idx += 1;
        state.cuts.push(dev);
        m.set(idx / CUT_LINES.length * 100);
        sfx.click();
        if (idx === 3) chefLine('对，就这样。切好后抖散，别让面条粘在一处。');
        if (idx >= CUT_LINES.length) {
          finished = true;
          const avg = devSum / CUT_LINES.length;
          const score = Math.max(50, Math.round(100 - avg * 420));
          note.innerHTML = score >= 90 ? '<span class="good">宽窄齐整。</span>' : '面切得有点不匀，煮的时候容易断。';
          chefLine(score >= 90 ? '宽窄齐整，好刀法。水快开了，准备下面。' : '宽窄略差一点，下回把刀扶稳。先下锅吧。');
          const b = button('下锅', () => advance(score), 'primary');
          b.style.marginTop = '10px';
          side.appendChild(b);
          side._action = b;
          sfx.good();
        }
      },
    });
    cleanupFns.push(() => kitchen.destroy());
  }

  /* ------------------------------------------------------------ 6 煮面 */
  function renderBoil() {
    const kitchen = mountNoodleKitchen3D(scene, 'boil');
    cleanupFns.push(() => kitchen.destroy());
    chefLine('水开下面，面浮起来就捞。煮过头，面就坨了；捞早了，面芯还硬。');
    const m = meter({ value: 0, target: 60 });
    const note = h('div', 'cook-note', '水开后把面下进 3D 铁锅，等面条浮起再捞。');
    const drop = button('下面', () => {
      state.boiling = true;
      state.boilStart = performance.now();
      kitchen.dropNoodles();
      drop.remove();
      chefLine('下面后轻轻拨一拨，别让面条沉底粘住。看，锅开了，面慢慢浮上来。');
      tick();
    }, 'primary');
    drop.style.marginTop = '10px';
    baseSide('煮面', '水开下面，面浮起来就捞。', '', null, { body: note, meter: m });
    side.appendChild(drop);

    let ended = false;
    let advised = false;
    function tick() {
      if (ended) return;
      const t = (performance.now() - state.boilStart) / 1000;
      m.set(Math.min(100, t / 7 * 100));
      if (t > 2.4 && !advised) {
        advised = true;
        chefLine('面条浮起来了。再滚一拍，用筷子能夹断、没有白芯，就正好。');
      }
      if (t > 7) {
        ended = true;
        finishBoil(55, '捞晚了，面有点坨。');
        return;
      }
      raf = requestAnimationFrame(tick);
    }

    function finishBoil(score, line) {
      ended = true;
      note.innerHTML = line;
      const old = side.querySelector('.btn');
      if (old) old.remove();
      const b = button('盛进碗里', () => advance(score), 'primary');
      b.style.marginTop = '10px';
      side.appendChild(b);
      side._action = b;
      chefLine(score === 100 ? '火候正好。捞进碗里，浇上臊子，趁热端给帮过忙的人。' : line + ' 下次盯着锅，别走开。');
      sfx.good();
    }

    const take = button('捞面', () => {
      if (!state.boiling) return;
      const t = (performance.now() - state.boilStart) / 1000;
      const score = t >= 3.5 && t <= 5.4 ? 100 : t >= 2.5 && t <= 6 ? 80 : 58;
      const line = score === 100 ? '正好，面浮起来了。' : score === 80 ? '早了半口气，面芯还有点硬。' : '火候差了点。';
      kitchen.scoop();
      take.remove();
      finishBoil(score, line);
    });
    take.style.marginTop = '8px';
    side.appendChild(take);
  }

  /* ------------------------------------------------------------ 7 完成 */
  function renderDone() {
    state.done = true;
    const kitchen = mountNoodleKitchen3D(scene, 'done');
    cleanupFns.push(() => kitchen.destroy());
    chefLine('一碗面，先给帮过忙的人。尝尝，这里头有麦香，也有蒿籽的清香。');
    const scores = Object.values(state.scores);
    const total = Math.round(scores.reduce((a, b) => a + b, 0) / Math.max(1, scores.length));
    side.innerHTML = '';
    side.appendChild(sectionTitle('一碗蒿子面'));
    side.appendChild(stepDots());
    const list = h('div', 'cook-score');
    for (const [k, v] of Object.entries(state.scores)) {
      const row = h('div', 'cook-score-row');
      row.innerHTML = `<span>${k}</span><b>${v}</b>`;
      list.appendChild(row);
    }
    side.appendChild(list);
    side.appendChild(h('div', 'cook-tip', `火候与手劲合起来 ${total} 分。`));
    const b = button('端上桌', () => {
      onComplete?.({
        title: '一碗蒿子面',
        line: total >= 85
          ? '面食手艺人尝了一口：「这碗面，能端给老人吃了。」'
          : '面食手艺人尝了一口：「能入口，下回手再稳一点。」',
        detail: `认料、和面、醒面、擀面、切面、煮面，合计 ${total} 分。`,
        score: total,
      });
      sfx.win();
    }, 'primary');
    b.style.marginTop = '12px';
    side.appendChild(b);
  }

  render();
  return () => {
    cancelAnimationFrame(raf);
    cleanupFns.forEach((f) => f());
  };
}
