/** 收葵花：跟虎子比一场割草。
 *
 *  要领藏在角度尺里：先拢住花盘，镰刀贴地、斜着下刀。
 *  角度落在金区 = 顺手；绿区 = 割下；偏了 = 带土或割不断，都会慢下来。
 */
import { h, button } from '../ui/dom.js';
import { sfx } from '../engine/audio.js';

const W = 960;
const H = 540;
const GOAL = 60;
const DUR = 30;

export function mountSunflowerRace({ root, onComplete }) {
  const wrap = h('div', 'race');
  const hud = h('div', 'race-hud');
  hud.innerHTML = `
    <div class="race-side you"><b>你</b><span class="bar"><i></i></span><em class="pdist">0 / 60</em></div>
    <div class="race-mid"><span class="combo">连上 0</span><span class="clock">30.0</span></div>
    <div class="race-side tiger"><b>虎子</b><span class="bar"><i></i></span><em class="tdist">0 / 60</em></div>`;
  const stage = h('div', 'race-stage');
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  stage.appendChild(canvas);
  wrap.append(hud, stage);
  root.appendChild(wrap);

  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const start = h('div', 'race-start');
  start.innerHTML = `<h4>收葵花</h4>
    <p>左手先拢住花盘，右手镰刀贴地、斜着下。虎子在另一头，别让他等太久。</p>
    <p class="hint">空格 · 下刀</p>`;
  const startBtn = button('下地', () => begin(), 'primary');
  start.appendChild(startBtn);
  stage.appendChild(start);

  const state = {
    running: false, over: false, startAt: 0, last: 0,
    player: 0, tiger: 0, combo: 0, maxCombo: 0,
    cuts: 0, perfect: 0, good: 0, miss: 0,
    angle: 45, dir: 1, cooldown: 0, tigerPause: 0,
    flowers: [], sheaves: [], tutorial: 0, result: null,
  };
  let raf = 0;
  let destroyed = false;

  const sunflower = new Image();
  sunflower.src = '/art/game/sunflower_plant.png';
  const sheafImg = new Image();
  sheafImg.src = '/art/game/sunflower_sheaf.png';
  const crew = new Image();
  crew.src = '/art/sprite/crew_stand.png';

  function begin() {
    start.remove();
    state.running = true;
    state.over = false;
    state.startAt = performance.now();
    state.last = state.startAt;
    seedField();
    sfx.pick();
    loop(state.startAt);
  }

  function seedField() {
    state.flowers = [];
    for (let row = 0; row < 7; row++) {
      for (let i = 0; i < 11; i++) {
        const x = 60 + i * 82 + (row % 2) * 24;
        const y = 140 + row * 52;
        if (Math.random() < 0.22) continue;
        state.flowers.push({ x, y, cut: false, s: 0.8 + Math.random() * 0.35 });
      }
    }
  }

  function loop(now) {
    if (destroyed) return;
    const dt = Math.min(0.05, (now - state.last) / 1000);
    state.last = now;
    if (state.running && !state.over) update(dt, now);
    draw(now);
    raf = requestAnimationFrame(loop);
  }

  function update(dt, now) {
    const t = (now - state.startAt) / 1000;
    state.angle = 42 + 32 * Math.sin(t * 1.7);
    if (state.cooldown > 0) state.cooldown -= dt;
    if (state.tigerPause > 0) state.tigerPause -= dt;
    else if (Math.random() < dt * 0.18) state.tigerPause = 0.55;
    else state.tiger += dt * (1.02 + Math.sin(t * 0.8) * 0.12);

    for (const f of state.sheaves) f.life -= dt;
    state.sheaves = state.sheaves.filter((f) => f.life > 0);

    if (state.player >= GOAL || state.tiger >= GOAL || t >= DUR) end(now);
  }

  function cut() {
    if (!state.running || state.over || state.cooldown > 0) return;
    const a = state.angle;
    state.cuts += 1;
    state.cooldown = 0.34;
    let kind;
    if (a >= 38 && a <= 47) {
      kind = 'perfect';
      state.perfect += 1;
      state.player += 3.2;
      state.combo += 1;
      state.sheaves.push({ x: W / 2 + (Math.random() - 0.5) * 160, y: 300, life: 0.6, max: 0.6, kind });
      sfx.good();
    } else if (a >= 29 && a <= 55) {
      kind = 'good';
      state.good += 1;
      state.player += 2.1;
      state.combo += 1;
      state.sheaves.push({ x: W / 2 + (Math.random() - 0.5) * 160, y: 300, life: 0.5, max: 0.5, kind });
      sfx.pick();
    } else {
      kind = 'miss';
      state.miss += 1;
      state.player += 0.35;
      state.combo = 0;
      sfx.bad();
    }
    if (state.tutorial < 3) state.tutorial += 1;
    const alive = state.flowers.filter((f) => !f.cut);
    if (alive.length) alive[Math.floor(Math.random() * alive.length)].cut = true;
    state.maxCombo = Math.max(state.maxCombo, state.combo);
    paintHud();
    if (state.player >= GOAL) end(performance.now());
  }

  function paintHud() {
    const p = Math.min(1, state.player / GOAL);
    const t = Math.min(1, state.tiger / GOAL);
    hud.querySelector('.you .bar i').style.width = `${p * 100}%`;
    hud.querySelector('.tiger .bar i').style.width = `${t * 100}%`;
    hud.querySelector('.pdist').textContent = `${Math.min(GOAL, state.player).toFixed(1)} / ${GOAL}`;
    hud.querySelector('.tdist').textContent = `${Math.min(GOAL, state.tiger).toFixed(1)} / ${GOAL}`;
    hud.querySelector('.combo').textContent = `连上 ${state.combo}`;
  }

  function draw(now) {
    // 田垄
    ctx.fillStyle = '#1b241d';
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = i % 2 ? '#2c3a28' : '#33422c';
      ctx.fillRect(0, 70 + i * 40, W, 40);
    }
    ctx.fillStyle = 'rgba(232,190,104,.06)';
    for (let i = 0; i < 12; i++) ctx.fillRect(0, 70 + i * 40, W, 2);

    // 葵花
    for (const f of state.flowers) {
      if (f.cut) continue;
      const hgt = 44 * f.s;
      const wid = 30 * f.s;
      if (sunflower.complete && sunflower.naturalWidth) {
        ctx.drawImage(sunflower, f.x - wid / 2, f.y - hgt, wid, hgt);
      } else {
        ctx.fillStyle = '#d8a844';
        ctx.fillRect(f.x - 5, f.y - hgt + 6, 10, 10);
        ctx.fillStyle = '#5e7e42';
        ctx.fillRect(f.x - 1, f.y - hgt + 16, 2, hgt - 16);
      }
    }

    // 日头
    ctx.fillStyle = 'rgba(255, 218, 140, .18)';
    ctx.beginPath();
    ctx.arc(W - 110, 96, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 236, 190, .55)';
    ctx.beginPath();
    ctx.arc(W - 110, 96, 26, 0, Math.PI * 2);
    ctx.fill();

    // 中央花盘与角度尺
    ctx.save();
    ctx.translate(W / 2, 330);
    if (sheafImg.complete && sheafImg.naturalWidth) {
      ctx.drawImage(sheafImg, -52, -118, 104, 104);
    }
    // 尺
    const cx = 0;
    const cy = 42;
    const r = 118;
    ctx.lineWidth = 12;
    ctx.strokeStyle = 'rgba(28, 34, 30, .9)';
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI, Math.PI * 2);
    ctx.stroke();
    // 绿区 29-55°，金区 38-47°
    const arc = (a1, a2, col) => {
      ctx.strokeStyle = col;
      ctx.beginPath();
      ctx.arc(cx, cy, r, Math.PI - a2 * Math.PI / 180, Math.PI - a1 * Math.PI / 180);
      ctx.stroke();
    };
    arc(29, 55, 'rgba(140, 196, 127, .8)');
    arc(38, 47, 'rgba(255, 224, 150, .95)');

    // 指针
    const rad = state.angle * Math.PI / 180;
    ctx.strokeStyle = '#f4ead0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(rad) * (r + 10), cy - Math.sin(rad) * (r + 10));
    ctx.stroke();
    ctx.fillStyle = '#f4ead0';
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(220, 232, 218, .8)';
    ctx.font = '12px "Fusion Pixel 12px Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('入刀角度', cx, cy + 26);
    ctx.restore();

    // 割下的花捆
    for (const s of state.sheaves) {
      const a = s.life / s.max;
      ctx.globalAlpha = Math.max(0, a);
      ctx.fillStyle = s.kind === 'perfect' ? '#ffe6a6' : '#b8d8a8';
      ctx.fillRect(s.x - 3, s.y - 3, 6, 6);
    }
    ctx.globalAlpha = 1;

    // 虎子在田那头
    const tigerX = 80 + (state.tiger / GOAL) * (W - 240);
    if (crew.complete && crew.naturalWidth) {
      ctx.globalAlpha = 0.9;
      ctx.drawImage(crew, tigerX - 26, 96, 52, 78);
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = '#e8be68';
    ctx.font = '12px "Fusion Pixel 12px Mono", monospace';
    ctx.fillText('虎子', tigerX, 92);

    // 倒计时
    const left = Math.max(0, DUR - (now - state.startAt) / 1000);
    if (state.running) hud.querySelector('.clock').textContent = left.toFixed(1);

    // 第一次提示
    if (state.running && state.cuts < 3 && !state.over) {
      ctx.fillStyle = 'rgba(8, 12, 12, .7)';
      ctx.fillRect(W / 2 - 176, 18, 352, 34);
      ctx.fillStyle = '#e8d7a8';
      ctx.font = '12px "Fusion Pixel 12px Mono", monospace';
      ctx.fillText('先拢花盘，镰刀贴地，斜着下', W / 2, 40);
    }
  }

  function end(now) {
    if (state.over) return;
    state.over = true;
    state.running = false;
    const t = (now - state.startAt) / 1000;
    const win = state.player >= state.tiger;
    const acc = state.cuts ? (state.perfect + state.good * 0.6) / state.cuts : 0;
    let title = win ? '你先到了田头' : '虎子先到了田头';
    if (t >= DUR && state.player < GOAL && state.tiger < GOAL) title = '日头落了，收工';
    const overlay = h('div', 'race-finish');
    overlay.innerHTML = `<h4>${title}</h4>
      <p>割下 ${state.cuts} 盘 · 顺手 ${state.perfect} · 连上 ${state.maxCombo} · 准头 ${Math.round(acc * 100)}%</p>
      <p class="hint">${win ? '虎子把镰刀往肩上一搭：「行啊，这手比我稳嘎嗷。」'
    : '虎子回头喊：「快点嘎嗷，日头要落了！」'}</p>`;
    const done = button('收工', () => {
      onComplete?.({
        title: '收葵花',
        line: win ? '虎子把镰刀往肩上一搭：「行啊，这手比我稳嘎嗷。」'
          : '虎子回头喊：「快点嘎嗷，日头要落了！」',
        detail: `割下 ${state.cuts} 盘，顺手 ${state.perfect} 盘，连上 ${state.maxCombo}，准头 ${Math.round(acc * 100)}%。`,
        score: Math.round(acc * 100),
        win,
      });
    }, 'primary');
    overlay.appendChild(done);
    stage.appendChild(overlay);
    sfx.win();
  }

  function onKey(e) {
    if (e.code !== 'Space') return;
    e.preventDefault();
    if (e.repeat) return;
    cut();
  }
  function onPointer() {
    cut();
  }
  window.addEventListener('keydown', onKey);
  canvas.addEventListener('pointerdown', onPointer);

  paintHud();
  return () => {
    destroyed = true;
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKey);
    canvas.removeEventListener('pointerdown', onPointer);
  };
}
