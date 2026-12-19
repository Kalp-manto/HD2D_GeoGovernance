import { Runner, loadProgress } from './game/runner.js';
import { h, button } from './ui/dom.js';
import level1 from './levels/level1.js';
import level2 from './levels/level2.js';
import level3 from './levels/level3.js';
import level4 from './levels/level4.js';
import level5 from './levels/level5.js';
import level6 from './levels/level6.js';

/** 各关的展示信息 */
const META = [
  { id: 1, title: '沙进人退', region: '宁夏中卫 · 腾格里沙漠东南缘', problem: '土地荒漠化', thumb: '/art/scene/thumb_desert.png' },
  { id: 2, title: '白色的田', region: '内蒙古河套灌区', problem: '土壤次生盐碱化', thumb: '/art/scene/thumb_saline.png' },
  { id: 3, title: '石头的山', region: '贵州黔南 · 喀斯特高原', problem: '石漠化', thumb: '/art/scene/thumb_karst.png' },
  { id: 4, title: '河的体检', region: '湘江中游河段', problem: '水污染', thumb: '/art/scene/thumb_river.png' },
  { id: 5, title: '湖的呼吸', region: '安徽巢湖 · 半封闭浅水湖', problem: '蓝藻水华', thumb: '/art/scene/thumb_lake.png' },
  { id: 6, title: '海的脸色', region: '北部湾 · 养殖海湾', problem: '赤潮', thumb: '/art/scene/thumb_sea.png' },
];

const LEVELS = { 1: level1, 2: level2, 3: level3, 4: level4, 5: level5, 6: level6 };

const app = {
  elHud: document.getElementById('hud'),
  elOverlay: document.getElementById('overlay'),
  elStage: document.getElementById('stage'),
  runner: new Runner(),
};

function showTitle() {
  app.elStage.style.display = 'none';
  app.elHud.innerHTML = '';
  app.elOverlay.innerHTML = '';
  const screen = h('div', 'screen');
  screen.id = 'screen-title';
  screen.appendChild(h('div', 'bg'));
  screen.appendChild(h('div', 'veil'));

  const head = h('div', 'head');
  head.innerHTML = `
    <h1>治理者·六地</h1>
    <div class="sub">荒漠 · 盐碱 · 石漠 · 河污 · 水华 · 赤潮</div>`;
  screen.appendChild(head);

  const progress = loadProgress();
  const list = h('div', 'levels');
  for (const m of META) {
    const card = h('div', 'lvcard');
    const ready = !!LEVELS[m.id];
    const pr = progress[m.id];
    card.innerHTML = `
      <div class="pic" style="background-image:url('${m.thumb}')">
        ${pr ? `<div class="badge">${'★'.repeat(pr.stars)}${'☆'.repeat(3 - pr.stars)} ${pr.total}</div>` : ''}
      </div>
      <div class="meta">
        <div class="n">LV.0${m.id}</div>
        <div class="t">${m.title}</div>
        <div class="d">${m.problem}　·　${m.region}</div>
      </div>`;
    if (!ready) {
      card.style.opacity = '0.5';
      card.style.cursor = 'not-allowed';
    } else {
      card.addEventListener('click', () => startLevel(m.id));
    }
    list.appendChild(card);
  }
  screen.appendChild(list);

  const foot = h('div', 'foot', '宁夏中卫 · 内蒙古河套 · 贵州黔南 · 湘江中游 · 巢湖 · 北部湾');
  screen.appendChild(foot);

  app.elOverlay.appendChild(screen);
  document.getElementById('boot')?.classList.add('hide');
}

async function startLevel(id, startStage = 0) {
  const level = LEVELS[id];
  if (!level) return;
  app.elOverlay.innerHTML = '';
  await app.runner.run(level, { onExit: showTitle, startStage });
}

showTitle();

// 调试入口：?lv=2&stage=1 可直接进入某关某阶段，?prologue=1 直达第一关开场，便于逐段验收
const q = new URLSearchParams(location.search);
const debugLv = q.get('prologue') ? 1 : Number(q.get('lv'));
if ((q.get('lv') || q.get('prologue')) && LEVELS[debugLv]) {
  startLevel(debugLv, Math.max(0, Number(q.get('stage') || 0)))
    .then(() => {
      const branch = q.get('branch');
      if (branch) setTimeout(() => app.runner.branchRunner?.openBranch(branch), 500);
    });
}
