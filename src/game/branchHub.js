/** 关卡里的「搭把手」：村里的事都在这里，做完会留下记忆与徽章。
 *
 *  设计边界：
 *  - 不进入阶段机、不消耗作业时段、不改变任何环境判定；
 *  - 未和对应村民说过话时只显示一句世界内的话，不显示任务列表；
 *  - 记忆与徽章写入 longline.js，家乡关可独立读取。
 */
import { h, button, clear } from '../ui/dom.js';
import {
  BADGES, MEMORY_PAGES, grantReceipt, grantBadge, getMemoryPages, getBadges,
} from './longline.js';

const KIND_NAME = { 声音: '声音', 方子: '方子', 物件: '物件' };

export function createBranchHub({ level, state, toast }) {
  const branches = level.branches || [];
  if (!branches.length) return null;

  let view = 'list';
  let completing = false;

  const btn = h('button', 'branch-btn');
  const layer = h('div', 'branch-layer');
  layer.style.display = 'none';

  const panel = h('div', 'branch-panel panel');
  panel.innerHTML = `
    <div class="branch-head">
      <div class="branch-title"><b>搭把手</b><span>村里的事，不占作业时段</span></div>
      <div class="branch-tabs">
        <button class="branch-tab on" data-view="list">村里的事</button>
        <button class="branch-tab" data-view="bag">行囊</button>
      </div>
      <button class="branch-close" aria-label="关闭">×</button>
    </div>
    <div class="branch-body"></div>`;
  const body = panel.querySelector('.branch-body');
  const tabs = [...panel.querySelectorAll('.branch-tab')];
  layer.appendChild(panel);

  const unlocked = (b) => {
    try { return b.unlocked ? !!b.unlocked(state, level) : true; } catch (_) { return false; }
  };

  function refreshButton() {
    const done = branches.filter((b) => b.done?.()).length;
    btn.innerHTML = `<b>搭把手</b><span>${done ? `村里的事 · 已做 ${done}` : '村里的事'}</span>`;
  }

  function renderList() {
    clear(body);
    body.appendChild(h('div', 'branch-lead', '风沙不等报告，可村里人也有自己的日子要过。帮一把手，听一段旧事。'));
    for (const b of branches) {
      const ok = unlocked(b);
      const done = !!b.done?.();
      const card = h('div', 'branch-card' + (ok ? '' : ' locked') + (done ? ' done' : ''));
      card.innerHTML = `
        <div class="bc-main">
          <div class="bc-h"><b>${b.name}</b><em>${b.giver}</em></div>
          <p>${ok ? b.desc : `先和${b.giver}说说话，才知道这活儿从哪儿下手。`}</p>
          ${done ? '<span class="bc-done">做过了 · 记忆已收好</span>' : ''}
        </div>
        <div class="bc-go">${done ? '再做一遍' : ok ? '去看看' : '还没到时候'}</div>`;
      if (ok) card.onclick = () => openGame(b);
      body.appendChild(card);
    }
    const tips = h('div', 'branch-tip', '这些事不给调查加数，只把村里人的日子记下来。');
    body.appendChild(tips);
  }

  function renderBag() {
    clear(body);
    const pages = getMemoryPages();
    const badges = getBadges();
    body.appendChild(h('div', 'branch-lead', '带回来的东西都放在这本册子里。等回了家，再一页一页摊开。'));

    const pageBox = h('div', 'bag-pages');
    for (const p of pages) {
      const el = h('div', 'bag-page' + (p.complete ? ' on' : ''));
      el.innerHTML = `<div class="bp-h"><b>第 ${p.page} 页 · ${p.place}</b><em>${p.segment} ${p.segmentName}</em></div>
        <div class="bp-items">${p.receipts.map((r) => {
    const got = p.got.some((g) => g.id === r.id);
    return `<span class="bp-item${got ? ' got' : ''}"><i>${got ? '●' : '○'}</i>${r.name}<em>${KIND_NAME[r.kind] ?? r.kind}</em></span>`;
  }).join('')}</div>`;
      pageBox.appendChild(el);
    }
    body.appendChild(pageBox);

    body.appendChild(h('div', 'branch-sec', '徽章'));
    const badgeBox = h('div', 'bag-badges');
    for (const b of Object.values(BADGES)) {
      const got = badges.some((x) => x.id === b.id);
      const el = h('div', 'bag-badge' + (got ? ' on' : ''));
      el.innerHTML = `<img src="${got ? b.icon : '/art/ui/icon_lock.png'}" alt="">
        <div><b>${got ? b.name : '还没得到'}</b><span>${got ? b.desc : '做完村里的事，会留下一个念想。'}</span></div>`;
      badgeBox.appendChild(el);
    }
    body.appendChild(badgeBox);

    body.appendChild(h('div', 'branch-tip', '记忆册不给调查加数；它只决定回家以后，方案能不能想到村里人那一层。'));
  }

  function render() {
    tabs.forEach((t) => t.classList.toggle('on', t.dataset.view === view));
    if (view === 'bag') renderBag();
    else renderList();
    refreshButton();
  }

  function open() {
    view = 'list';
    layer.style.display = 'flex';
    render();
  }
  function close() {
    layer.style.display = 'none';
  }

  function openGame(b) {
    if (completing) return;
    close();
    const gl = h('div', 'game-layer');
    const box = h('div', 'game-box panel');
    const head = h('div', 'game-head');
    head.innerHTML = `<div><b>${b.name}</b><span>${b.giver}</span></div>
      <button class="game-close" aria-label="关闭">×</button>`;
    const content = h('div', 'game-content');
    box.append(head, content);
    gl.appendChild(box);
    document.getElementById('overlay').appendChild(gl);

    const destroy = () => {
      gl._cleanup?.();
      completing = false;
      gl.remove();
    };
    head.querySelector('.game-close').onclick = destroy;

    const finish = (result = {}) => {
      completing = false;
      const receiptMeta = b.receipt;
      const before = b.done?.();
      const r = receiptMeta ? grantReceipt(receiptMeta.id, {
        name: receiptMeta.name, kind: receiptMeta.kind, level: level.id, page: receiptMeta.page,
      }) : { isNew: false };
      const bg = b.badge ? grantBadge(b.badge) : { isNew: false };
      b.onFinished?.(result, { receiptNew: r.isNew, badgeNew: bg.isNew });
      showResult(content, b, result, r.isNew || !before, bg.isNew);
      refreshButton();
    };

    completing = true;
    Promise.resolve(b.mount({
      root: content, state, toast,
      close: destroy,
      onComplete: finish,
    })).then((cleanup) => {
      if (!gl.isConnected) {
        cleanup?.();
        return;
      }
      gl._cleanup = typeof cleanup === 'function' ? cleanup : null;
    }).catch(() => {
      toast?.('这段没接上，回村里再试', 'bad');
    });
  }

  function showResult(root, b, result, newMemory, newBadge) {
    clear(root);
    const wrap = h('div', 'game-result');
    const badge = b.badge ? BADGES[b.badge] : null;
    wrap.innerHTML = `
      <div class="gr-mark">${badge ? `<img src="${badge.icon}" alt="">` : ''}</div>
      <h3>${result.title ?? b.name}</h3>
      <p class="gr-line">${result.line ?? '这一趟，记下了。'}</p>
      ${result.detail ? `<p class="gr-detail">${result.detail}</p>` : ''}
      <div class="gr-items">
        ${newMemory && b.receipt ? `<span>记忆 · ${b.receipt.name}</span>` : ''}
        ${newBadge && badge ? `<span>徽章 · ${badge.name}</span>` : ''}
      </div>
      <div class="gr-acts">
        <button class="btn" data-act="again">再做一遍</button>
        <button class="btn primary" data-act="back">回村里</button>
      </div>`;
    wrap.querySelector('[data-act="again"]').onclick = () => {
      const gl = root.closest('.game-layer');
      gl?._cleanup?.();
      gl?.remove();
      completing = false;
      openGame(b);
    };
    wrap.querySelector('[data-act="back"]').onclick = () => {
      const gl = root.closest('.game-layer');
      gl?._cleanup?.();
      gl?.remove();
      completing = false;
      open();
    };
    root.appendChild(wrap);
  }

  btn.onclick = open;
  panel.querySelector('.branch-close').onclick = close;
  layer.addEventListener('click', (e) => { if (e.target === layer) close(); });
  for (const t of tabs) {
    t.onclick = () => { view = t.dataset.view; render(); };
  }
  const onClue = () => { if (layer.style.display !== 'none') render(); refreshButton(); };
  const onLongline = () => { refreshButton(); if (layer.style.display !== 'none') render(); };
  window.addEventListener('geo-clue', onClue);
  window.addEventListener('geo-longline', onLongline);

  document.getElementById('hud').appendChild(btn);
  document.getElementById('hud').appendChild(layer);
  refreshButton();

  return {
    el: layer,
    button: btn,
    open,
    close,
    refresh: render,
    // 调试入口：?branch=id 直接打开某个小游戏，不绕过奖励写入
    openBranch(id) {
      const b = branches.find((x) => x.id === id);
      if (b) openGame(b);
    },
    destroy() {
      window.removeEventListener('geo-clue', onClue);
      window.removeEventListener('geo-longline', onLongline);
      btn.remove();
      layer.remove();
    },
  };
}
