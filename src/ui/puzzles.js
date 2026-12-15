/** 可复用的玩法组件：配对、排序、多选、判定盘。 */
import { h, button, modal } from './dom.js';

/** 配对玩法（连连看）：点左列 → 点右列 */
export function matchPuzzle({ lefts, rights, pairs, title }) {
  const el = h('div', '');
  const state = { sel: null, errors: 0, done: 0 };
  const total = Object.keys(pairs).length;

  const wrap = h('div', '');
  wrap.style.cssText = 'display:flex;gap:8px;';
  const colL = h('div', ''); colL.style.cssText = 'flex:1;display:flex;flex-direction:column;gap:6px;';
  const colR = h('div', ''); colR.style.cssText = 'flex:1;display:flex;flex-direction:column;gap:6px;';
  wrap.append(colL, colR);

  const mk = (txt, side, id) => {
    const c = h('div', 'card', txt);
    c.style.cssText = 'flex:none;min-width:0;font-size:11px;padding:6px 7px;';
    c.dataset.id = id;
    c.dataset.side = side;
    c.addEventListener('click', () => pick(c, side, id));
    return c;
  };
  lefts.forEach((l) => colL.appendChild(mk(l.text, 'l', l.id)));
  rights.forEach((r) => colR.appendChild(mk(r.text, 'r', r.id)));

  function pick(card, side, id) {
    if (card.classList.contains('ok')) return;
    if (side === 'l') {
      colL.querySelectorAll('.card').forEach((c) => c.classList.remove('picked'));
      card.classList.add('picked');
      state.sel = { card, id };
      return;
    }
    if (!state.sel) return;
    const leftId = state.sel.id;
    if (pairs[leftId] === id) {
      state.sel.card.className = 'card ok';
      card.className = 'card ok';
      state.done += 1;
      state.sel = null;
      if (state.done === total) el.dispatchEvent(new CustomEvent('solved'));
    } else {
      state.errors += 1;
      card.classList.add('no');
      setTimeout(() => card.classList.remove('no'), 500);
      state.sel.card.classList.remove('picked');
      state.sel = null;
    }
  }

  el.append(wrap);
  el.match = state;
  el.total = total;
  return el;
}

/** 排序玩法：从池里点选进入序列，再点序列里的卡片移出 */
export function orderPuzzle({ items, correct, hint }) {
  const el = h('div', '');
  const order = [];
  const pool = h('div', 'cards');
  const slots = h('div', '');
  slots.style.cssText = 'min-height:34px;border:1px dashed #46564f;padding:6px;display:flex;flex-wrap:wrap;gap:5px;margin:6px 0;';
  const tip = h('div', 'hint', hint || '按时间先后排好。');
  el.append(pool, slots, tip);

  const paint = () => {
    pool.innerHTML = '';
    slots.innerHTML = '';
    items.forEach((it) => {
      if (order.includes(it.id)) return;
      const c = h('div', 'card', it.text);
      c.style.cssText = 'flex:1 1 calc(50% - 7px);min-width:0;font-size:11px;padding:6px;';
      c.onclick = () => { order.push(it.id); paint(); };
      pool.appendChild(c);
    });
    order.forEach((id, i) => {
      const it = items.find((x) => x.id === id);
      const c = h('div', 'card picked', `${i + 1}. ${it.text}`);
      c.style.cssText = 'flex:1 1 100%;font-size:11px;padding:5px 6px;min-width:0;';
      c.onclick = () => { order.splice(i, 1); paint(); };
      slots.appendChild(c);
    });
    el.dispatchEvent(new CustomEvent('change'));
  };
  paint();
  el.order = order;
  el.check = () => correct.every((id, i) => order[i] === id);
  return el;
}

/** 多选玩法：选出规定数量的措施 */
export function pickPuzzle({ items, mustInclude, mustExclude, max }) {
  const el = h('div', 'cards');
  const picked = new Set();
  for (const it of items) {
    const c = h('div', 'card', it.text);
    c.style.cssText = 'flex:1 1 calc(50% - 7px);min-width:0;font-size:11px;padding:6px;';
    c.onclick = () => {
      if (picked.has(it.id)) picked.delete(it.id);
      else if (picked.size < max) picked.add(it.id);
      c.classList.toggle('picked', picked.has(it.id));
      el.dispatchEvent(new CustomEvent('change'));
    };
    el.appendChild(c);
  }
  el.picked = picked;
  el.ok = () => mustInclude.every((id) => picked.has(id))
    && ![...picked].some((id) => mustExclude.includes(id))
    && picked.size === max;
  return el;
}

/** 判定盘：自然 vs 人为权重 */
export function weightDial({ min = 0, max = 100, value = 50, left = '自然', right = '人为' }) {
  const el = h('div', '');
  const label = h('div', 'stat');
  label.innerHTML = `<span>${left} / ${right} 权重</span><b class="mono">${value}</b>`;
  const input = document.createElement('input');
  input.type = 'range'; input.min = min; input.max = max; input.value = value; input.step = 1;
  const bar = h('div', 'meter');
  bar.innerHTML = '<i></i>';
  const legend = h('div', 'hint');
  const paint = () => {
    const v = Number(input.value);
    label.querySelector('b').textContent = `${v} / ${100 - v}`;
    bar.querySelector('i').style.width = v + '%';
    legend.textContent = `${left} ${v}%　·　${right} ${100 - v}%`;
  };
  input.addEventListener('input', paint);
  el.append(label, input, bar, legend);
  el.value = () => Number(input.value);
  paint();
  return el;
}

export function explain(title, body, cb) {
  modal({ title, body, actions: [{ label: '继续', onClick: () => cb?.() }] });
}
