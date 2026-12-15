import { Hd2dScene } from '../engine/hd2d.js';
import { sfx } from '../engine/audio.js';
import { h, button, panel, clear, modal, meter } from '../ui/dom.js';
import { radarChart, verdictOf } from '../ui/radar.js';
import { replayTimeline } from '../ui/replay.js';
import { createInterviewHub } from './interview.js';
import { INTERVIEW_DATA } from './interviewData.js';
import { createBranchHub } from './branchHub.js';
import { createVillageHub } from './villageHub.js';
import { createInteriorHub } from './interiorHub.js';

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
    this.branchHub?.destroy();
    this.branchHub = null;
    this.level = level;
    this.onExit = onExit;
    document.body.dataset.theme = level.theme || level.key || 'desert';
    this.state = { credibility: 100, stages: {} };
    this.locked = false;
    clear(this.elOverlay);
    this.buildHud();
    if (!this.scene) this.scene = new Hd2dScene(this.elStage, this.elMarkers);
    this.elStage.style.display = 'block';
    await this.scene.load(level.scene);
    // 虎子：随行调查员，只给现场判断
    const npc = level.scene?.npc;
    if (npc) {
      let ni = 0;
      this.scene.onNpcTap = () => {
        const line = npc.lines?.[ni++ % npc.lines.length] ?? '……';
        const who = npc.name?.includes('虎子') ? '虎子' : (npc.name ?? '调查员');
        if (this.interviewHub) this.interviewHub.openHuziTalk([line], who);
        else this.say(line, npc.name ?? '调查员');
      };
    } else {
      this.scene.onNpcTap = null;
    }
    // 村民：随时可走访，不占作业时段
    this.interviewHub = createInterviewHub({
      level,
      data: INTERVIEW_DATA[level.key],
      state: this.state,
      toast: (m, k) => this.toast(m, k),
    });
    this.scene.onVillagerTap = (id) => this.interviewHub?.openNpc(id);
    this.scene.onEntryTap = (entry) => {
      if (entry === 'station1') this.interiorHub?.open('station1', { parent: this.scene });
    };
    this.interiorHub = createInteriorHub({
      level,
      getInterviewHub: () => this.interviewHub,
      toast: (m, k) => this.toast(m, k),
    });
    this.villageHub = createVillageHub({
      level,
      scene: this.scene,
      getInterviewHub: () => this.interviewHub,
      getInteriorHub: () => this.interiorHub,
      toast: (m, k) => this.toast(m, k),
    });
    // 搭把手：村里的事，独立于阶段机与环境判定
    this.branchHub = createBranchHub({
      level,
      state: this.state,
      toast: (m, k) => this.toast(m, k),
    });
    // 调试：?variant=B 可直接查看某个场景变体
    const qv = new URLSearchParams(location.search).get('variant');
    if (qv) this.scene.setVariant(qv.toUpperCase(), { animate: false, push: 0 });
    this.stepEls.forEach((el, k) => { el.className = 'step' + (k < startStage ? ' done' : ''); });
    this.goto(startStage);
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
      d.innerHTML = `<i></i><span>${i + 1}. ${s.name}</span>`;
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

  toast(msg, kind = '') {
    this.toastEl.className = 'toast show ' + kind;
    this.toastEl.textContent = msg;
    clearTimeout(this._tt);
    this._tt = setTimeout(() => { this.toastEl.className = 'toast ' + kind; }, 2200);
  }

  credibility(v) {
    this.state.credibility = v;
    if (this.credEl) this.credEl.textContent = v;
  }

  /** 阶段切换会 clearMarkers；需跨阶段保留的入口在这里统一重建。 */
  addPersistentMapHotspots() {
    if (this.level.id !== 1 || !this.scene) return;
    const sy = this.level.scene.heightAt?.(9, -27) ?? 0;
    const hs = this.scene.addHotspot({
      id: 'map-station-door', tag: '进治沙站', at: [9, -27, sy + 4.0],
    });
    hs.el.classList.add('village-door-marker');
    hs.el.addEventListener('click', (e) => {
      e.stopPropagation();
      this.interiorHub?.open('station1', { parent: this.scene });
    });
  }

  goto(i) {
    this.cleanup?.();
    this.cleanup = null;
    this.interiorHub?.close();
    this.villageHub?.exit();
    this.scene.clearMarkers();
    this.addPersistentMapHotspots();
    this.current = i;
    this.locked = false;

    this.stepEls.forEach((el, k) => {
      el.className = 'step' + (k === i ? ' on' : k < i ? ' done' : '');
    });

    const old = this.elHud.querySelectorAll('.stage-panel');
    old.forEach((e) => e.remove());

    const st = this.level.stages[i];
    if (st.brief) this.say(st.brief);

    const ui = panel();
    this.elHud.appendChild(ui);
    this.uiPanel = ui;
    // 作业台可以收起，只留一条标题栏
    const head = h('div', 'panel-head');
    head.innerHTML = `<span class="pt">${st.name ?? '作业台'}</span>`;
    const tog = h('button', 'panel-toggle', '▾');
    tog.title = '收起 / 展开作业台';
    tog.onclick = () => {
      ui.classList.toggle('min');
      tog.textContent = ui.classList.contains('min') ? '▸' : '▾';
    };
    head.appendChild(tog);
    ui.prepend(head);

    const ctx = {
      ui,
      scene: this.scene,
      level: this.level,
      state: this.state,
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
    this.branchHub?.destroy();
    this.branchHub = null;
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

    const rv = h('div', '');
    rv.style.marginTop = '14px';
    rv.innerHTML = '<div class="title-sm">综合题复盘</div>';
    this.level.review.forEach((item, i) => {
      const d = h('div', '');
      d.style.cssText = 'border-bottom:1px dashed rgba(92,114,108,.3);padding:7px 0;';
      d.innerHTML = `<p style="color:#e8be68;font-size:12px;">设问 ${i + 1}：${item.q}</p>
        <p style="font-size:11.5px;color:#b9c6bd;line-height:1.75;">${item.a}</p>`;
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
    this.branchHub?.destroy();
    this.branchHub = null;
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
