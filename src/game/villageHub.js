/** 独立村庄层：暂停原取证地图，保留访谈/线索/小游戏，返回时恢复现场。
 *
 *  入口由地图上的入口锚点调用 enter()；回程只保留村口木牌（右上返回按钮已删除）。
 *  NPC 头顶按状态显示“可帮忙/已完成”角标。
 */
import { Hd2dScene } from '../engine/hd2d.js';
import { VILLAGES, createVillageLevel } from '../levels/villageRegistry.js';
import { nextHuziLine, NPC_STATE } from './npcState.js';

export function createVillageHub({
  level, state, scene: mapScene, getInterviewHub, getInteriorHub, getNpcState, toast,
}) {
  const cfg = VILLAGES[level.id];
  if (!cfg) return null;

  let scene = null;
  let open = false;
  let loading = false;

  const mount = document.createElement('div');
  mount.className = 'village-stage';
  mount.style.display = 'none';

  const markerLayer = document.createElement('div');
  markerLayer.id = 'village-markers';
  mount.appendChild(markerLayer);

  const top = document.createElement('div');
  top.className = 'village-top';
  top.innerHTML = `<b>${cfg.title}</b>`;
  mount.appendChild(top);

  document.getElementById('hud').parentNode.insertBefore(mount, document.getElementById('hud'));

  function groundAt(x, y, lift = 0) {
    return [x, y, cfg.height(x, y) + lift];
  }

  function huziLines() {
    return level.scene?.npc?.lines ?? ['……'];
  }

  function addStationEntry() {
    if (level.id !== 1) return;
    const stationAt = [31.8, 22.5];
    const el = scene.addHotspot({
      id: 'village-station-door',
      tag: '进治沙站',
      at: groundAt(stationAt[0], stationAt[1], 3.3),
    });
    el.el.classList.add('village-door-marker');
    el.el.addEventListener('click', (e) => {
      e.stopPropagation();
      getInteriorHub()?.open('station1', { parent: scene });
    });
  }

  const personMarks = [];

  function paintPersonStates() {
    for (const { npcId, el } of personMarks) {
      const st = getNpcState?.(npcId);
      const ready = st === NPC_STATE.HELP_READY;
      const done = st === NPC_STATE.HELP_DONE;
      el.classList.toggle('npc-help', ready);
      el.classList.toggle('npc-done', done);
      const badge = el.querySelector('.npc-badge');
      if (badge) {
        badge.src = ready ? '/art/ui/icon_star.png' : done ? '/art/ui/icon_check.png' : '';
        badge.style.display = ready || done ? 'block' : 'none';
      }
    }
  }

  async function ensureScene() {
    if (scene) return scene;
    const res = await fetch(cfg.model, { method: 'HEAD' });
    if (!res.ok) throw new Error('village model missing');
    scene = new Hd2dScene(mount, markerLayer);
    await scene.load(createVillageLevel(level, cfg));

    scene.onVillagerTap = (id) => getInterviewHub()?.openNpc(id);
    scene.onNpcTap = () => {
      const line = nextHuziLine(state ?? {}, huziLines());
      getInterviewHub()?.openHuziTalk([line], '虎子');
    };

    for (const npc of cfg.people) {
      const el = scene.addHotspot({
        id: `village-person-${npc.npcId}`,
        tag: npc.name,
        at: groundAt(npc.at[0], npc.at[1], 3.55),
      });
      el.el.classList.add('village-person-marker');
      const badge = document.createElement('img');
      badge.className = 'npc-badge';
      badge.alt = '';
      el.el.appendChild(badge);
      el.el.addEventListener('click', (e) => {
        e.stopPropagation();
        getInterviewHub()?.openNpc(npc.npcId);
      });
      personMarks.push({ npcId: npc.npcId, el: el.el });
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
    paintPersonStates();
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
      if (mapScene) mapScene.paused = true;
      scene.paused = false;
      scene.clock.getDelta();
      paintPersonStates();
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

  const onState = () => { if (open) paintPersonStates(); };
  window.addEventListener('geo-clue', onState);
  window.addEventListener('geo-npc', onState);
  window.addEventListener('geo-longline', onState);

  function destroy() {
    window.removeEventListener('geo-clue', onState);
    window.removeEventListener('geo-npc', onState);
    window.removeEventListener('geo-longline', onState);
    document.body.classList.remove('village-open');
    if (scene) scene.destroy();
    else mount.remove();
    scene = null;
    if (mapScene && open) mapScene.paused = false;
    open = false;
  }

  return {
    enter,
    exit,
    destroy,
    get open() { return open; },
    get scene() { return scene; },
  };
}
