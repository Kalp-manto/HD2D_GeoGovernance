/** 极简 DOM 构建工具，统一像素风界面件的用法。 */

export function h(tag, cls, txt) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (txt !== undefined) e.textContent = txt;
  return e;
}

export function el(html) {
  const d = document.createElement('div');
  d.innerHTML = html.trim();
  return d.firstElementChild;
}

export function icon(name) {
  return `<i class="ico" style="background-image:url('/art/ui/icon_${name}.png')"></i>`;
}

export function panel(cls = '') {
  const p = h('div', 'stage-panel panel ' + cls);
  return p;
}

export function sectionTitle(text) {
  return h('div', 'title-sm', text);
}

export function button(label, onClick, cls = '') {
  const b = h('button', 'btn ' + cls);
  b.innerHTML = label;
  b.addEventListener('click', onClick);
  return b;
}

export function row(label, valueNode, cls = '') {
  const r = h('div', 'row ' + cls);
  const k = h('span', 'k', label);
  const v = h('span', 'v');
  if (typeof valueNode === 'string') v.innerHTML = valueNode;
  else if (valueNode) v.appendChild(valueNode);
  r.append(k, v);
  return r;
}

export function slider({ label, min, max, step = 1, value, unit = '', onInput, format, disabled = false }) {
  const wrap = h('div', 'slider-wrap');
  const head = h('div', 'stat');
  const name = h('span', '', label);
  const val = h('b', 'mono', '');
  head.append(name, val);
  const input = document.createElement('input');
  input.type = 'range';
  input.min = min; input.max = max; input.step = step; input.value = value;
  input.disabled = disabled;
  wrap.append(head, input);
  const paint = () => {
    const v = Number(input.value);
    val.textContent = (format ? format(v) : v) + unit;
  };
  input.addEventListener('input', () => { paint(); onInput?.(Number(input.value)); });
  paint();
  wrap.value = () => Number(input.value);
  wrap.set = (v) => { input.value = v; paint(); onInput?.(Number(input.value)); };
  wrap.input = input;
  return wrap;
}

export function meter({ value = 0, target = null, kind = '' }) {
  const m = h('div', 'meter ' + kind);
  const fill = h('i');
  fill.style.width = Math.max(0, Math.min(100, value)) + '%';
  m.appendChild(fill);
  if (target !== null) {
    const t = h('span', 'target');
    t.style.left = Math.max(0, Math.min(100, target)) + '%';
    m.appendChild(t);
  }
  m.set = (v, k) => {
    fill.style.width = Math.max(0, Math.min(100, v)) + '%';
    if (k !== undefined) m.className = 'meter ' + k;
  };
  return m;
}

export function statRow(label, value, kind = '') {
  const s = h('div', 'stat ' + kind);
  s.innerHTML = `<span>${label}</span><b>${value}</b>`;
  s.set = (v, k) => {
    s.querySelector('b').innerHTML = v;
    if (k !== undefined) s.className = 'stat ' + k;
  };
  return s;
}

/** 通用弹窗，返回 {root, close} */
export function modal({ title, body, actions = [], closable = false }) {
  const wrap = h('div', 'modal-wrap');
  const box = h('div', 'modal panel');
  if (title) box.appendChild(h('h3', '', title));
  const bodyEl = h('div', 'modal-body');
  if (typeof body === 'string') bodyEl.innerHTML = body;
  else if (body) bodyEl.appendChild(body);
  box.appendChild(bodyEl);
  const acts = h('div', 'actions');
  const close = () => wrap.remove();
  for (const a of actions) {
    const b = button(a.label, () => { a.onClick?.(close); if (a.close !== false) close(); }, a.cls);
    acts.appendChild(b);
  }
  if (actions.length) box.appendChild(acts);
  wrap.appendChild(box);
  if (closable) wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });
  document.getElementById('overlay').appendChild(wrap);
  return { root: wrap, box, close };
}

export function clear(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
}
