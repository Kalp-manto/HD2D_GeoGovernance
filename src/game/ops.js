/** 作业台系统：点击场景点位 → 镜头俯冲 → 五种取证工具环绕该点位。
 *
 *  时间制：一次调查只有固定作业时段（默认 6），每次作业消耗 1 个时段，
 *  不再有预算，因此不会出现"前面把钱花光、后面没法治理"的问题。
 *  方式与点位匹配程度决定精度：最佳 ±3%（高）/ 次优 ±15%（中）/ 方法不当 ±45%（低）。
 *  访谈不在工具环内，改由场景 NPC 走访获得，且不消耗作业时段。
 */
import { h, button, sectionTitle, statRow, meter, clear } from '../ui/dom.js';
import { createHandbook } from './handbook.js';

export const METHODS = [
  {
    id: 'trench', name: '剖面开挖', icon: 'op_trench', tool: '铁铲 + 剖面刀',
    how: '垂直挖开 1–2 m，看土壤的层理、厚度与侵蚀界面',
    use: '沙丘、路基、田埂、梯田坎——凡是"层"能说明堆积与侵蚀的地方',
    desc: '挖开地表看层理、厚度与侵蚀界面',
  },
  {
    id: 'sample', name: '取样化验', icon: 'op_sample', tool: '土钻 + 样品瓶 + 便携化验箱',
    how: '取 0–20 cm 混合样，测粒径、含水率、含盐量、养分',
    use: '判断"物质本身是什么"的点位：沙丘表层、盐斑田、退水口',
    desc: '取土样水样送检，得到粒径、含水率、含盐量',
  },
  {
    id: 'instrument', name: '仪器读数', icon: 'op_instrument', tool: '风速仪 / 水位计 / 多参数水质仪',
    how: '架设仪器连续观测，记录动态数值与变化过程',
    use: '需要"动态量"的点位：路基风速、机井水位、河心溶解氧',
    desc: '架仪器连续观测风速、水位、流量',
  },
  {
    id: 'quadrat', name: '样方调查', icon: 'op_quadrat', tool: '1 m 样方框 + 计数表',
    how: '随机布 5 个样方，统计盖度、株数、成活率、生物量',
    use: '草地、灌木地、封育对比区——植被状态是主角的地方',
    desc: '划样方统计盖度、株数、成活率',
  },
  {
    id: 'remote', name: '遥感解译', icon: 'op_remote', tool: '无人机 + 多期影像',
    how: '比对两期影像，量测范围、方向与变化速率',
    use: '需要"变化趋势"的点位：沙丘移动、盐斑扩张、裸岩率、水华面积',
    desc: '比对多期影像，提取范围与变化趋势',
  },
];

const CONF = { best: { label: '高', pct: 3 }, ok: { label: '中', pct: 15 }, bad: { label: '低', pct: 45 } };

export function createLedger(slots = 6) {
  return { slots, used: 0, records: [] };
}

/** 每次作业消耗 1 个时段；已做过的组合不再消耗 */
export function costOf(ledger, pointId, methodId) {
  return ledger.records.some((r) => r.id === `${pointId}:${methodId}`) ? 0 : 1;
}

export function performOp(ledger, point, methodId, hints = []) {
  const method = METHODS.find((m) => m.id === methodId);
  const prev = ledger.records.find((r) => r.id === `${point.id}:${methodId}`);
  if (prev) return { rec: prev, cost: 0, again: true };
  if (ledger.used >= ledger.slots) {
    return { error: `本次调查的 ${ledger.slots} 个作业时段已经用完。走访村民不受时段限制，可以先去问人。` };
  }

  const y = point.yields?.[methodId];
  const hint = hints.find((h) => h.pointId === point.id && h.methodId === methodId);
  let rec;
  if (y) {
    const conf = CONF[y.tier] ?? CONF.ok;
    const pct = hint ? Math.max(1, Math.round(conf.pct * 0.6)) : conf.pct;
    rec = {
      id: `${point.id}:${methodId}`, pointId: point.id, pointName: point.name,
      methodId, methodName: method.name,
      key: y.key ?? null, label: y.label, value: y.value ?? null, unit: y.unit ?? '',
      text: y.text, why: (y.why ?? '') + (hint ? ` 村民提过这里的情况，取数更有针对性。` : ''),
      tier: y.tier,
      precision: pct, conf: conf.label,
      lo: y.value != null ? +(y.value * (1 - pct / 100)).toFixed(2) : null,
      hi: y.value != null ? +(y.value * (1 + pct / 100)).toFixed(2) : null,
      cost: 1, intel: hint?.text ?? null,
    };
  } else {
    rec = {
      id: `${point.id}:${methodId}`, pointId: point.id, pointName: point.name,
      methodId, methodName: method.name,
      key: null, label: '未获得有效指标', value: null, unit: '',
      text: `${point.name}的地表条件不适合${method.name}：${method.how}，在这里取不到可比较的数据，记录只能作定性参考。`,
      why: '方法选错了，钱没白花但时间白花了。',
      tier: 'bad', precision: 45, conf: '低', cost: 1,
    };
  }
  ledger.records.push(rec);
  ledger.used += 1;
  return { rec, cost: 1 };
}

/** 统计台账：高/中/低置信条数与指标覆盖。
 *  置信度只统计真正花时段的作业；走访所得的口述数据算覆盖，不算作业质量。
 */
export function ledgerStats(ledger, keys = []) {
  const field = ledger.records.filter((r) => r.source !== 'interview');
  const high = field.filter((r) => r.tier === 'best').length;
  const mid = field.filter((r) => r.tier === 'ok').length;
  const low = field.filter((r) => r.tier === 'bad').length;
  const got = new Set(ledger.records.map((r) => r.key).filter(Boolean));
  const cover = keys.filter((k) => got.has(k.key)).length;
  return {
    high, mid, low, cover,
    total: ledger.records.length,
    fieldTotal: field.length,
    interview: ledger.records.length - field.length,
  };
}

/* ------------------------------------------------------------------ UI */
export function fieldwork(ctx, cfg) {
  const { ui, scene, state } = ctx;
  const ledger = state.ledger || (state.ledger = createLedger(cfg.slots ?? 6));
  ledger.slots = cfg.slots ?? ledger.slots ?? 6;
  if (ledger.used == null) ledger.used = ledger.records.filter((r) => r.cost !== 0).length;
  const hints = () => state.clues?.hints || [];

  ui.appendChild(sectionTitle(cfg.title ?? '调查队作业台'));
  ui.appendChild(h('div', 'hint', cfg.intro
    ?? `队里只批到 ${ledger.slots} 个作业时段。先选一处下手——同一处地方，只有一两种查法问得出实话。`));
  ui.appendChild(h('div', 'hint', '走访村民不占作业时段；他们记得的自然变化和旧账，往往能告诉你该往哪儿查。'));

  // ---- 初步判断（进入复盘）
  const HYPS = cfg.hypotheses ?? [];
  if (HYPS.length) {
    const hypBox = h('div', '');
    hypBox.appendChild(h('div', 'sub-label', '先押一个判断，等数据说话'));
    const hypCards = h('div', 'cards');
    hypBox.appendChild(hypCards);
    const paintHyp = () => {
      clear(hypCards);
      for (const hp of HYPS) {
        const cc = h('div', 'card' + (state.hypothesis === hp.id ? ' picked' : ''), hp.label);
        cc.style.cssText = 'flex:1 1 100%;font-size:11px;padding:5px 7px;min-width:0;';
        cc.onclick = () => { state.hypothesis = hp.id; paintHyp(); };
        hypCards.appendChild(cc);
      }
    };
    paintHyp();
    ui.appendChild(hypBox);
  }

  const slotRow = statRow('调查时段', '');
  const slotMeter = meter({ value: 0 });
  ui.append(slotRow, slotMeter);

  // 作业手册独立成右侧抽屉，不占作业台位置
  const book = createHandbook({ cfg, ledger, methods: METHODS });

  ui.appendChild(h('div', 'title-sm', '数据台账'));
  const ledgerList = h('div', 'ledger');
  ui.appendChild(ledgerList);

  const unknown = h('div', 'hint', '');
  ui.appendChild(unknown);

  const submit = button('提交调查卷宗', () => {
    const fieldCount = ledger.records.filter((r) => r.source !== 'interview').length;
    if (fieldCount < (cfg.minOps ?? 4)) {
      return ctx.toast(`台账太薄，队里不敢签字（至少 ${cfg.minOps ?? 4} 次作业）`, 'bad');
    }
    const st = ledgerStats(ledger, cfg.keys);
    const score = Math.max(20, Math.min(100,
      Math.round(38 + st.high * 9 + st.mid * 4 - st.low * 5)));
    ctx.credibility(Math.max(10, Math.min(100, Math.round(45 + st.high * 11 + st.mid * 4 - st.low * 7 + st.interview * 2))));
    state.stageData = state.stageData || {};
    state.stageData.fieldwork = st;
    ctx.done({
      score,
      label: `${st.fieldTotal} 次作业 · 高置信 ${st.high} 条`,
      detail: `用掉 ${ledger.used}/${ledger.slots} 个时段：高置信 ${st.high} 条、中 ${st.mid} 条、低置信 ${st.low} 条；另有 ${st.interview} 条口述线索，指标覆盖 ${st.cover}/${cfg.keys.length}。`,
    });
  }, 'primary');
  submit.style.marginTop = '10px';
  ui.appendChild(submit);

  function paint() {
    const left = ledger.slots - ledger.used;
    slotRow.set(`${ledger.used} / ${ledger.slots} 时段`, left === 0 ? 'bad' : left <= 2 ? 'warn' : '');
    slotMeter.set((ledger.used / ledger.slots) * 100, left === 0 ? 'bad' : left <= 2 ? 'warn' : '');

    clear(ledgerList);
    if (!ledger.records.length) {
      ledgerList.appendChild(h('div', 'hint', '台账还是空的——队里还没动手。'));
    }
    for (const r of ledger.records) {
      const row = h('div', 'ledger-row ' + r.tier + (r.source === 'interview' ? ' oral' : ''));
      const val = r.value == null ? r.label : `${r.value}${r.unit} ±${r.precision}%`;
      row.innerHTML = `<span class="pt">${r.pointName}</span>
        <span class="mt">${r.methodName}</span>
        <b>${val}</b>
        <em class="cf ${r.tier}">${r.conf}</em>`;
      ledgerList.appendChild(row);
    }
    const got = new Set(ledger.records.map((r) => r.key).filter(Boolean));
    const miss = cfg.keys.filter((k) => !got.has(k.key));
    unknown.innerHTML = miss.length
      ? `<span class="gold">尚未测到：</span>${miss.map((k) => k.name).join('、')}`
      : '<span class="good">关键指标已全部测到。可以在台账里核对，再提交。</span>';
    submit.disabled = ledger.records.filter((r) => r.source !== 'interview').length < (cfg.minOps ?? 4);
    book.refresh();
  }

  /* ------------------------------------------------------------ 俯冲 + 环绕 */
  let orbit = null;
  let raf = 0;
  let current = null;

  const panelW = () => (ui.getBoundingClientRect().width || 340) + 36;

  function removeOrbit(resetCam = true) {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    orbit?.remove();
    orbit = null;
    current = null;
    document.body.classList.remove('focus-mode');
    if (resetCam) scene.resetView();
    paint();
  }

  let guiding = false;

  function guideLines(point) {
    const y = point.yields || {};
    const good = METHODS.filter((m) => ['best', 'ok'].includes(y[m.id]?.tier));
    const names = good.slice(0, 2).map((m) => `「${m.name}」`);
    const tail = good.length
      ? `你打算用哪一手嘎嗷？我看${names.join('或')}更能问出实话，要不先试这个嘎嗷？`
      : '这地方不好测，先挑个能取到数的办法，别贪多嘎嗷？';
    const sub = (point.sub ?? point.desc ?? '').replace(/[。！？\s]+$/, '');
    const heard = hints().filter((x) => x.pointId === point.id);
    return [
      `${point.name}，到了嘎嗷！${sub ? sub + '嘎嗷。' : ''}`,
      '我先看了一圈，这儿的痕迹跟别处不太一样，站远了容易看走眼——你说，是不是得取一份对得上的数据嘎嗷？',
      ...(heard.length ? [`村里人提过：${heard[0].text}`] : []),
      tail,
    ];
  }

  function askGuide(point) {
    return new Promise((resolve) => {
      const lines = guideLines(point);
      let i = 0;
      const box = h('div', 'guide');
      box.innerHTML = `<img src="/art/sprite/crew_stand.png" alt="">
        <div class="gbody"><div class="gname">驻地调查员 · 虎子</div>
          <div class="gtext"></div></div>
        <button class="gnext">继续 ▸</button>`;
      const text = box.querySelector('.gtext');
      const next = box.querySelector('.gnext');
      const show = () => {
        text.textContent = lines[i];
        next.textContent = i >= lines.length - 1 ? '交给你了 ▸' : '继续 ▸';
      };
      next.onclick = () => {
        i += 1;
        if (i >= lines.length) { box.remove(); resolve(); return; }
        show();
      };
      show();
      (document.getElementById('hud') || document.body).appendChild(box);
    });
  }

  async function enter(spot, point) {
    if (orbit || guiding) return;
    guiding = true;
    if (book.el.classList.contains('open')) book.close();
    const target = point.focus ? scene.world(point.focus) : spot.pos;
    document.body.classList.add('focus-mode');
    current = { spot, point, anchor: target };
    // 虎子先走到点位旁，镜头再对准虎子
    const npcPos = await scene.moveNpcNear(target);
    await scene.focusOn(npcPos, { radius: point.focusRadius ?? 34,
      screen: { x: window.innerWidth / 2, y: window.innerHeight / 2 } });
    if (current?.spot !== spot) { guiding = false; return; }
    // 虎子先把观察与分析说完，玩家再选取样方式
    await askGuide(point);
    guiding = false;
    if (current?.spot !== spot) return;
    buildOrbit(spot, point, npcPos);
  }

  function buildOrbit(spot, point, anchor) {
    current = { spot, point, anchor };
    orbit = h('div', 'orbit-layer');
    const title = h('div', 'orbit-title');
    title.innerHTML = `<b>${point.name}</b><span>${point.sub ?? point.desc ?? ''}</span>`;
    const ring = h('div', 'orbit-ring');
    ring.style.backgroundImage = "url('/art/ui/orbit.png')";
    const pointHints = hints().filter((x) => x.pointId === point.id);
    const idleCaption = () => {
      caption.innerHTML = pointHints.length
        ? `<i>村民提到过这里：${pointHints[0].text}</i>`
        : '<i>五件家伙都在脚边，挑一件，问问这片地。</i>';
    };
    const caption = h('div', 'orbit-caption');
    idleCaption();
    const result = h('div', 'orbit-result');
    const tools = h('div', 'orbit-tools');
    const exit = h('button', 'orbit-exit', '收队');
    exit.onclick = () => removeOrbit();
    orbit.append(title, ring, tools, caption, result, exit);
    document.getElementById('hud').appendChild(orbit);

    const byId = {};
    for (const mt of METHODS) {
      const b = h('button', 'orbit-tool');
      b.innerHTML = `<img src="/art/ui/tool_${mt.id}.png" alt="">
        <span class="nm">${mt.name}</span>`;
      b.onmouseenter = () => {
        caption.innerHTML = `<b>${mt.name}</b><span class="t">工具：${mt.tool}</span>
          <p>${mt.how}。适合<b>${mt.use}</b>。</p>`;
      };
      b.onmouseleave = idleCaption;
      if (pointHints.some((x) => x.methodId === mt.id)) b.classList.add('hinted');
      b.onclick = () => useTool(mt, b);
      tools.appendChild(b);
      byId[mt.id] = b;
    }

    // 工具环尽量放大，同时避开右侧作业台、顶栏与底部说明条
    const cxs = window.innerWidth / 2;
    const cys = window.innerHeight / 2;
    const R = Math.max(150, Math.min(300,
      window.innerWidth - 16 - 348 - cxs - 120,
      cys - 152,
      window.innerHeight - cys - 118));
    ring.style.width = `${R * 2}px`;
    ring.style.height = `${R * 2}px`;
    ring.style.margin = `${-R}px 0 0 ${-R}px`;
    const place = () => {
      const p = scene.project(current?.anchor ?? spot.pos);
      const cx = p.x;
      const cy = p.y;
      ring.style.left = cx + 'px';
      ring.style.top = cy + 'px';
      title.style.left = cx + 'px';
      title.style.top = Math.max(72, cy - R - 54) + 'px';
      METHODS.forEach((mt, i) => {
        const a = -Math.PI / 2 + i / METHODS.length * Math.PI * 2;
        const b = byId[mt.id];
        b.style.left = (cx + Math.cos(a) * R) + 'px';
        b.style.top = (cy + Math.sin(a) * R) + 'px';
      });
      raf = requestAnimationFrame(place);
    };
    place();
    result.style.display = 'none';
  }

  function useTool(mt, btn) {
    const point = current?.point;
    const res = performOp(ledger, point, mt.id, hints());
    if (res.error) return ctx.toast(res.error, 'bad');
    paint();
    for (const b of orbit.querySelectorAll('.orbit-tool')) b.classList.remove('done');
    for (const mt2 of METHODS) {
      if (ledger.records.some((r) => r.pointId === point.id && r.methodId === mt2.id)) {
        orbit.querySelectorAll('.orbit-tool')[METHODS.indexOf(mt2)]?.classList.add('done');
      }
    }
    current.spot?.el?.classList.add('done');
    const r = res.rec;
    const box = orbit.querySelector('.orbit-result');
    const val = r.value == null ? '无有效指标' : `${r.value}${r.unit}`;
    box.className = 'orbit-result ' + r.tier;
    box.innerHTML = `<div class="hd">${r.methodName} · ${r.label}</div>
      <div class="big">${val}<small>${r.value == null ? '' : `±${r.precision}%`}</small></div>
      <div class="tx">${r.text}</div>
      ${r.why ? `<div class="wx">判读：${r.why}</div>` : ''}
      ${r.intel ? `<div class="wx intel">村民提示：${r.intel}</div>` : ''}
      <div class="cf">置信度 <b>${r.conf}</b> · 精度 ±${r.precision}%　剩余时段 ${ledger.slots - ledger.used}</div>
      <div class="acts"><button class="mini">再换一种方式</button><button class="mini ghost">离开作业点</button></div>`;
    box.querySelector('.mini').onclick = () => { box.style.display = 'none'; };
    box.querySelector('.ghost').onclick = () => removeOrbit();
    box.style.display = 'block';
    if (r.tier === 'best') ctx.toast('方法对路，这组数据靠得住', 'good');
    else if (r.tier === 'ok') ctx.toast('数据能用，只是精度有限', '');
    else ctx.toast('这一手白费了，只记个定性', 'bad');
    void btn;
  }

  const marks = new Map();
  for (const p of cfg.points) {
    const item = scene.addHotspot({
      id: p.id,
      at: p.at,
      tag: p.tag,
      onClick: (spot) => enter(spot, p),
    });
    marks.set(p.id, item);
    if (ledger.records.some((r) => r.pointId === p.id && r.source !== 'interview')) item.el.classList.add('done');
    if (hints().some((x) => x.pointId === p.id)) {
      item.el.classList.add('hinted');
      item.el.querySelector('.tag').textContent = `${p.tag} · 有口述线索`;
    }
  }

  // 走访回来时，作业台立即刷新台账与点位提示
  const onClue = () => {
    for (const p of cfg.points) {
      const item = marks.get(p.id);
      if (!item || !hints().some((x) => x.pointId === p.id)) continue;
      item.el.classList.add('hinted');
      item.el.querySelector('.tag').textContent = `${p.tag} · 有口述线索`;
    }
    paint();
  };
  window.addEventListener('geo-clue', onClue);

  const esc = (e) => { if (e.key === 'Escape' && orbit) removeOrbit(); };
  window.addEventListener('keydown', esc);

  paint();
  if (cfg.say) ctx.say(cfg.say);
  return () => {
    window.removeEventListener('geo-clue', onClue);
    window.removeEventListener('keydown', esc);
    removeOrbit(true);
    book.destroy();
  };
}
