/** 独立村庄层：暂停原取证地图，保留访谈/线索/支线，返回时恢复现场。 */
import { Hd2dScene } from '../engine/hd2d.js';
import { VILLAGES, createVillageLevel } from '../levels/villageRegistry.js';

export function createVillageHub({
  level, scene: mapScene, getInterviewHub, getInteriorHub, toast,
}) {
  const cfg = VILLAGES[level.id];
  if (!cfg) return null;

  let scene = null;
  let open = false;
  let loading = false;
  let huziIndex = 0;
  let stationEl = null;

  const btn = document.createElement('button');
  btn.className = 'village-btn';
  btn.innerHTML = '<b>进村</b><span>村民都在村里</span>';

  const mount = document.createElement('div');
  mount.className = 'village-stage';
  mount.style.display = 'none';

  const markerLayer = document.createElement('div');
  markerLayer.id = 'village-markers';
  mount.appendChild(markerLayer);

  const top = document.createElement('div');
  top.className = 'village-top';
  top.innerHTML = `<b>${cfg.title}</b><span>${cfg.subtitle}</span>`;
  mount.appendChild(top);

  const back = document.createElement('button');
  back.className = 'village-back';
  back.textContent = '← 回取证现场';
  mount.appendChild(back);

  document.getElementById('hud').parentNode.insertBefore(mount, document.getElementById('hud'));
  document.getElementById('hud').appendChild(btn);

  function groundAt(x, y, lift = 0) {
    return [x, y, cfg.height(x, y) + lift];
  }

  function huziLines() {
    return level.scene?.npc?.lines ?? ['……'];
  }

  function addStationEntry() {
    if (level.id !== 1 || stationEl) return;
    const stationAt = [31.8, 22.5];
    stationEl = scene.addHotspot({
      id: 'village-station-door',
      tag: '进治沙站',
      at: groundAt(stationAt[0], stationAt[1], 3.3),
    });
    stationEl.el.classList.add('village-door-marker');
    stationEl.el.addEventListener('click', (e) => {
      e.stopPropagation();
      getInteriorHub()?.open('station1', { parent: scene });
    });
  }

  async function ensureScene() {
    if (scene) return scene;
    const res = await fetch(cfg.model, { method: 'HEAD' });
    if (!res.ok) throw new Error('village model missing');
    scene = new Hd2dScene(mount, markerLayer);
    await scene.load(createVillageLevel(level, cfg));

    scene.onVillagerTap = (id) => getInterviewHub()?.openNpc(id);
    scene.onNpcTap = () => {
      const lines = huziLines();
      const line = lines[huziIndex++ % lines.length];
      getInterviewHub()?.openHuziTalk([line], '虎子');
    };

    for (const npc of cfg.people) {
      const el = scene.addHotspot({
        id: `village-person-${npc.npcId}`,
        tag: npc.name,
        at: groundAt(npc.at[0], npc.at[1], 3.55),
      });
      el.el.classList.add('village-person-marker');
      el.el.addEventListener('click', (e) => {
        e.stopPropagation();
        getInterviewHub()?.openNpc(npc.npcId);
      });
    }

    const gate = scene.addHotspot({
      id: 'village-gate',
      tag: cfg.gate.label,
      at: groundAt(cfg.gate.at[0], cfg.gate.at[1], 3.4),
    });
    gate.el.classList.add('village-gate-marker');
    gate.el.addEventListener('click', (e) => {
      e.stopPropagation();
      exit();
    });
    addStationEntry();
    return scene;
  }

  async function enter() {
    if (open || loading) return;
    loading = true;
    try {
      await ensureScene();
      open = true;
      mount.style.display = 'block';
      document.body.classList.add('village-open');
      document.body.classList.add('has-village');
      if (mapScene) mapScene.paused = true;
      scene.paused = false;
      scene.clock.getDelta();
    } catch (err) {
      console.error(err);
      toast?.('村庄还没收拾好，稍后再试', 'bad');
    } finally {
      loading = false;
    }
  }

  function exit() {
    if (!open) return;
    open = false;
    scene.paused = true;
    mount.style.display = 'none';
    document.body.classList.remove('village-open');
    if (mapScene) {
      mapScene.paused = false;
      mapScene.clock.getDelta();
    }
  }

  function destroy() {
    document.body.classList.remove('village-open', 'has-village');
    btn.remove();
    if (scene) scene.destroy();
    else mount.remove();
    scene = null;
    stationEl = null;
    if (mapScene && open) mapScene.paused = false;
    open = false;
  }

  btn.addEventListener('click', enter);
  back.addEventListener('click', exit);

  return {
    enter,
    exit,
    destroy,
    get open() { return open; },
    get scene() { return scene; },
  };
}
