/** 极简合成音效（WebAudio 振荡器，无外部音频文件）。 */
let ctx = null;

function ac() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  return ctx;
}

function tone(freq, dur = 0.08, type = 'square', gain = 0.045, slide = 0) {
  try {
    const a = ac();
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, a.currentTime);
    if (slide) o.frequency.linearRampToValueAtTime(freq + slide, a.currentTime + dur);
    g.gain.setValueAtTime(gain, a.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
    o.connect(g).connect(a.destination);
    o.start();
    o.stop(a.currentTime + dur + 0.02);
  } catch (_) { /* 静音失败不影响游戏 */ }
}

export const sfx = {
  click: () => tone(520, 0.05, 'square', 0.03),
  pick: () => tone(760, 0.06, 'square', 0.035),
  good: () => { tone(660, 0.08); setTimeout(() => tone(880, 0.1), 70); },
  bad: () => tone(180, 0.16, 'sawtooth', 0.04, -60),
  win: () => { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.14), i * 90)); },
};
