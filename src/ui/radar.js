/** 四轴雷达结算图：不设总分，只给生态 / 经济 / 民生 / 韧性四条读数。 */
import { h } from '../ui/dom.js';

export function radarChart(axes, { size = 200 } = {}) {
  const wrap = h('div', 'radar-wrap');
  const W = 132;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = W;
  cv.className = 'radar-canvas';
  cv.style.width = size + 'px';
  cv.style.height = size + 'px';
  const g = cv.getContext('2d');
  g.imageSmoothingEnabled = false;

  const cx = W / 2;
  const cy = W / 2;
  const R = 48;
  const n = axes.length;
  const ang = (i) => -Math.PI / 2 + (i / n) * Math.PI * 2;

  // 背景网格
  g.clearRect(0, 0, W, W);
  for (const rr of [R, R * 0.72, R * 0.46, R * 0.2]) {
    g.beginPath();
    for (let i = 0; i <= n; i++) {
      const a = ang(i % n);
      const x = cx + Math.cos(a) * rr;
      const y = cy + Math.sin(a) * rr;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.strokeStyle = rr === R ? 'rgba(150,170,162,.55)' : 'rgba(104,124,118,.32)';
    g.lineWidth = 1;
    g.stroke();
  }
  for (let i = 0; i < n; i++) {
    const a = ang(i);
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
    g.strokeStyle = 'rgba(96,116,110,.4)';
    g.stroke();
  }

  // 数值多边形
  g.beginPath();
  axes.forEach((ax, i) => {
    const a = ang(i);
    const rr = R * Math.max(0, Math.min(1, ax.value / 100));
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr;
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
  });
  g.closePath();
  g.fillStyle = 'rgba(232,190,104,.26)';
  g.fill();
  g.strokeStyle = '#e8be68';
  g.lineWidth = 1.6;
  g.stroke();

  axes.forEach((ax, i) => {
    const a = ang(i);
    const rr = R * Math.max(0, Math.min(1, ax.value / 100));
    g.fillStyle = '#f2e6c8';
    g.fillRect(Math.round(cx + Math.cos(a) * rr) - 1, Math.round(cy + Math.sin(a) * rr) - 1, 3, 3);
  });

  wrap.appendChild(cv);

  const legend = h('div', 'radar-legend');
  for (const ax of axes) {
    const row = h('div', 'radar-row');
    row.innerHTML = `<span class="nm">${ax.name}</span>
      <span class="bar"><i style="width:${Math.max(2, Math.min(100, ax.value))}%"></i></span>
      <b>${Math.round(ax.value)}</b>`;
    legend.appendChild(row);
  }
  wrap.appendChild(legend);
  return wrap;
}

/** 分支结果的一句话标签 */
export function verdictOf(axes) {
  const eco = axes.find((a) => a.key === 'eco')?.value ?? 0;
  const risk = axes.find((a) => a.key === 'risk')?.value ?? 0;
  if (eco >= 70 && risk >= 70) return '治理有效且稳得住';
  if (eco >= 70) return '成效明显，但后劲不足';
  if (risk >= 70) return '守住了底线，成效有限';
  return '两头都没抓住';
}
