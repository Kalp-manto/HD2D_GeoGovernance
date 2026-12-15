/** 蒿子面·认料/和面阶段的可捏 3D 面团。
 *
 *  低面数球体 + 实时顶点形变：指针拖拽会揉动面团，按下会压出凹陷。
 *  不依赖外部模型；只负责表现与手势进度，完成判定仍由 noodleCooking.js 管理。
 */
import * as THREE from 'three';

export function mountDough3D(container, { onKnead, onProgress } = {}) {
  const host = document.createElement('div');
  host.className = 'dough3d-host';
  container.appendChild(host);

  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true });
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(0, 3.1, 7.4);
  camera.lookAt(0, 0.55, 0);

  scene.add(new THREE.HemisphereLight(0xfff2d4, 0x5a4632, 1.45));
  const sun = new THREE.DirectionalLight(0xffe2ae, 2.5);
  sun.position.set(-4, 7, 5);
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0x9fb8c8, 0.65);
  fill.position.set(5, 3, -4);
  scene.add(fill);

  // 面案
  const boardMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2e, roughness: 0.92 });
  const board = new THREE.Mesh(new THREE.CylinderGeometry(2.65, 2.75, 0.22, 12), boardMat);
  board.position.y = -0.12;
  board.receiveShadow = true;
  scene.add(board);
  const clothMat = new THREE.MeshStandardMaterial({ color: 0xc7b58b, roughness: 1 });
  const cloth = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.4, 0.035, 12), clothMat);
  cloth.position.y = 0.01;
  scene.add(cloth);

  const geo = new THREE.SphereGeometry(1.32, 32, 20);
  const pos = geo.attributes.position;
  const base = new Float32Array(pos.array);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xe3cf9d, roughness: 0.96, metalness: 0, flatShading: true,
  });
  const dough = new THREE.Mesh(geo, mat);
  dough.scale.set(1.18, 0.78, 1.02);
  dough.position.y = 1.0;
  scene.add(dough);

  // 少量蒿籽黑点，随顶点一起变形
  const seedGeo = new THREE.SphereGeometry(0.022, 5, 4);
  const seedMat = new THREE.MeshStandardMaterial({ color: 0x6d5130, roughness: 1 });
  const seeds = new THREE.Group();
  for (let i = 0; i < 34; i += 1) {
    const s = new THREE.Mesh(seedGeo, seedMat);
    const a = i * 2.39996;
    const y = 0.15 + ((i * 37) % 100) / 130;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    s.position.set(Math.cos(a) * r * 1.335, y * 1.32, Math.sin(a) * r * 1.335);
    seeds.add(s);
  }
  dough.add(seeds);

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let press = 0;
  const pressLocal = new THREE.Vector3(0, 0.35, 1.3);
  let knead = 0;
  let smoothKnead = 0;
  let alive = true;
  let raf = 0;
  let last = performance.now();

  function resize() {
    const w = Math.max(1, host.clientWidth);
    const h = Math.max(1, host.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();

  function setPointer(e) {
    const r = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
  }

  function down(e) {
    if (e.button !== undefined && e.button !== 0) return;
    setPointer(e);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObject(dough, false)[0];
    // 面案范围内也允许揉，避免小面团难点中
    dragging = true;
    press = hit ? 1 : 0.45;
    if (hit) pressLocal.copy(dough.worldToLocal(hit.point.clone()));
    lastX = e.clientX;
    lastY = e.clientY;
    renderer.domElement.setPointerCapture?.(e.pointerId);
    host.classList.add('dragging');
    e.preventDefault();
  }

  function move(e) {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.4) return;
    setPointer(e);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObject(dough, false)[0];
    if (hit) pressLocal.copy(dough.worldToLocal(hit.point.clone()));
    knead = Math.min(1, knead + dist / 780);
    onKnead?.(knead, { dx, dy });
    onProgress?.(knead);
  }

  function up(e) {
    dragging = false;
    press = 0;
    host.classList.remove('dragging');
    if (e?.pointerId != null && renderer.domElement.hasPointerCapture?.(e.pointerId)) {
      renderer.domElement.releasePointerCapture(e.pointerId);
    }
  }

  const el = renderer.domElement;
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('pointerleave', (e) => { if (e.buttons === 0) up(e); });

  function deform(time) {
    const arr = pos.array;
    smoothKnead += (knead - smoothKnead) * 0.08;
    const k = smoothKnead;
    const pressAmt = press * (dragging ? 1 : 0);
    for (let i = 0; i < pos.count; i += 1) {
      const j = i * 3;
      const x = base[j];
      const y = base[j + 1];
      const z = base[j + 2];
      const yn = y / 1.32;
      const angle = Math.atan2(z, x);
      // 揉面：缓慢旋转的褶皱；按压：顶部/正面局部凹陷
      const wave = Math.sin(angle * 3 + time * 2.1 + yn * 4.2) * 0.035 * k
        + Math.sin(angle * 5 - time * 1.3) * 0.014 * k;
      const squash = 1 + wave;
      let nx = x * squash;
      let nz = z * squash;
      let ny = y * (1 - 0.08 * k * Math.max(0, yn));
      const front = Math.max(0, z / 1.32);
      const pdx = x - pressLocal.x;
      const pdy = y - pressLocal.y;
      const dent = Math.exp(-(pdx * pdx + pdy * pdy) / 0.55) * front * pressAmt * 0.34;
      nz -= dent;
      if (ny < -1.02) ny = -1.02 + (ny + 1.02) * 0.25;
      arr[j] = nx;
      arr[j + 1] = ny;
      arr[j + 2] = nz;
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    dough.rotation.y = Math.sin(time * 0.55) * 0.12 + k * 0.5;
    const s = 1 + Math.sin(time * 2.2) * 0.006 + k * 0.035;
    dough.scale.set(1.18 * s, 0.78 * (1 - k * 0.06), 1.02 * s);
  }

  function loop(now) {
    if (!alive) return;
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    deform(now / 1000);
    renderer.render(scene, camera);
    void dt;
  }
  raf = requestAnimationFrame(loop);

  return {
    setKnead(v) { knead = Math.max(0, Math.min(1, v)); },
    destroy() {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      geo.dispose();
      mat.dispose();
      seedGeo.dispose();
      seedMat.dispose();
      board.geometry.dispose();
      boardMat.dispose();
      cloth.geometry.dispose();
      clothMat.dispose();
      renderer.dispose();
      host.remove();
    },
  };
}
