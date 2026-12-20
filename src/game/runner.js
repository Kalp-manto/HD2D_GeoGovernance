import { Hd2dScene } from '../engine/hd2d.js';
import { sfx } from '../engine/audio.js';
import { h, button, panel, clear, modal } from '../ui/dom.js';
import { radarChart, verdictOf } from '../ui/radar.js';
import { replayTimeline } from '../ui/replay.js';
import { createInterviewHub } from './interview.js';
import { INTERVIEW_DATA } from './interviewData.js';
import { createBranchRunner } from './branchRunner.js';
import { createVillageHub } from './villageHub.js';
import { createInteriorHub } from './interiorHub.js';
import { createBookcase } from '../ui/bookcase.js';
import { createAnchors } from './anchors.js';
import { nextHuziLine, resolveNpcState } from './npcState.js';
import { playLevelStory } from './story.js';
import { showLoading, setLoading, hideLoading } from '../ui/loading.js';

export class Runner {
  constructor() {
    this.elStage = document.getElementById('stage');
    this.elMarkers = document.getElementById('markers');
    this.elHud = document.getElementById('hud');
    this.elOverlay = document.getElementById('overlay');
    this.scene = null;
    this.locked = false;
  }

  async run(level, { onExit, startStage = 0 }) {
    this.interiorHub?.destroy();
    this.interiorHub = null;
    this.villageHub?.destroy();
    this.villageHub = null;
    this.interviewHub?.destroy();
    this.interviewHub = null;
    this.branchRunner?.destroy();
    this.branchRunner = null;
    this.anchors?.destroy();
    this.anchors = null;
    this.bookcase?.destroy();
    this.bookcase = null;
    this.level = level;
    this.onExit = onExit;
    document.body.dataset.theme = level.theme || level.key || 'desert';
    this.state = { credibility: 100, stages: {}, npcSeen: {}, huziSeen: {} };
    this.locked = false;
    clear(this.elOverlay);
    this.buildHud();
    if (!this.scene) this.scene = new Hd2dScene(this.elStage, this.elMarkers);
    this.elStage.style.display = 'block';
    // 开场只依赖自己的三个 GLB 与虎子精灵，所以把关卡场景丢到后台并行加载：
    // 慢链路上原来要等地形（1.4 MB）+ kit 摆件全部就绪才开始放开场。
    // 第 2–6 关没有 story，仍按原顺序 await，行为不变。
    const hasStory = level.story?.enabled && startStage === 0;
    let sceneLoaded = false;
    let loadingFor = null; // 'story' | 'scene' | null：当前加载层归谁用
    const sceneReady = this.scene.load(level.scene, {
      onProgress: (p) => {
        if (loadingFor === 'scene') setLoading('正在加载场景', p);
      },
    }).finally(() => { sceneLoaded = true; });

    if (hasStory) {
      loadingFor = 'story';
      showLoading('正在加载开场', 0);
      await playLevelStory({
        level,
        mainScene: this.scene,
        stageEl: this.elStage,
        hudEl: this.elHud,
        onProgress: (p) => {
          if (loadingFor === 'story') setLoading('正在加载开场', p);
        },
        onReady: () => {
          if (loadingFor === 'story') hideLoading();
        },
      });
      // 开场看完场景还没好：留在加载层，别让玩家对着空场景
      if (!sceneLoaded) {
        loadingFor = 'scene';
        showLoading('正在加载场景', 0);
      }
      await sceneReady;
      loadingFor = null;
      hideLoading();
    } else {
      await sceneReady;
    }
    // 虎子：随行调查员，只给现场判断；同一句一次调查里只说一次
    const npc = level.scene?.npc;
    if (npc) {
      this.scene.onNpcTap = () => {
        const line = nextHuziLine(this.state, npc.lines ?? []);
        const who = npc.name?.includes('虎子') ? '虎子' : (npc.name ?? '调查员');
        if (this.interviewHub) this.interviewHub.openHuziTalk([line], who);
        else this.say(line, npc.name ?? '调查员');
      };
    } else {
      this.scene.onNpcTap = null;
    }
    // 小游戏：由 NPC 二次点击启动，不再有「搭把手」列表
    this.branchRunner = createBranchRunner({
      level,
      state: this.state,
      toast: (m, k) => this.toast(m, k),
    });
    // 村民：随时可走访，不占作业时段
    this.interviewHub = createInterviewHub({
      level,
      data: INTERVIEW_DATA[level.key],
      state: this.state,
      toast: (m, k) => this.toast(m, k),
      getHelp: (n) => this.branchRunner?.helpInfo(n) ?? { unlocked: false, done: false },
    });
    this.interviewHub?.setHelpHandler((n) => this.branchRunner?.openForNpc(n));
    this.scene.onVillagerTap = (id) => this.interviewHub?.openNpc(id);
    this.scene.onEntryTap = null;
    this.interiorHub = createInteriorHub({
      level,
      getInterviewHub: () => this.interviewHub,
      toast: (m, k) => this.toast(m, k),
    });
    this.villageHub = createVillageHub({
      level,
      state: this.state,
      scene: this.scene,
      getInterviewHub: () => this.interviewHub,
      getInteriorHub: () => this.interiorHub,
      getNpcState: (id) => this.npcStateOf(id),
      toast: (m, k) => this.toast(m, k),
    });
    // 场景入口锚点：村庄 / 室内
    this.anchors = createAnchors({
      level,
      scene: this.scene,
      state: this.state,
      onEntry: (a) => {
        this.bookcase?.close();
        if (a.hub === 'village') this.villageHub?.enter();
        else if (a.hub === 'interior') this.interiorHub?.open(a.target, { parent: this.scene });
      },
    });
    // 书柜：Runner 级单例，跨阶段复用
    this.bookcase = createBookcase({
      level,
      state: this.state,
      toast: (m, k) => this.toast(m, k),
    });
    // 调试：?variant=B 可直接查看某个场景变体
    const qv = new URLSearchParams(location.search).get('variant');
    if (qv) this.scene.setVariant(qv.toUpperCase(), { animate: false, push: 0 });
    // 第一关线性开场（特性开关）：第 2–6 关没有 level.story，行为完全不变。
    // ?stage=n（n>0）沿用旧的调试直达语义，不插播开场。
    if (level.story?.enabled && startStage === 0) {
      await playLevelStory({
        level,
        mainScene: this.scene,
        stageEl: this.elStage,
        hudEl: this.elHud,
      });
    }
    this.stepEls.forEach((el, k) => { el.className = 'step' + (k < startStage ? ' done' : ''); });
    this.goto(startStage);
  }

  /** NPC 六态：供村庄角标与对话层共用同一份判定。 */
  npcStateOf(id) {
    const npc = INTERVIEW_DATA[this.level?.key]?.npcs?.find((n) => n.id === id);
    if (!npc) return 'unmet';
    const info = this.branchRunner?.helpInfo(npc) ?? { unlocked: false, done: false };
    return resolveNpcState(npc, {
      state: this.state,
      helpUnlocked: info.unlocked,
      helpDone: info.done,
    });
  }

  buildHud() {
    const lv = this.level;
    clear(this.elHud);
    const bar = h('div', 'topbar');
    const left = h('div');
    left.innerHTML = `<div class="lv">LV.0${lv.id}　${lv.title}</div>
      <div class="region">${lv.region} · ${lv.problem}</div>`;
    const spacer = h('div', 'spacer');
    const steps = h('div', 'steps');
    this.stepEls = lv.stages.map((s, i) => {
      const d = h('div', 'step');
      d.innerHTML = `<i></i><span>${s.name}</span>`;
      steps.appendChild(d);
      return d;
    });
    const cred = h('div', 'cred');
    cred.innerHTML = '数据质量 <b>—</b>';
    this.credEl = cred.querySelector('b');
    bar.append(left, spacer, steps, cred);
    this.elHud.appendChild(bar);

    this.dialog = h('div', 'dialog');
    this.dialog.innerHTML = '<span class="who">向导</span><span class="what"></span>';
    this.elHud.appendChild(this.dialog);

    this.toastEl = h('div', 'toast');
    this.elHud.appendChild(this.toastEl);
  }

  say(text, who = '向导') {
    this.dialog.querySelector('.who').textContent = who;
    const what = this.dialog.querySelector('.what');
    what.textContent = text;
    this.dialog.style.opacity = '0';
    requestAnimationFrame(() => { this.dialog.style.transition = 'opacity .25s'; this.dialog.style.opacity = '1'; });
  }

  toast(msg, kind = '', ms = 2600) {
    this.toastEl.className = 'toast show ' + kind;
    this.toastEl.textContent = msg;
    clearTimeout(this._tt);
    this._tt = setTimeout(() => { this.toastEl.className = 'toast ' + kind; }, ms);
  }

  credibility(v) {
    this.state.credibility = v;
    if (this.credEl) this.credEl.textContent = v;
  }

  goto(i) {
    this.cleanup?.();
    this.cleanup = null;
    this.interiorHub?.close();
    this.villageHub?.exit();
    this.scene.clearMarkers();
    this.current = i;
    this.locked = false;

    this.stepEls.forEach((el, k) => {
      el.className = 'step' + (k === i ? ' on' : k < i ? ' done' : '');
    });

    const old = this.elHud.querySelectorAll('.stage-panel');
    old.forEach((e) => e.remove());
    this.bookcase?.clearStage();

    const st = this.level.stages[i];
    if (st.brief) this.say(st.brief);

    const ui = panel();
    this.uiPanel = ui;
    // 作业台纸面化：标题保留，原「收起」按钮删除，改由书签开合
    const head = h('div', 'panel-head');
    head.innerHTML = `<span class="pt">${st.name ?? '作业台'}</span>`;
    ui.prepend(head);

    const ctx = {
      ui,
      scene: this.scene,
      level: this.level,
      state: this.state,
      book: this.bookcase,
      closeBook: () => this.bookcase?.close(),
      toast: (m, k) => this.toast(m, k),
      say: (t) => this.say(t),
      credibility: (v) => this.credibility(v),
      done: (result) => this.completeStage(result),
      explain: (title, body, cb) => modal({
        title, body,
        actions: [{ label: '继续', onClick: () => cb?.() }],
      }),
    };
    const cleanup = st.mount(ctx);
    this.cleanup = typeof cleanup === 'function' ? cleanup : null;

    // 入口锚点按阶段重建：案例研习换了场景，锚点只挂在关卡主场景上
    window.dispatchEvent(new CustomEvent('geo-stage', { detail: { stageKey: st.key } }));
    if (st.scene) this.anchors?.clear();
    else this.anchors?.mount(st.key);

    this.bookcase?.setStage({ name: st.name ?? '作业', el: ui });
    this.toast('作业台夹进右侧研究手册了，点书签翻到「作业」页', '', 3800);
  }

  completeStage(result) {
    if (this.locked) return;
    this.locked = true;
    const key = this.level.stages[this.current].key;
    this.state.stages[key] = result;
    this.stepEls[this.current].className = 'step done';
    sfx.good();
    this.scene.flash([1, 1, 1], 0.12);
    setTimeout(() => {
      if (k_isLast(this)) this.finish();
      else this.goto(this.current + 1);
    }, 420);
  }

  finish() {
    this.interiorHub?.close();
    this.villageHub?.exit();
    this.interviewHub?.close();
    this.branchRunner?.destroy();
    this.branchRunner = null;
    this.bookcase?.destroy();
    this.bookcase = null;
    this.anchors?.destroy();
    this.anchors = null;
    const grade = this.level.grade(this.state);
    sfx.win();
    saveProgress(this.level.id, grade);

    clear(this.elOverlay);
    const screen = h('div', 'screen');
    screen.id = 'screen-result';
    const wrap = h('div', 'wrap panel');
    wrap.appendChild(h('h2', '', `${this.level.title} · 调查完成`));
    const axes = grade.axes || null;
    const branchLabel = axes ? verdictOf(axes) : '';
    wrap.appendChild(h('div', 'verdict',
      `${branchLabel ? `${branchLabel}　·　` : ''}综合评价 ${grade.total} 分　${'★'.repeat(grade.stars)}${'☆'.repeat(3 - grade.stars)}`));

    const top = h('div', 'result-top');
    if (axes) top.appendChild(radarChart(axes));
    const parts = h('div', 'parts');
    for (const p of grade.parts) {
      const el = h('div', 'part');
      el.innerHTML = `<div class="h">${p.h}</div><div class="s">${p.s}</div><div class="l">${p.l}</div>`;
      parts.appendChild(el);
    }
    top.appendChild(parts);
    wrap.appendChild(top);

    if (grade.replay?.length) {
      const rp = h('div', 'replay-wrap');
      rp.innerHTML = '<div class="title-sm">决策回放</div>';
      rp.appendChild(replayTimeline(grade.replay));
      wrap.appendChild(rp);
    }

    const rv = h('div', 'review-block');
    rv.innerHTML = '<div class="title-sm">综合题复盘</div>';
    this.level.review.forEach((item, i) => {
      const d = h('div', 'review-item');
      d.innerHTML = `<p class="review-q">设问 ${i + 1}：${item.q}</p>
        <p class="review-a">${item.a}</p>`;
      rv.appendChild(d);
    });
    wrap.appendChild(rv);

    const acts = h('div', 'acts');
    acts.append(
      button('重新调查', () => { this.run(this.level, { onExit: this.onExit }); }),
      button('返回关卡选择', () => this.exit(), 'primary'),
    );
    wrap.appendChild(acts);
    screen.appendChild(wrap);
    this.elOverlay.appendChild(screen);
  }

  exit() {
    this.cleanup?.();
    this.cleanup = null;
    this.interiorHub?.destroy();
    this.interiorHub = null;
    this.villageHub?.destroy();
    this.villageHub = null;
    this.interviewHub?.destroy();
    this.interviewHub = null;
    this.branchRunner?.destroy();
    this.branchRunner = null;
    this.bookcase?.destroy();
    this.bookcase = null;
    this.anchors?.destroy();
    this.anchors = null;
    this.scene?.clearMarkers();
    clear(this.elHud);
    clear(this.elOverlay);
    this.elStage.style.display = 'none';
    this.onExit?.();
  }
}

function k_isLast(runner) {
  return runner.current >= runner.level.stages.length - 1;
}

const KEY = 'geo4.progress.v1';

export function loadProgress() {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (_) { return {}; }
}

function saveProgress(id, grade) {
  const p = loadProgress();
  const old = p[id];
  if (!old || grade.total > old.total) p[id] = { total: grade.total, stars: grade.stars };
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (_) {}
}
