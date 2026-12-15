/**
 * 随行作业手册：右侧抽屉 + 像素书页。
 * - 未取样的条目在书上打问号；
 * - 取样过的条目给出该点的判读（好/一般/不合适 + 原因）。
 * 与作业台独立，任何时候都能拉出来翻。
 */
import { h, clear } from '../ui/dom.js';

const TIER = {
  best: { mark: '高', cls: 'best' },
  ok: { mark: '中', cls: 'ok' },
  bad: { mark: '低', cls: 'bad' },
};

export function createHandbook({ cfg, ledger, methods, title = '随行作业手册' }) {
  const points = cfg.points || [];
  const keys = cfg.keys || [];

  const tab = h('button', 'hb-tab');
  tab.innerHTML = '<span>作业手册</span>';

  const drawer = h('aside', 'hb-drawer');
  drawer.innerHTML = `
    <div class="hb-book">
      <div class="hb-spine"></div>
      <div class="hb-leaf">
        <div class="hb-page"></div>
        <div class="hb-nav">
          <button class="hb-arrow hb-prev" aria-label="上一页">‹</button>
          <span class="hb-no"></span>
          <button class="hb-arrow hb-next" aria-label="下一页">›</button>
        </div>
      </div>
      <div class="hb-flip"></div>
    </div>`;

  const pageWrap = drawer.querySelector('.hb-page');
  const leaf = drawer.querySelector('.hb-leaf');
  const flipLayer = drawer.querySelector('.hb-flip');
  const noEl = drawer.querySelector('.hb-no');
  const prevBtn = drawer.querySelector('.hb-prev');
  const nextBtn = drawer.querySelector('.hb-next');

  let idx = 0;
  let turning = false;

  const recOf = (pid, mid) => ledger.records.find((r) => r.pointId === pid && r.methodId === mid);

  function overviewPage() {
    const got = new Set(ledger.records.map((r) => r.key).filter(Boolean));
    const field = ledger.records.filter((r) => r.source !== 'interview');
    const oral = ledger.records.filter((r) => r.source === 'interview');
    const high = field.filter((r) => r.tier === 'best').length;
    const mid = field.filter((r) => r.tier === 'ok').length;
    const low = field.filter((r) => r.tier === 'bad').length;
    return `
      <div class="hb-kicker">总览 · 本次调查</div>
      <h3>${title}</h3>
      <p class="hb-lead">这本书只记两件事：哪些项目还没测，已经测出来的数据该怎么读。</p>
      <div class="hb-sec">待测项目</div>
      <ul class="hb-keys">
        ${keys.map((k) => {
          const done = got.has(k.key);
          return `<li class="${done ? 'done' : 'unk'}"><i>${done ? '✓' : '?'}</i>
            <b>${k.name}</b><span>${done ? '已测到' : '书上还空着'}</span></li>`;
        }).join('')}
      </ul>
      <div class="hb-sec">台账</div>
      <p class="hb-note">高 <b>${high}</b> 条 · 中 <b>${mid}</b> 条 · 低 <b>${low}</b> 条，
        共动用了 <b>${ledger.used}</b> 个作业时段。</p>
      <p class="hb-note">另有 <b>${oral.length}</b> 条村民口述线索，不计入时段。
        ${oral.length ? '口述来源已标在点位页。' : '去村里走走，有些账只在人嘴里。'}</p>
      <p class="hb-note">翻到后面，一页一个点位。</p>`;
  }

  function pointPage(i) {
    const p = points[i];
    const oral = ledger.records.filter((r) => r.pointId === p.id && r.source === 'interview');
    const rows = methods.map((mt) => {
      const rec = recOf(p.id, mt.id);
      if (!rec) {
        return `<li class="hb-line unk">
          <span class="hb-mark">?</span>
          <div><b>${mt.name}</b><em>尚未取样 · 书上还是空白</em></div>
        </li>`;
      }
      const t = TIER[rec.tier] || TIER.ok;
      const val = rec.value == null ? '无有效指标' : `${rec.value}${rec.unit}`;
      return `<li class="hb-line ${t.cls}">
        <span class="hb-mark">${t.mark}</span>
        <div>
          <b>${mt.name}</b>
          <em>${val}${rec.value == null ? '' : ` ±${rec.precision}%`} · 置信${rec.conf}</em>
          <p>${rec.why || rec.text}</p>
        </div>
      </li>`;
    }).join('');
    return `
      <div class="hb-kicker">点位 ${String(i + 1).padStart(2, '0')} / ${String(points.length).padStart(2, '0')}</div>
      <h3>${p.name}</h3>
      <p class="hb-lead">${p.tag || ''}${p.sub ? ' · ' + p.sub : ''}</p>
      <div class="hb-sec">取样与解读</div>
      <ul class="hb-lines">${rows}</ul>
      ${oral.length ? `<div class="hb-sec">口述线索</div>
        <ul class="hb-lines">${oral.map((r) => `<li class="hb-line ok">
          <span class="hb-mark">述</span>
          <div><b>${r.pointName} · 走访</b>
            <em>${r.value == null ? r.label : `${r.value}${r.unit} ±${r.precision}%`}</em>
            <p>${r.text}</p></div></li>`).join('')}</ul>` : ''}`;
  }

  const pageCount = points.length + 1;

  function render() {
    pageWrap.innerHTML = idx === 0 ? overviewPage() : pointPage(idx - 1);
    noEl.textContent = `${idx + 1} / ${pageCount}`;
    prevBtn.disabled = idx === 0;
    nextBtn.disabled = idx >= pageCount - 1;
  }

  function turn(dir) {
    if (turning) return;
    const next = idx + dir;
    if (next < 0 || next >= pageCount) return;
    turning = true;
    flipLayer.innerHTML = `<div class="hb-face">${pageWrap.innerHTML}</div>`;
    flipLayer.className = 'hb-flip on ' + (dir > 0 ? 'turn-next' : 'turn-prev');
    const swap = () => { idx = next; render(); };
    setTimeout(swap, 240);
    setTimeout(() => {
      flipLayer.className = 'hb-flip';
      flipLayer.innerHTML = '';
      turning = false;
    }, 560);
  }

  prevBtn.onclick = () => turn(-1);
  nextBtn.onclick = () => turn(1);
  tab.onclick = () => toggle();

  function open() {
    drawer.classList.add('open');
    tab.classList.add('open');
    render();
  }
  function close() {
    drawer.classList.remove('open');
    tab.classList.remove('open');
  }
  function toggle() {
    if (drawer.classList.contains('open')) close(); else open();
  }

  function refresh() {
    if (idx >= pageCount) idx = pageCount - 1;
    render();
  }

  const mount = document.getElementById('hud') || document.body;
  mount.append(tab, drawer);
  render();

  return {
    el: drawer,
    tab,
    open,
    close,
    toggle,
    refresh,
    destroy() { tab.remove(); drawer.remove(); },
    jumpToPoint(pid) {
      const i = points.findIndex((p) => p.id === pid);
      if (i >= 0) { idx = i + 1; if (drawer.classList.contains('open')) render(); }
    },
  };
}
