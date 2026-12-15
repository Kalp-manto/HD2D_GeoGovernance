/** 小游戏启动器：由 NPC 二次点击触发，不再有「搭把手」列表与行囊面板。
 *
 *  - openForNpc(npc)：按 npc.help.branchId 或 branches[].npcId 找到小游戏；
 *  - 奖励与结果页沿用旧版；行囊与徽章在人文手账附录里查看；
 *  - ?branch=id 调试入口保留，不绕过奖励写入。
 */
import { h, clear } from '../ui/dom.js';
import { BADGES, grantReceipt, grantBadge } from './longline.js';

export function createBranchRunner({ level, state, toast }) {
  const branches = level.branches || [];
  if (!branches.length) {
    return {
      helpInfo: () => ({ unlocked: false, done: false }),
      openForNpc() {},
      openBranch() {},
      destroy() {},
      el: null,
    };
  }

  let completing = false;

  const unlocked = (b) => {
    try { return b.unlocked ? !!b.unlocked(state, level) : true; } catch (_) { return false; }
  };
  const branchOf = (npc) => branches.find((b) => b.id === npc?.help?.branchId
    || b.npcId === npc?.id);

  function helpInfo(npc) {
    const b = branchOf(npc);
    if (!b) return { unlocked: false, done: false };
    return { unlocked: unlocked(b), done: !!b.done?.(), branchId: b.id };
  }

  function openForNpc(npc) {
    const b = branchOf(npc);
    if (!b) return;
    const info = helpInfo(npc);
    if (!info.unlocked) {
      toast?.('这活儿还没到时候，先把话说完', '');
      return;
    }
    openGame(b, npc.help?.busy ?? '');
  }

  function openGame(b, hint = '') {
    if (completing) return;
    const gl = h('div', 'game-layer');
    const box = h('div', 'game-box panel');
    const head = h('div', 'game-head');
    head.innerHTML = `<div><b>${b.name}</b><span>${b.giver}</span>
      ${hint ? `<p class="game-hint">${hint}</p>` : ''}</div>
      <button class="game-close" aria-label="关闭">×</button>`;
    const content = h('div', 'game-content');
    box.append(head, content);
    gl.appendChild(box);
    document.getElementById('overlay').appendChild(gl);

    const destroy = () => {
      gl._cleanup?.();
      completing = false;
      gl.remove();
      window.dispatchEvent(new CustomEvent('geo-npc'));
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
      window.dispatchEvent(new CustomEvent('geo-npc'));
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
      window.dispatchEvent(new CustomEvent('geo-npc'));
    };
    root.appendChild(wrap);
  }

  return {
    el: null,
    helpInfo,
    openForNpc,
    openBranch(id) {
      const b = branches.find((x) => x.id === id);
      if (b) openGame(b);
    },
    destroy() {},
  };
}
