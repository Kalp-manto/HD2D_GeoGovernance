/**
 * 加载进度层：直接复用 index.html 里的启动屏（#boot）。
 * 像素字体、金色进度条都是现成的，这里只负责「换标题 + 百分比 + 显隐」。
 */
const bootEl = () => document.getElementById('boot');

/** 显示加载层并设置初始进度（ratio 0..1） */
export function showLoading(title, ratio = 0) {
  const boot = bootEl();
  if (!boot) return;
  boot.classList.remove('hide');
  setLoading(title, ratio);
}

/** 更新标题与百分比 */
export function setLoading(title, ratio = 0) {
  const boot = bootEl();
  if (!boot) return;
  const pct = Math.max(0, Math.min(100, Math.round(ratio * 100)));
  const titleEl = boot.querySelector('.boot-title');
  if (titleEl && title) titleEl.textContent = title;
  const subEl = boot.querySelector('.boot-sub');
  if (subEl) subEl.textContent = `${pct}%`;
  const bar = boot.querySelector('.boot-bar i');
  if (bar) {
    // 启动屏默认是来回跑的装饰动画，这里换成真实进度
    bar.style.animation = 'none';
    bar.style.width = `${pct}%`;
  }
}

export function hideLoading() {
  bootEl()?.classList.add('hide');
}
