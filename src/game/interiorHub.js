/** 通用独立场景层：村庄、室内、院落等都复用“暂停下层 + 热点 + 返回”。
 *
 *  新增室内只需在 INTERIORS 注册：
 *  { id, title, model, camera, playerAt, hotspots }
 *  hotspots: { id, tag, at, action: 'exit' | 'interview', npcId }
 */
import { Hd2dScene } from '../engine/hd2d.js';

export const INTERIORS = {
  station1: {
    id: 'station1',
    title: '治沙站 · 室内',
    model: '/models/interior_station.glb',
    sky: null,
    fog: 0x2b241b,
    fogNear: 42,
    fogFar: 95,
    camera: { radius: 11.8, phi: 0.785, theta: 0.0, target: [0, 0.9, 0.2] },
    fov: 46,
    pixelScale: 4,
    roomLight: [0, 3.55, 0.3, 17, 14],
    hideMeshes: ['ceiling', 'south_wall', 'door_lintel'],
    light: {
      sun: 0xffe2b8, sunIntensity: 2.1, dir: [-4, 10, 6],
      ambient: 0xffd9a0, hemiIntensity: 1.8, fill: 0x9fb6c8,
    },
    hotspots: [
      { id: 'station-exit', tag: '离开治沙站', at: [0, 1.7, 3.7], action: 'exit', gate: true },
      { id: 'station-chen', tag: '陈工 · 查阅沙样', at: [2.2, 1.35, -1.8], action: 'interview', npcId: 'station' },
    ],
  },
};

export function createInteriorHub({ level, getInterviewHub, toast }) {
  if (!INTERIORS || level.key === 'village1') return null;

  let current = null;
  let scene = null;
  let loading = false;

  const mount = document.createElement('div');
  mount.className = 'interior-stage';
  mount.style.display = 'none';
  const markerLayer = document.createElement('div');
  markerLayer.id = 'interior-markers';
  mount.appendChild(markerLayer);

  const top = document.createElement('div');
  top.className = 'interior-top';
  top.innerHTML = '<b></b><span>拖动可环视房间 · 门口可返回</span>';
  mount.appendChild(top);

  const back = document.createElement('button');
  back.className = 'interior-back';
  back.textContent = '← 离开房间';
  mount.appendChild(back);
  document.getElementById('hud').parentNode.insertBefore(mount, document.getElementById('hud'));

  let parentScene = null;
  let returnFocus = null;

  function clearScene() {
    if (scene) scene.destroy();
    scene = null;
  }

  async function open(id, { parent = null } = {}) {
    const cfg = INTERIORS[id];
    if (!cfg || loading) return;
    if (current === id && mount.style.display === 'block') return;
    loading = true;
    try {
      clearScene();
      parentScene = parent;
      returnFocus = parent?.camState ? {
        target: parent.camState.target.clone(),
        radius: parent.camState.radius,
        phi: parent.camState.phi,
        theta: parent.camState.theta,
      } : null;
      scene = new Hd2dScene(mount, markerLayer);
      await scene.load({
        ...level,
        key: `interior-${id}`,
        model: cfg.model,
        sky: cfg.sky,
        fog: cfg.fog,
        fogNear: cfg.fogNear,
        fogFar: cfg.fogFar,
        camera: cfg.camera,
        cameraFov: cfg.fov,
        roomLight: cfg.roomLight,
        hideMeshes: cfg.hideMeshes,
        light: cfg.light,
        props: [],
        villagers: [],
        npc: null,
        hotspots: [],
      });
      scene.camState.minRadius = 4;
      scene.camState.maxRadius = 11;
      top.querySelector('b').textContent = cfg.title;

      for (const hs of cfg.hotspots) {
        const el = scene.addHotspot({ id: hs.id, tag: hs.tag, at: hs.at });
        el.el.classList.add('interior-marker');
        if (hs.gate) el.el.classList.add('interior-gate-marker');
        el.el.addEventListener('click', (e) => {
          e.stopPropagation();
          if (hs.action === 'exit') close();
          else if (hs.action === 'interview' && hs.npcId) getInterviewHub()?.openNpc(hs.npcId);
        });
      }

      current = id;
      mount.style.display = 'block';
      document.body.classList.add('interior-open');
      if (parentScene) parentScene.paused = true;
      scene.paused = false;
      scene.clock.getDelta();
    } catch (err) {
      console.error(err);
      toast?.('房间还没布置好，稍后再试', 'bad');
      clearScene();
    } finally {
      loading = false;
    }
  }

  function close() {
    if (!current) return;
    const cfg = INTERIORS[current];
    current = null;
    mount.style.display = 'none';
    document.body.classList.remove('interior-open');
    if (parentScene) {
      parentScene.paused = false;
      parentScene.clock.getDelta();
      if (returnFocus) {
        // 仅恢复相机参数，不触发长距离补间；避免返回时穿过地形。
        Object.assign(parentScene.camState, returnFocus);
      }
    }
    void cfg;
    // 保留已加载场景会占用 GPU；室内体积小，关闭即销毁，下次进入重新加载。
    clearScene();
  }

  back.addEventListener('click', close);

  return {
    open,
    close,
    destroy() {
      close();
      mount.remove();
    },
    get isOpen() { return !!current; },
    get current() { return current; },
  };
}
