/** 小捏捏乐：体素面塑。不设题目，捏什么由玩家决定。
 *
 *  体素数据写入 longline.clay；家乡关（第 4 关）可按同一份数据重建。
 *  寄出后在游戏内切到"胡奶奶家窗台"预览，让玩家先看到它摆在哪儿。
 */
import * as THREE from 'three';
import { h, button, sectionTitle } from '../ui/dom.js';
import { sfx } from '../engine/audio.js';
import { saveClayCreation, getClayCreation } from '../game/longline.js';

const SIZE = 0.55;
const LIMIT = 12;
const MAX = 420;
const COLORS = [
  { id: 'clay', hex: 0xd6a26a, name: '麦黄' },
  { id: 'red', hex: 0xc45e48, name: '枣红' },
  { id: 'cream', hex: 0xf0e2c2, name: '米白' },
  { id: 'green', hex: 0x7fa06a, name: '苇绿' },
  { id: 'blue', hex: 0x6f8fa8, name: '灰蓝' },
  { id: 'brown', hex: 0x8a5a3a, name: '赭石' },
  { id: 'gold', hex: 0xe8be68, name: '麦金' },
  { id: 'ink', hex: 0x3a3833, name: '墨' },
];

export function mountClay({ root, onComplete, toast }) {
  const wrap = h('div', 'clay');
  const stage = h('div', 'clay-stage');
  const side = h('div', 'clay-side panel');
  wrap.append(stage, side);
  root.appendChild(wrap);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setSize(1, 1);
  renderer.domElement.className = 'clay-canvas';
  stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x101517);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  const center = new THREE.Vector3(0, 1.2, 0);
  let az = Math.PI * 0.24;
  let dist = 13.5;
  let tall = 10.5;
  const placeCamera = () => {
    camera.position.set(Math.sin(az) * dist, tall, Math.cos(az) * dist);
    camera.lookAt(center);
  };
  placeCamera();

  scene.add(new THREE.AmbientLight(0xffffff, 0.72));
  const key = new THREE.DirectionalLight(0xffeccc, 1.5);
  key.position.set(6, 12, 8);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x9fc4d8, 0.55);
  fill.position.set(-8, 5, -6);
  scene.add(fill);

  const world = new THREE.Group();
  scene.add(world);

  const planeMat = new THREE.MeshBasicMaterial({ color: 0x24302c, transparent: true, opacity: 0.92 });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), planeMat);
  plane.rotation.x = -Math.PI / 2;
  plane.position.y = -SIZE / 2;
  world.add(plane);

  const grid = new THREE.GridHelper(9, 16, 0x6f8f7c, 0x37473f);
  grid.position.y = -SIZE / 2 + 0.002;
  world.add(grid);

  const shelf = new THREE.Group();
  const shelfMat = new THREE.MeshLambertMaterial({ color: 0x6a4a30 });
  const board = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.3, 4.4), shelfMat);
  board.position.set(0, -0.42, 0.6);
  shelf.add(board);
  shelf.visible = false;
  scene.add(shelf);

  const back = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 11),
    new THREE.MeshBasicMaterial({ color: 0x2a2119 }),
  );
  back.position.set(0, 3.4, -3.2);
  back.visible = false;
  scene.add(back);

  const geo = new THREE.BoxGeometry(SIZE, SIZE, SIZE);
  const edgeGeo = new THREE.EdgesGeometry(geo);
  const mats = new Map(COLORS.map((c) => [c.id, new THREE.MeshLambertMaterial({ color: c.hex })]));
  const edgeMat = new THREE.LineBasicMaterial({ color: 0x1a1512, transparent: true, opacity: 0.35 });
  const voxels = new Map();
  let mode = 'add';
  let color = COLORS[0].id;
  let sent = false;
  let raf = 0;

  const keyOf = (x, y, z) => `${x},${y},${z}`;

  function addVoxel(x, y, z, cid = color, silent = false) {
    if (voxels.size >= MAX) return false;
    if (x < -7 || x > 7 || z < -7 || z > 7 || y < 0 || y >= LIMIT) return false;
    const k = keyOf(x, y, z);
    if (voxels.has(k)) return false;
    const mesh = new THREE.Mesh(geo, mats.get(cid) || mats.get('clay'));
    mesh.position.set(x * SIZE, y * SIZE, z * SIZE);
    mesh.userData = { x, y, z, cid };
    mesh.add(new THREE.LineSegments(edgeGeo, edgeMat));
    world.add(mesh);
    voxels.set(k, mesh);
    if (!silent) sfx.pick();
    paintCount();
    return true;
  }

  function removeVoxel(x, y, z) {
    const k = keyOf(x, y, z);
    const mesh = voxels.get(k);
    if (!mesh) return false;
    world.remove(mesh);
    voxels.delete(k);
    sfx.click();
    paintCount();
    return true;
  }

  function voxelList() {
    return [...voxels.values()].map((m) => ({ ...m.userData }));
  }

  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  function cast(e) {
    const r = renderer.domElement.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(pointer, camera);
    const hits = ray.intersectObjects([...voxels.values(), plane], false);
    return hits[0] || null;
  }

  function onPointer(e) {
    if (sent) return;
    if (e.button !== undefined && e.button !== 0) return;
    const hit = cast(e);
    if (!hit) return;
    let x; let y; let z;
    if (hit.object === plane) {
      x = Math.round(hit.point.x / SIZE);
      z = Math.round(hit.point.z / SIZE);
      y = 0;
    } else {
      const v = hit.object.userData;
      const n = hit.face.normal;
      x = v.x + Math.round(n.x);
      y = v.y + Math.round(n.y);
      z = v.z + Math.round(n.z);
    }
    if (mode === 'add') addVoxel(x, y, z);
    else removeVoxel(x, y, z);
  }

  renderer.domElement.addEventListener('pointerdown', onPointer);

  // ------------------------------------------------------------ 侧栏
  function paintCount() {
    const n = side.querySelector('.clay-count b');
    if (n) n.textContent = voxels.size;
    const send = side.querySelector('[data-send]');
    if (send) send.disabled = voxels.size === 0 || sent;
  }

  function buildSide() {
    side.innerHTML = '';
    side.appendChild(sectionTitle('小捏捏乐'));
    side.appendChild(h('div', 'clay-tip', '面在手里，捏什么由你。捏好了，寄回胡奶奶家。'));

    const modes = h('div', 'clay-modes');
    for (const [id, name] of [['add', '添面'], ['erase', '抹掉']]) {
      const b = button(name, () => {
        mode = id;
        [...modes.children].forEach((x) => x.classList.toggle('on', x.dataset.mode === id));
      });
      b.dataset.mode = id;
      b.className = 'btn clay-mode' + (mode === id ? ' on' : '');
      modes.appendChild(b);
    }
    side.appendChild(modes);

    side.appendChild(h('div', 'clay-label', '颜色'));
    const palette = h('div', 'clay-palette');
    for (const c of COLORS) {
      const b = h('button', 'clay-swatch' + (color === c.id ? ' on' : ''));
      b.style.background = `#${c.hex.toString(16).padStart(6, '0')}`;
      b.title = c.name;
      b.onclick = () => {
        color = c.id;
        [...palette.children].forEach((x) => x.classList.remove('on'));
        b.classList.add('on');
      };
      palette.appendChild(b);
    }
    side.appendChild(palette);

    side.appendChild(h('div', 'clay-label', '看看'));
    const views = h('div', 'clay-modes');
    const mk = (label, fn) => {
      const b = button(label, fn);
      b.className = 'btn clay-mode';
      views.appendChild(b);
    };
    mk('转左', () => { az -= 0.38; placeCamera(); });
    mk('转右', () => { az += 0.38; placeCamera(); });
    mk('正面', () => { az = 0; placeCamera(); });
    mk('侧面', () => { az = Math.PI / 2; placeCamera(); });
    side.appendChild(views);

    const nameRow = h('div', 'clay-name');
    nameRow.innerHTML = '<span>给它起个名</span><input maxlength="12" value="面塑小像">';
    side.appendChild(nameRow);

    const count = h('div', 'clay-count', '');
    count.innerHTML = `已经捏了 <b>${voxels.size}</b> 块。`;
    side.appendChild(count);

    const send = button('寄给胡奶奶', () => sendHome(), 'primary');
    send.dataset.send = '1';
    send.style.marginTop = '10px';
    side.appendChild(send);
    paintCount();

    const clear = button('重捏一块', () => {
      [...voxels.keys()].forEach((k) => removeVoxel(...k.split(',').map(Number)));
      sfx.click();
    });
    clear.style.marginTop = '6px';
    side.appendChild(clear);
  }

  // ------------------------------------------------------------ 寄出与窗台预览
  function sendHome() {
    if (!voxels.size) return;
    sent = true;
    const name = side.querySelector('.clay-name input')?.value?.trim() || '面塑小像';
    saveClayCreation({ voxels: voxelList(), name });
    sfx.good();

    // 换成胡奶奶家的窗台
    plane.visible = false;
    grid.visible = false;
    shelf.visible = true;
    back.visible = true;
    scene.background = new THREE.Color(0x1a1510);
    az = 0;
    dist = 12.5;
    tall = 5.2;
    center.set(0, 1.1, 0);
    placeCamera();

    stage.querySelector('.clay-caption')?.remove();
    const cap = h('div', 'clay-caption');
    cap.innerHTML = `<b>胡奶奶家 · 窗台</b><span>「放这儿吧，一进门就看得见。」</span>`;
    stage.appendChild(cap);

    side.innerHTML = '';
    side.appendChild(sectionTitle('寄回家里'));
    side.appendChild(h('div', 'clay-tip', `「${name}」已经摆在胡奶奶家的窗台上。等回了家，还能看见它。`));
    const again = button('回村', () => {
      onComplete?.({
        title: '面塑小像',
        line: '胡奶奶把小像摆在窗台上，往后退了两步看：「像，真像。」',
        detail: `捏了 ${voxels.size} 块面，取名「${name}」。`,
        voxels: voxels.size,
        name,
      });
    }, 'primary');
    again.style.marginTop = '12px';
    side.appendChild(again);
  }

  // 如果之前已经捏过，侧栏先给一句提示
  const old = getClayCreation();
  buildSide();
  if (old?.voxels?.length) {
    side.querySelector('.clay-tip').textContent = '窗台上还摆着上回捏的那一件。要重捏，就从这儿开始。';
    void toast;
  }

  function resize() {
    const r = stage.getBoundingClientRect();
    if (!r.width || !r.height) return;
    renderer.setSize(Math.floor(r.width), Math.floor(r.height));
    camera.aspect = r.width / r.height;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(stage);
  resize();

  function loop() {
    renderer.render(scene, camera);
    raf = requestAnimationFrame(loop);
  }
  loop();

  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
    renderer.domElement.removeEventListener('pointerdown', onPointer);
    renderer.dispose();
    geo.dispose();
    edgeGeo.dispose();
    mats.forEach((m) => m.dispose());
    edgeMat.dispose();
    planeMat.dispose();
    scene.traverse((o) => {
      if (o.material && !mats.has(o.material) && o.material !== edgeMat) o.material.dispose?.();
      if (o.geometry && o.geometry !== geo && o.geometry !== edgeGeo) o.geometry.dispose?.();
    });
  };
}
