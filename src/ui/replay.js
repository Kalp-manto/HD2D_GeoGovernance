/** 决策回放：把玩家走过的分支按时间线摊开，标出每一步依据的数据与置信度。 */
import { h } from '../ui/dom.js';

export function replayTimeline(entries) {
  const wrap = h('div', 'timeline');
  if (!entries?.length) {
    wrap.appendChild(h('div', 'hint', '没有留下决策记录。'));
    return wrap;
  }
  entries.forEach((e, i) => {
    const row = h('div', 'tl-row');
    const dot = h('div', 'tl-dot ' + (e.kind || ''));
    const body = h('div', 'tl-body');
    body.innerHTML = `<div class="tl-hd"><span class="st">${e.stage ?? ''}</span>${e.title ?? ''}</div>
      ${e.detail ? `<div class="tl-dt">${e.detail}</div>` : ''}
      ${e.tag ? `<div class="tl-tag ${e.kind || ''}">${e.tag}</div>` : ''}`;
    row.append(dot, body);
    wrap.appendChild(row);
    if (i < entries.length - 1) wrap.appendChild(h('div', 'tl-line'));
  });
  return wrap;
}
