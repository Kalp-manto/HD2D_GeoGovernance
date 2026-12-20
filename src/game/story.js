import { Hd2dScene } from '../engine/hd2d.js';
import { createTimeline } from '../engine/timeline.js';
import { buildPrologue1, buildPrologue1Cues } from '../story/level1.js';
import { hasSeenStory, markStorySeen } from './storySave.js';

/**
 * 第一关线性开场原型：只负责「过场 + 第一天交接」。
 * 用 level.story.enabled 做特性开关，第 2–6 关没有该字段，Runner 不会调用这里。
 */

const BANG_OFFSET = -0.55;

function createLayer(story) {
  const layer = document.createElement('div');
  layer.className = 'story-layer';
  const fd = story.firstDay ?? {};
  layer.innerHTML = `
    <div class="story-view"></div>
    <div class="story-sub" aria-live="polite"><span class="who"></span><span class="what"></span></div>
    <div class="story-bang" aria-hidden="true">！</div>
    <button class="story-skip" type="button" aria-label="跳过开场" hidden>⏩</button>
    <div class="story-card" hidden>
      <div class="kicker">${fd.kicker ?? '第一天'}</div>
      <p class="line">${fd.line ?? ''}</p>
      <div class="acts"></div>
    </div>`;
  document.getElementById('ui-root').appendChild(layer);
  return layer;
}

function makeSay(layer) {
  const sub = layer.querySelector('.story-sub');
  const whoEl = sub.querySelector('.who');
  const whatEl = sub.querySelector('.what');
  let timer = 0;
  return (evt = {}) => {
    clearInterval(timer);
    if (evt.clear) {
      sub.classList.remove('show');
      whoEl.textContent = '';
      whatEl.textContent = '';
      return;
    }
    const text = evt.text ?? '';
    whoEl.textContent = evt.who ?? '';
    sub.classList.add('show');
    if (evt.full) {
      whatEl.textContent = text;
      return;
    }
    whatEl.textContent = '';
    let i = 0;
    timer = setInterval(() => {
      i += 1;
      whatEl.textContent = text.slice(0, i);
      if (i >= text.length) clearInterval(timer);
    }, 26);
  };
}

function makeBang(layer, scene) {
  const el = layer.querySelector('.story-bang');
  let off = null;
  return {
    show(actor) {
      el.classList.add('show');
      off?.();
      off = scene.onFrame(() => {
        const p = scene.project(actor.headWorld(BANG_OFFSET));
        const x = Math.max(28, Math.min(window.innerWidth - 28, p.x + 34));
        const y = Math.max(56, Math.min(window.innerHeight - 40, p.y));
        el.style.left = `${x}px`;
        el.style.top = `${y}px`;
        el.style.display = p.visible ? 'flex' : 'none';
      });
    },
    hide() {
      el.classList.remove('show');
      el.style.display = 'none';
      off?.();
      off = null;
    },
  };
}

async function playPrologue({ level, layer, view, onProgress, onReady }) {
  const story = level.story;
  let scene = null;
  let tl = null;
  let refs = null;
  let offKey = null;
  let skipBtn = null;
  let completed = false;

  try {
    scene = new Hd2dScene(view, document.createElement('div'));
    scene.focusLock = true;
    refs = await buildPrologue1(scene, { onProgress });
    // 开场首帧就位：此时可以收起加载层，让画面交给演出
    onReady?.();
    const bangCtl = makeBang(layer, scene);
    tl = createTimeline(scene, { onSay: makeSay(layer) });
    const qs = new URLSearchParams(location.search);
    // ?storyhold=<phase> 停在某个分镜；?cut=<phase> 等价（?cut=skip 是整段跳过）
    const cut = qs.get('cut');
    const hold = qs.get('storyhold') ?? (cut && cut !== 'skip' ? cut : null);
    const phase = (name) => {
      layer.dataset.phase = name;
      // ?storyhold=wide 等：停在指定构图，方便截图验收；默认不生效
      if (hold && hold === name) tl.pause();
    };
    const script = buildPrologue1Cues(tl, refs, {
      showBang: () => bangCtl.show(refs.huzi),
      hideBang: () => bangCtl.hide(),
      phase,
    });
    if (import.meta.env?.DEV) {
      window.__l1Story = { timeline: tl, scene, resume: () => tl.resume(), skip: () => tl.skip() };
    }

    skipBtn = layer.querySelector('.story-skip');
    skipBtn.hidden = false;
    skipBtn.onclick = () => tl.skip();
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        tl.skip();
      }
    };
    offKey = onKey;
    window.addEventListener('keydown', onKey);

    await tl.play(script);
    completed = true;
  } catch (err) {
    // 过场失败也要落到终态并继续，不能白屏或卡流程
    console.warn('[l1-story] 开场演出异常，已跳到第一天占位节点：', err?.message ?? err);
  } finally {
    if (offKey) window.removeEventListener('keydown', offKey);
    if (skipBtn) skipBtn.hidden = true;
    if (import.meta.env?.DEV && refs && scene) {
      // 验收用：跳过与播完的终态必须一致
      const p = refs.huzi.sprite.position;
      window.__l1StoryFinal = {
        cam: {
          radius: scene.camState.radius,
          phi: scene.camState.phi,
          theta: scene.camState.theta,
          target: scene.camState.target.toArray(),
          fov: scene.camera.fov,
        },
        huzi: [p.x, p.y, p.z],
        scale: refs.huzi.sprite.scale.toArray(),
      };
    }
    tl?.destroy();
    refs?.dispose?.();
    scene?.destroy();
    view.innerHTML = '';
    layer.querySelector('.story-sub')?.classList.remove('show');
    layer.querySelector('.story-bang')?.classList.remove('show');
    if (import.meta.env?.DEV) delete window.__l1Story;
  }

  // 只有真正播完/跳过才记为已看过；异常中断则下次重播
  if (completed) markStorySeen(level.id, story.prologue?.id ?? 'n01', 'n02');
}

function showCard(layer, { replayable }) {
  const card = layer.querySelector('.story-card');
  const acts = card.querySelector('.acts');
  acts.innerHTML = '';
  layer.querySelector('.story-skip').hidden = true;
  card.hidden = false;
  return new Promise((resolve) => {
    const cont = document.createElement('button');
    cont.type = 'button';
    cont.className = 'btn primary';
    cont.textContent = '继续';
    cont.onclick = () => { card.hidden = true; resolve('continue'); };
    acts.appendChild(cont);

    if (replayable) {
      const again = document.createElement('button');
      again.type = 'button';
      again.className = 'btn ghost';
      again.textContent = '重看开场';
      again.onclick = () => { card.hidden = true; resolve('replay'); };
      acts.appendChild(again);
    }

    cont.focus();
  });
}

/**
 * 进入第一关前调用；resolve 时主场景已经可以接管。
 * 返回 { played, skipped } 便于调试输出。
 */
export async function playLevelStory({ level, mainScene, stageEl, hudEl, onProgress, onReady }) {
  const story = level.story;
  if (!story?.enabled) return { played: false, skipped: true };

  // 调试：?cut=skip 直接进入原有阶段，不写存档
  if (new URLSearchParams(location.search).get('cut') === 'skip') return { played: false, skipped: true };

  const layer = createLayer(story);
  hudEl.style.visibility = 'hidden';
  stageEl.style.display = 'none';
  mainScene.paused = true;

  let seen = hasSeenStory(level.id, story.prologue?.id ?? 'n01');
  let needPlay = !seen;
  let played = false;

  try {
    for (;;) {
      if (needPlay) {
        const firstPlay = !played;
        await playPrologue({
          level,
          layer,
          view: layer.querySelector('.story-view'),
          onProgress: firstPlay ? onProgress : null,
          onReady: firstPlay ? onReady : null,
        });
        played = true;
        seen = true;
        needPlay = false;
      }
      const choice = await showCard(layer, { replayable: seen });
      if (choice === 'replay') {
        needPlay = true;
        continue;
      }
      break;
    }
  } finally {
    layer.remove();
    mainScene.paused = false;
    stageEl.style.display = 'block';
    hudEl.style.visibility = '';
  }

  return { played, skipped: false };
}
