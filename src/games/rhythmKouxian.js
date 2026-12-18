/** 口弦合奏：四根弦的小音游。
 *
 *  素材：public/audio/kouxian_loop.wav（自制合成音频）与
 *  public/audio/kouxian_chart.json（与音频同一份旋律生成的谱面）；
 *  图像为 public/art/game 下的自制像素图。
 */
import { h, button } from '../ui/dom.js';
import { sfx } from '../engine/audio.js';

const W = 960;
const H = 540;
const LANES = [
  { key: 'D', label: 'D' },
  { key: 'F', label: 'F' },
  { key: 'J', label: 'J' },
  { key: 'K', label: 'K' },
];
const LANE_W = 96;
const NOTE_FALL = 1.85;
const HIT_Y = H - 112;

export async function mountKouxian({ root, onComplete, toast }) {
  const wrap = h('div', 'rhythm');
  const hud = h('div', 'rhythm-hud');
  hud.innerHTML = `<span>合拍 <b class="sc">0</b></span>
    <span>连上 <b class="cb">0</b></span>
    <span>准度 <b class="ac">—</b></span>
    <span class="sp"></span>
    <span class="hint">老村长的调子 · 四根弦</span>`;
  const stage = h('div', 'rhythm-stage');
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  stage.appendChild(canvas);

  const keysRow = h('div', 'rhythm-keys');
  const keyEls = LANES.map((l) => {
    const k = h('div', 'rhythm-key', l.label);
    keysRow.appendChild(k);
    return k;
  });
  stage.appendChild(keysRow);

  const start = h('div', 'rhythm-start');
  start.innerHTML = `<h4>老村长的口弦</h4>
    <p>簧片装回去了，老村长起调，虎子跟着哼。你接第三段——别抢，也别掉队。</p>
    <div class="keys">${LANES.map((l) => `<span>${l.key}</span>`).join('')}</div>
    <p class="hint">四根弦依次落在手边。</p>`;
  const startBtn = button('接上这段调子', () => begin(), 'primary');
  start.appendChild(startBtn);
  stage.appendChild(start);

  wrap.append(hud, stage);
  root.appendChild(wrap);

  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  let chart = null;
  let bg = null;
  let noteGold = null;
  let harp = null;
  try {
    const [c, b, g, hp] = await Promise.all([
      fetch('/audio/kouxian_chart.json').then((r) => r.json()),
      loadImage('/art/game/kouxian_bg.png'),
      loadImage('/art/game/note_gold.png'),
      loadImage('/art/game/kouxian_harp.png'),
    ]);
    chart = c; bg = b; noteGold = g; harp = hp;
  } catch (_) {
    startBtn.disabled = true;
    start.querySelector('p').textContent = '谱子没找着，先回村里问问。';
  }

  const audio = new Audio('/audio/kouxian_loop.wav');
  audio.preload = 'auto';

  const state = {
    running: false, finished: false, startAt: 0, fallback: false,
    score: 0, combo: 0, maxCombo: 0, perfect: 0, good: 0, miss: 0, judged: new Set(),
    particles: [], flash: [0, 0, 0, 0],
  };

  let raf = 0;
  let destroyed = false;

  function now() {
    if (!state.running) return 0;
    if (!state.fallback) return audio.currentTime;
    return (performance.now() - state.startAt) / 1000;
  }

  function begin() {
    if (!chart || state.running) return;
    start.remove();
    state.running = true;
    state.finished = false;
    audio.currentTime = 0;
    const p = audio.play();
    if (p?.catch) {
      p.catch(() => {
        state.fallback = true;
        state.startAt = performance.now();
      });
    }
    audio.onerror = () => { state.fallback = true; state.startAt = performance.now(); };
    sfx.pick();
    loop();
  }

  function laneX(i) {
    return W / 2 + (i - 1.5) * LANE_W;
  }

  function judge(t) {
    const n = now();
    let best = null;
    let bestDt = Infinity;
    for (let i = 0; i < chart.notes.length; i++) {
      if (state.judged.has(i)) continue;
      const note = chart.notes[i];
      if (note.lane !== t) continue;
      const dt = Math.abs(note.t - n);
      if (dt < bestDt) { bestDt = dt; best = i; }
    }
    if (best == null) return;
    if (bestDt <= 0.085) hit(best, 'perfect');
    else if (bestDt <= 0.165) hit(best, 'good');
    else if (bestDt <= 0.28) hit(best, 'good');
  }

  function hit(i, kind) {
    state.judged.add(i);
    if (kind === 'perfect') {
      state.perfect += 1; state.score += 100 + state.combo * 4; state.combo += 1;
      state.flash = [1, 0.92, 0.55, 0.9];
      sfx.pick();
    } else {
      state.good += 1; state.score += 55 + state.combo * 2; state.combo += 1;
      state.flash = [0.5, 0.8, 0.55, 0.6];
      sfx.click();
    }
    state.maxCombo = Math.max(state.maxCombo, state.combo);
    const lane = chart.notes[i].lane;
    state.particles.push({
      x: laneX(lane), y: HIT_Y, vx: (Math.random() - 0.5) * 220,
      vy: -120 - Math.random() * 160, life: 0.6, max: 0.6, kind,
    });
    paintHud();
  }

  function missNote(i) {
    state.judged.add(i);
    state.miss += 1;
    state.combo = 0;
    paintHud();
  }

  function paintHud() {
    hud.querySelector('.sc').textContent = state.score;
    hud.querySelector('.cb').textContent = state.combo;
    const total = state.perfect + state.good + state.miss;
    hud.querySelector('.ac').textContent = total
      ? `${Math.round((state.perfect + state.good * 0.6) / total * 100)}%` : '—';
  }

  function loop() {
    if (destroyed) return;
    const n = now();
    draw(n);
    if (state.running && !state.finished) {
      for (let i = 0; i < chart.notes.length; i++) {
        const note = chart.notes[i];
        if (!state.judged.has(i) && n > note.t + 0.24) missNote(i);
      }
      if (n > chart.duration - 0.15) finish();
    }
    raf = requestAnimationFrame(loop);
  }

  function draw(n) {
    ctx.clearRect(0, 0, W, H);
    if (bg) ctx.drawImage(bg, 0, 0, W, H);
    else { ctx.fillStyle = '#12181a'; ctx.fillRect(0, 0, W, H); }

    // 沙尘光带
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, 'rgba(10,14,16,.10)');
    grad.addColorStop(1, 'rgba(10,14,16,.55)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // 四根弦
    for (let i = 0; i < 4; i++) {
      const x = laneX(i);
      ctx.fillStyle = 'rgba(20, 26, 26, .34)';
      ctx.fillRect(x - LANE_W / 2 + 6, 0, LANE_W - 12, H);
      ctx.strokeStyle = state.flash[i] > 0 ? 'rgba(255, 226, 150, .9)' : 'rgba(226, 200, 140, .28)';
      ctx.lineWidth = state.flash[i] > 0 ? 3 : 1;
      ctx.beginPath();
      ctx.moveTo(x, 18);
      ctx.lineTo(x, HIT_Y + 8);
      ctx.stroke();
      ctx.fillStyle = state.flash[i] > 0 ? 'rgba(232,190,104,.16)' : 'rgba(0,0,0,0)';
      ctx.fillRect(x - LANE_W / 2 + 6, 0, LANE_W - 12, H);
      state.flash[i] = Math.max(0, state.flash[i] - 0.08);
    }

    // 命中线
    ctx.strokeStyle = 'rgba(232, 190, 104, .75)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(W / 2 - LANE_W * 2 + 10, HIT_Y);
    ctx.lineTo(W / 2 + LANE_W * 2 - 10, HIT_Y);
    ctx.stroke();
    ctx.setLineDash([]);

    // 音符
    for (let i = 0; i < chart.notes.length; i++) {
      if (state.judged.has(i)) continue;
      const note = chart.notes[i];
      const dt = note.t - n;
      if (dt > NOTE_FALL || dt < -0.3) continue;
      const y = HIT_Y - dt / NOTE_FALL * (HIT_Y - 40);
      const x = laneX(note.lane);
      const img = noteGold;
      if (img) ctx.drawImage(img, x - 17, y - 9, 34, 18);
      else {
        ctx.fillStyle = '#e8be68';
        ctx.fillRect(x - 16, y - 8, 32, 16);
      }
    }

    // 口弦
    if (harp) {
      ctx.globalAlpha = 0.9;
      ctx.drawImage(harp, W / 2 - 64, H - 118, 128, 128);
      ctx.globalAlpha = 1;
    }

    // 粒子
    for (const p of state.particles) {
      p.life -= 1 / 60;
      p.x += p.vx / 60;
      p.y += p.vy / 60;
      p.vy += 420 / 60;
      if (p.life <= 0) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.kind === 'perfect' ? '#ffe6a6' : '#b8d8a8';
      ctx.fillRect(p.x, p.y, 4, 4);
    }
    state.particles = state.particles.filter((p) => p.life > 0);
    ctx.globalAlpha = 1;

    // 连击
    if (state.combo >= 4) {
      ctx.fillStyle = 'rgba(255, 232, 170, .92)';
      ctx.font = 'bold 24px "Fusion Pixel 12px Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${state.combo} 连`, W / 2, 86);
      ctx.textAlign = 'left';
    }
  }

  function finish() {
    state.finished = true;
    state.running = false;
    try { audio.pause(); } catch (_) {}
    const total = state.perfect + state.good + state.miss;
    const acc = total ? (state.perfect + state.good * 0.6) / total : 0;
    const grade = acc >= 0.92 ? 'S' : acc >= 0.8 ? 'A' : acc >= 0.65 ? 'B' : 'C';
    const overlay = h('div', 'rhythm-finish');
    overlay.innerHTML = `<h4>这一段合上了 · ${grade}</h4>
      <p>合拍 ${state.score} · 连上 ${state.maxCombo} · 准度 ${Math.round(acc * 100)}%</p>
      <p class="hint">${grade === 'S' || grade === 'A'
    ? '老村长点点头，把口弦往你手里一塞。'
    : '老村长笑了一下，说再练练也不迟。'}</p>`;
    const done = button('收起口弦', () => {
      const line = grade === 'S' || grade === 'A'
        ? '老村长把口弦递过来：「这段调子，带回去给你奶奶听听。」'
        : '老村长把口弦递过来：「调子不怕慢，怕的是没人接。」';
      onComplete?.({
        title: '一段口弦',
        line,
        detail: `合拍 ${state.score} · 连上 ${state.maxCombo} · 准度 ${Math.round(acc * 100)}%（${grade}）`,
        score: state.score,
        grade,
        accuracy: acc,
      });
    }, 'primary');
    overlay.appendChild(done);
    stage.appendChild(overlay);
    paintHud();
    sfx.win();
  }

  function onKey(e) {
    if (!state.running) return;
    const i = LANES.findIndex((l) => l.key === e.key.toUpperCase());
    if (i < 0) return;
    e.preventDefault();
    if (e.repeat) return;
    keyEls[i].classList.add('on');
    setTimeout(() => keyEls[i].classList.remove('on'), 90);
    judge(i);
  }

  function onPointer(e) {
    if (!state.running) return;
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width * W;
    const y = (e.clientY - rect.top) / rect.height * H;
    if (y < H * 0.35) return;
    const i = Math.max(0, Math.min(3, Math.round((x - W / 2) / LANE_W + 1.5)));
    keyEls[i].classList.add('on');
    setTimeout(() => keyEls[i].classList.remove('on'), 90);
    judge(i);
  }

  window.addEventListener('keydown', onKey);
  canvas.addEventListener('pointerdown', onPointer);

  return () => {
    destroyed = true;
    cancelAnimationFrame(raf);
    try { audio.pause(); } catch (_) {}
    window.removeEventListener('keydown', onKey);
    canvas.removeEventListener('pointerdown', onPointer);
  };
}

function loadImage(src) {
  return new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = rej;
    im.src = src;
  });
}
