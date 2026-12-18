/** 案例研习：把学生带到一处独立的示范现场，靠点击场景里的对象一步步拆开治理思路。
 *
 *  不是弹窗图文：每个点位都能走过去看，虎子先到场、镜头跟上，再开口一问一答；
 *  看完一处记一处，四处都看完，才放行去真正的调查现场。
 */
import { h, button, sectionTitle, clear } from '../ui/dom.js';

export function studyStage(cfg) {
  return {
    key: cfg.key ?? 'case',
    name: cfg.name ?? '案例研习',
    brief: cfg.brief,
    scene: cfg.scene,
    mount(ctx) {
      const { ui, scene, state } = ctx;
      const steps = cfg.steps || [];
      const learned = new Set();
      let busy = false;
      document.body.classList.add('studying');

      ui.appendChild(sectionTitle(cfg.title));
      ui.appendChild(h('div', 'hint', cfg.intro));

      const list = h('div', 'study-list');
      ui.appendChild(list);
      const hint = h('div', 'hint', '');
      ui.appendChild(hint);

      const go = button(cfg.nextLabel ?? '去现场', () => leave(), 'primary');
      go.disabled = true;
      go.style.marginTop = '10px';
      ui.appendChild(go);

      function paint() {
        clear(list);
        steps.forEach((s, i) => {
          const ok = learned.has(s.id);
          const row = h('div', 'study-row' + (ok ? ' done' : ''));
          row.innerHTML = `<i>${ok ? '✓' : String(i + 1).padStart(2, '0')}</i>
            <div><b>${s.name}</b><span>${ok ? s.lesson : s.tag}</span></div>`;
          list.appendChild(row);
        });
        hint.innerHTML = learned.size === steps.length
          ? '<span class="good">四处都看完了。回队里报个到，再去真正的现场走一趟。</span>'
          : `<span class="gold">还差 ${steps.length - learned.size} 处没看。</span>点场景里发光的标记，走近了看。`;
        go.disabled = learned.size < steps.length || busy;
      }

      async function leave() {
        if (busy) return;
        busy = true;
        go.disabled = true;
        go.textContent = '收拾装备…';
        state.study = { case: cfg.caseName, steps: learned.size };
        await scene.load(ctx.level.scene);
        document.body.classList.remove('studying');
        ctx.done({
          score: 96,
          label: `${steps.length} 处现场都看过了`,
          detail: `${cfg.caseName}：${steps.map((s) => s.name).join(' / ')}。`,
        });
      }

      // 进入独立的研习现场：异步加载，加载完再挂点位标记
      paint();
      (async () => {
        await scene.load(cfg.scene);
        for (const s of steps) {
          scene.addHotspot({
            id: s.id,
            at: s.at,
            tag: s.tag,
            onClick: () => enter(s),
          });
        }
      })();

      function ask(lines) {
        return new Promise((resolve) => {
          let i = 0;
          const box = h('div', 'guide study-guide');
          box.innerHTML = `<img src="/art/sprite/crew_stand.png" alt="">
            <div class="gbody"><div class="gname">驻地调查员 · 虎子</div>
              <div class="gtext"></div></div>
            <button class="gnext">继续 ▸</button>`;
          const text = box.querySelector('.gtext');
          const next = box.querySelector('.gnext');
          const show = () => {
            text.textContent = lines[i];
            next.textContent = i >= lines.length - 1 ? '记下了 ▸' : '继续 ▸';
          };
          next.onclick = () => {
            i += 1;
            if (i >= lines.length) { box.remove(); resolve(); return; }
            show();
          };
          show();
          (document.getElementById('hud') || document.body).appendChild(box);
        });
      }

      async function enter(s) {
        if (busy || learned.has(s.id)) return;
        busy = true;
        paint();
        const target = scene.world(s.focus ?? s.at);
        const npcPos = await scene.moveNpcNear(target);
        await scene.focusOn(npcPos, {
          radius: s.focusRadius ?? 26,
          screen: { x: window.innerWidth / 2, y: window.innerHeight / 2 },
        });
        await ask(s.lines);
        learned.add(s.id);
        ctx.toast(`${s.name} · 记下了`, 'good');
        scene.resetView();
        busy = false;
        paint();
      }

      return () => document.body.classList.remove('studying');
    },
  };
}
