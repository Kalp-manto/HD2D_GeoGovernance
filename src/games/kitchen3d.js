/** 蒿子面 · 统一低模 3D 厨房。
 *
 *  每个步骤创建一个独立场景：认料、揉面、醒面、擀面、切面、煮面、出锅。
 *  只负责模型、动画与指针手势；步骤完成和分数仍由 noodleCooking.js 判定。
 */
import * as THREE from 'three';

const C = {
  wood: 0x6b4a2e,
  woodLight: 0x9a7044,
  woodDark: 0x46301f,
  cloth: 0xc9b98f,
  dough: 0xe3cf9d,
  doughDark: 0xcdb783,
  flour: 0xf0e6cf,
  haozi: 0x7d7442,
  water: 0x8fb9bd,
  salt: 0xf4f0e4,
  chili: 0xa84432,
  metal: 0x8d9694,
  metalDark: 0x535e5d,
  iron: 0x303837,
  ceramic: 0xe5ddc8,
  ceramicBlue: 0x5e7f8a,
  noodle: 0xe8d39b,
  green: 0x6f8555,
  toast: 0xb9854d,
};

export function mountNoodleKitchen3D(container, mode = 'knead', opts = {}) {
  const host = document.createElement('div');
  host.className = 'kitchen3d-host mode-' + mode;
  container.appendChild(host);

  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true });
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(0, 5.3, 8.4);
  camera.lookAt(0, 0.55, 0);

  const hemi = new THREE.HemisphereLight(0xfff2d4, 0x5a4632, 1.55);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffe2ae, 2.35);
  sun.position.set(-4.5, 8, 5.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -7;
  sun.shadow.camera.right = 7;
  sun.shadow.camera.top = 7;
  sun.shadow.camera.bottom = -7;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 24;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0x9fb8c8, 0.65);
  fill.position.set(5, 3, -4);
  scene.add(fill);

  const root = new THREE.Group();
  scene.add(root);
  const content = new THREE.Group();
  root.add(content);

  const M = {};
  function material(key, color, rough = 0.9, extra = {}) {
    if (!M[key]) {
      M[key] = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, ...extra });
    }
    return M[key];
  }
  const wood = material('wood', C.wood);
  const woodLight = material('woodLight', C.woodLight);
  const woodDark = material('woodDark', C.woodDark);
  const clothMat = material('cloth', C.cloth, 1, { side: THREE.DoubleSide });
  const wetClothMat = material('wetCloth', 0x93a89c, 1, { side: THREE.DoubleSide });
  const doughMat = material('dough', C.dough, 0.98);
  const doughDarkMat = material('doughDark', C.doughDark, 1);
  const metal = material('metal', C.metal, 0.5, { metalness: 0.35 });
  const metalDark = material('metalDark', C.metalDark, 0.62, { metalness: 0.25 });
  const iron = material('iron', C.iron, 0.7, { metalness: 0.3 });
  const ceramic = material('ceramic', C.ceramic, 0.82, { side: THREE.DoubleSide });
  const ceramicBlue = material('ceramicBlue', C.ceramicBlue, 0.82, { side: THREE.DoubleSide });
  const noodleMat = material('noodle', C.noodle, 0.96);
  const waterMat = material('water', C.water, 0.28, { transparent: true, opacity: 0.72 });

  function addMesh(geo, mat, x = 0, y = 0, z = 0, parent = content) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  function box(w, h, d, x, y, z, mat, parent = content) {
    return addMesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent);
  }
  function cyl(rt, rb, h, seg, x, y, z, mat, parent = content) {
    return addMesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z, parent);
  }
  function sphere(r, x, y, z, mat, parent = content, seg = 16) {
    return addMesh(new THREE.SphereGeometry(r, seg, Math.max(8, Math.floor(seg * 0.65))), mat, x, y, z, parent);
  }

  // 统一的木面案与粗布
  box(7.8, 0.28, 4.9, 0, -0.30, 0, wood);
  box(7.35, 0.045, 4.45, 0, -0.135, 0, clothMat);
  for (const x of [-3.25, 3.25]) {
    for (const z of [1.85, -1.85]) box(0.34, 1.05, 0.34, x, -0.92, z, woodDark);
  }

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const pressPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.10);
  const hitPoint = new THREE.Vector3();
  const updateFns = [];
  const ac = new AbortController();
  const listen = (el, type, fn, opts = {}) => el.addEventListener(type, fn, { ...opts, signal: ac.signal });

  function setPointer(e) {
    const r = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
  }
  function planePoint(e) {
    setPointer(e);
    raycaster.setFromCamera(pointer, camera);
    return raycaster.ray.intersectPlane(pressPlane, hitPoint);
  }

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

  /* ------------------------------------------------------------ 小道具 */
  function makeBowl(x, z, scale = 1, filled = false) {
    const g = new THREE.Group();
    g.position.set(x, 0.02, z);
    g.scale.setScalar(scale);
    content.add(g);
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.42, 0.03),
      new THREE.Vector2(0.68, 0.20),
      new THREE.Vector2(0.84, 0.48),
      new THREE.Vector2(0.82, 0.58),
    ];
    addMesh(new THREE.LatheGeometry(pts, 18), ceramic, 0, 0, 0, g);
    const rim = addMesh(new THREE.TorusGeometry(0.82, 0.045, 8, 20), ceramicBlue, 0, 0.57, 0, g);
    rim.rotation.x = Math.PI / 2;
    if (filled) {
      const noodles = addMesh(new THREE.CylinderGeometry(0.70, 0.66, 0.10, 18), noodleMat, 0, 0.50, 0, g);
      noodles.scale.y = 0.7;
      for (let i = 0; i < 9; i += 1) {
        const a = i * 2.4;
        const strip = box(0.42 + (i % 3) * 0.08, 0.035, 0.075,
          Math.cos(a) * 0.30, 0.58 + (i % 2) * 0.025, Math.sin(a) * 0.28, noodleMat, g);
        strip.rotation.y = a;
      }
      const tofuMat = material('tofu', 0xe8dcc0, 0.95);
      const daylilyMat = material('daylily', 0x8a6b36, 0.95);
      for (let i = 0; i < 7; i += 1) {
        const a = i * 2.1;
        const top = box(0.16, 0.10, 0.16, Math.cos(a) * 0.42, 0.66, Math.sin(a) * 0.38,
          i % 3 === 0 ? daylilyMat : tofuMat, g);
        top.rotation.y = a;
      }
    }
    return g;
  }

  function makePin() {
    const g = new THREE.Group();
    const geo = new THREE.CylinderGeometry(0.27, 0.27, 3.35, 14);
    geo.rotateX(Math.PI / 2);
    const body = addMesh(geo, woodLight, 0, 0, 0, g);
    for (const z of [-1.92, 1.92]) {
      const hgeo = new THREE.CylinderGeometry(0.10, 0.10, 0.55, 10);
      hgeo.rotateX(Math.PI / 2);
      addMesh(hgeo, woodDark, 0, 0, z, g);
    }
    g.position.set(0, 0.40, 0.10);
    content.add(g);
    return { group: g, body };
  }

  function makeKnife() {
    const g = new THREE.Group();
    box(0.075, 0.62, 3.05, 0, 0, 0, metal, g);
    box(0.09, 0.08, 3.10, 0, -0.33, 0, metalDark, g);
    const handleGeo = new THREE.CylinderGeometry(0.10, 0.10, 1.15, 10);
    handleGeo.rotateZ(Math.PI / 2);
    addMesh(handleGeo, woodDark, 0.58, 0.36, 0, g);
    for (const z of [-1.1, 1.1]) {
      box(0.10, 0.18, 0.18, 0, 0.18, z, metalDark, g);
    }
    g.position.set(0, 1.45, 0.1);
    content.add(g);
    return g;
  }

  function makeSteam(x, z, y = 1.25) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    content.add(group);
    const steamMat = new THREE.MeshBasicMaterial({
      color: 0xf2ead8, transparent: true, opacity: 0.24, depthWrite: false,
    });
    const puffs = [];
    for (let i = 0; i < 12; i += 1) {
      const p = sphere(0.10 + (i % 3) * 0.035, 0, (i % 4) * 0.30, 0, steamMat, group, 8);
      p.castShadow = false;
      p.userData.phase = i / 12;
      p.userData.speed = 0.16 + (i % 4) * 0.025;
      puffs.push(p);
    }
    group.visible = false;
    updateFns.push((time) => {
      if (!group.visible) return;
      for (const p of puffs) {
        const t = (time * p.userData.speed + p.userData.phase) % 1;
        p.position.y = t * 1.7;
        p.position.x = Math.sin(time * 1.7 + p.userData.phase * 9) * 0.20;
        p.position.z = Math.cos(time * 1.3 + p.userData.phase * 7) * 0.16;
        p.scale.setScalar(0.65 + t * 1.5);
        p.material.opacity = 0.20 * (1 - t);
      }
    });
    return group;
  }

  /* ------------------------------------------------------------ 认料 */
  if (mode === 'ingredients') {
    const bowls = {};
    const defs = [
      ['flour', -2.55, 0.35, C.flour],
      ['haozi', -0.85, 0.35, C.haozi],
      ['water', 0.85, 0.35, C.water],
      ['salt', 2.55, 0.35, C.salt],
      ['chili', 3.05, -1.35, C.chili],
    ];
    for (const [id, x, z, color] of defs) {
      const g = makeBowl(x, z, id === 'chili' ? 0.62 : 0.82);
      const fillMat = id === 'water' ? waterMat : material('ing-' + id, color, 0.96);
      const fill = cyl(0.64, 0.60, 0.055, 18, 0, 0.48, 0, fillMat, g);
      fill.castShadow = false;
      bowls[id] = { group: g, added: false, baseY: g.position.y };
      if (id === 'chili') g.visible = true;
    }
    let t = 0;
    updateFns.push((time, dt) => {
      t += dt;
      for (const [id, b] of Object.entries(bowls)) {
        const targetY = b.baseY + (b.added ? 0.10 + Math.sin(t * 3) * 0.015 : 0);
        b.group.position.y += (targetY - b.group.position.y) * 0.12;
      }
    });
    return finish({
      addIngredient(id) {
        if (bowls[id]) bowls[id].added = true;
      },
    });
  }

  /* ------------------------------------------------------------ 揉面 */
  if (mode === 'knead') {
    const geo = new THREE.SphereGeometry(1.30, 30, 18);
    const pos = geo.attributes.position;
    const base = new Float32Array(pos.array);
    const dough = addMesh(geo, doughMat, 0, 0.93, 0.05);
    dough.scale.set(1.18, 0.76, 1.02);
    const seedGeo = new THREE.SphereGeometry(0.022, 5, 4);
    const seedMat = material('seed', 0x6d5130, 1);
    const seeds = new THREE.Group();
    for (let i = 0; i < 30; i += 1) {
      const s = addMesh(seedGeo, seedMat, 0, 0, 0, seeds);
      const a = i * 2.39996;
      const y = 0.15 + ((i * 37) % 100) / 130;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      s.position.set(Math.cos(a) * r * 1.325, y * 1.30, Math.sin(a) * r * 1.325);
    }
    dough.add(seeds);

    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let press = 0;
    let knead = 0;
    let smooth = 0;
    let doneFired = false;
    const pressLocal = new THREE.Vector3(0, 0.35, 1.3);
    const el = renderer.domElement;
    host.classList.add('interactive');

    listen(el, 'pointerdown', (e) => {
      dragging = true;
      press = 1;
      lastX = e.clientX;
      lastY = e.clientY;
      setPointer(e);
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObject(dough, false)[0];
      if (hit) pressLocal.copy(dough.worldToLocal(hit.point.clone()));
      el.setPointerCapture?.(e.pointerId);
      host.classList.add('dragging');
      e.preventDefault();
    });
    listen(el, 'pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      if (Math.hypot(dx, dy) < 0.4) return;
      knead = Math.min(1, knead + Math.hypot(dx, dy) / 780);
      opts.onKnead?.(knead);
      if (knead >= 0.985 && !doneFired) {
        doneFired = true;
        opts.onComplete?.();
      }
      setPointer(e);
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObject(dough, false)[0];
      if (hit) pressLocal.copy(dough.worldToLocal(hit.point.clone()));
    });
    const up = () => { dragging = false; press = 0; host.classList.remove('dragging'); };
    listen(el, 'pointerup', up);
    listen(el, 'pointercancel', up);

    updateFns.push((time) => {
      smooth += (knead - smooth) * 0.08;
      const arr = pos.array;
      for (let i = 0; i < pos.count; i += 1) {
        const j = i * 3;
        const x = base[j];
        const y = base[j + 1];
        const z = base[j + 2];
        const angle = Math.atan2(z, x);
        const wave = (Math.sin(angle * 3 + time * 2.1 + y * 4.2) * 0.035
          + Math.sin(angle * 5 - time * 1.3) * 0.014) * smooth;
        let nx = x * (1 + wave);
        let nz = z * (1 + wave);
        let ny = y * (1 - 0.07 * smooth * Math.max(0, y / 1.3));
        const front = Math.max(0, z / 1.3);
        const ddx = x - pressLocal.x;
        const ddy = y - pressLocal.y;
        nz -= Math.exp(-(ddx * ddx + ddy * ddy) / 0.55) * front * press * 0.30;
        if (ny < -1.0) ny = -1.0 + (ny + 1.0) * 0.25;
        arr[j] = nx; arr[j + 1] = ny; arr[j + 2] = nz;
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
      dough.rotation.y = Math.sin(time * 0.55) * 0.10 + smooth * 0.45;
      const s = 1 + Math.sin(time * 2.2) * 0.005 + smooth * 0.025;
      dough.scale.set(1.18 * s, 0.76 * (1 - smooth * 0.05), 1.02 * s);
    });
  }

  /* ------------------------------------------------------------ 醒面 */
  if (mode === 'rest') {
    const dough = sphere(1.25, -0.35, 0.82, 0.05, doughMat, content, 20);
    dough.scale.set(1.25, 0.70, 1.02);

    // 湿布：半球形罩面 + 垂落裙边，避免平面与面团曲面反复穿插
    const clothGroup = new THREE.Group();
    clothGroup.position.set(-0.35, 0.12, 0.05);
    content.add(clothGroup);
    const domeGeo = new THREE.SphereGeometry(1.43, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    const dome = addMesh(domeGeo, wetClothMat, 0, 0.58, 0, clothGroup);
    dome.scale.set(1.20, 0.92, 1.02);
    const skirtGeo = new THREE.CylinderGeometry(1.70, 1.82, 0.56, 22, 3, true);
    const sp = skirtGeo.attributes.position;
    for (let i = 0; i < sp.count; i += 1) {
      const a = Math.atan2(sp.getZ(i), sp.getX(i));
      sp.setX(i, sp.getX(i) * (1 + Math.sin(a * 9) * 0.025));
      sp.setZ(i, sp.getZ(i) * (1 + Math.cos(a * 8) * 0.025));
    }
    skirtGeo.computeVertexNormals();
    const skirt = addMesh(skirtGeo, wetClothMat, 0, 0.30, 0, clothGroup);
    skirt.scale.set(1.12, 1, 0.96);
    clothGroup.visible = false;

    let cover = 0;
    let target = 0;
    updateFns.push((time, dt) => {
      cover += (target - cover) * Math.min(1, dt * 4.2);
      clothGroup.visible = cover > 0.02;
      clothGroup.scale.setScalar(0.82 + cover * 0.18);
      clothGroup.rotation.y = (1 - cover) * 0.12;
      dome.position.y = 0.58 + Math.sin(time * 1.4) * 0.006 * cover;
      dough.scale.set(1.25 + cover * 0.04, 0.70 + cover * 0.018, 1.02 + cover * 0.035);
    });
    return finish({ setCovered(v) { target = v ? 1 : 0; } });
  }

  /* ------------------------------------------------------------ 擀面 */
  if (mode === 'roll') {
    const sheet = box(5.15, 0.18, 3.0, 0, 0.08, 0.05, doughMat);
    const pin = makePin();
    let dragging = false;
    let lastX = 0;
    let strokes = 0;
    let fired = false;
    let targetX = 0;
    host.classList.add('interactive');
    const el = renderer.domElement;
    listen(el, 'pointerdown', (e) => {
      dragging = true; lastX = e.clientX; el.setPointerCapture?.(e.pointerId);
      host.classList.add('dragging');
    });
    listen(el, 'pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      if (Math.abs(dx) < 0.4) return;
      strokes += Math.abs(dx);
      targetX = THREE.MathUtils.clamp(targetX + dx * 0.009, -2.15, 2.15);
      pin.body.rotation.z -= dx * 0.012;
      const p = Math.min(1, strokes / 720);
      opts.onRoll?.(p);
      if (p >= 1 && !fired) { fired = true; opts.onComplete?.(); }
    });
    const up = () => { dragging = false; host.classList.remove('dragging'); };
    listen(el, 'pointerup', up);
    listen(el, 'pointercancel', up);
    updateFns.push(() => {
      pin.group.position.x += (targetX - pin.group.position.x) * 0.22;
      const p = Math.min(1, strokes / 720);
      sheet.scale.y = 1 - p * 0.52;
      sheet.scale.x = 1 + p * 0.055;
      sheet.scale.z = 1 + p * 0.08;
      pin.group.position.y = 0.36 - p * 0.05;
    });
  }

  /* ------------------------------------------------------------ 切面 */
  if (mode === 'cut') {
    const sheet = box(5.4, 0.18, 3.15, 0, 0.08, 0.05, doughMat);
    const guides = [];
    for (const p of opts.cutLines ?? []) {
      const x = -2.7 + p * 5.4;
      const guide = box(0.022, 0.012, 2.92, x, 0.185, 0.05,
        material('guide' + p, 0xb28a4a, 1, { transparent: true, opacity: 0.62 }));
      guide.castShadow = false;
      guides.push(guide);
    }
    const knife = makeKnife();
    let idx = 0;
    let knifeT = 1;
    host.classList.add('interactive');
    const el = renderer.domElement;
    listen(el, 'pointerdown', (e) => {
      if (idx >= (opts.cutLines?.length ?? 8)) return;
      const pt = planePoint(e);
      if (!pt) return;
      if (pt.x < -2.75 || pt.x > 2.75 || pt.z < -1.55 || pt.z > 1.70) return;
      const p = THREE.MathUtils.clamp((pt.x + 2.7) / 5.4, 0, 1);
      const expected = opts.cutLines?.[idx] ?? p;
      const dev = Math.abs(p - expected);
      const mark = box(0.035, 0.018, 2.96, pt.x, 0.195, 0.05, doughDarkMat);
      mark.castShadow = false;
      knife.position.x = pt.x;
      knife.position.z = 0.08;
      knifeT = 0;
      idx += 1;
      opts.onCut?.({ index: idx - 1, p, dev });
      e.preventDefault();
    });
    updateFns.push((time, dt) => {
      if (knifeT < 1) {
        knifeT = Math.min(1, knifeT + dt * 3.4);
        const k = Math.sin(knifeT * Math.PI);
        knife.position.y = 1.45 - k * 1.13;
        knife.rotation.z = -0.06 * k;
      } else {
        knife.position.y = 1.45 + Math.sin(time * 1.4) * 0.015;
        knife.rotation.z *= 0.85;
      }
    });
    void sheet;
  }

  /* ------------------------------------------------------------ 煮面 */
  if (mode === 'boil') {
    // 炉灶、锅、水、案板上的切面与一旁的空碗
    box(2.8, 0.55, 2.5, -0.55, -0.02, 0, iron);
    box(2.35, 0.10, 2.05, -0.55, 0.30, 0, metalDark);
    const pot = new THREE.Group();
    pot.position.set(-0.55, 0.34, 0);
    content.add(pot);
    cyl(1.18, 1.02, 0.92, 18, 0, 0.48, 0, metalDark, pot);
    const rim = addMesh(new THREE.TorusGeometry(1.16, 0.065, 8, 22), metal, 0, 0.95, 0, pot);
    rim.rotation.x = Math.PI / 2;
    const water = cyl(1.04, 1.04, 0.035, 18, 0, 0.88, 0, waterMat, pot);
    water.castShadow = false;
    for (const z of [-1.22, 1.22]) {
      const handle = addMesh(new THREE.TorusGeometry(0.27, 0.055, 8, 14), iron, 0, 0.62, z, pot);
      handle.rotation.x = Math.PI / 2;
      handle.scale.y = 0.65;
    }
    makeBowl(2.55, 0.70, 0.9, false);

    const bundle = new THREE.Group();
    bundle.position.set(-2.85, 0.34, 0.55);
    content.add(bundle);
    for (let i = 0; i < 14; i += 1) {
      const n = box(0.075, 0.055, 1.15, (i % 7) * 0.10 - 0.30, Math.floor(i / 7) * 0.07,
        (i % 3) * 0.08 - 0.08, noodleMat, bundle);
      n.rotation.y = (i % 4 - 1.5) * 0.06;
    }
    const potNoodles = new THREE.Group();
    potNoodles.position.set(-0.55, 1.23, 0);
    potNoodles.visible = false;
    content.add(potNoodles);
    for (let i = 0; i < 16; i += 1) {
      const a = i * 2.25;
      const n = box(0.52, 0.035, 0.075, Math.cos(a) * 0.46, (i % 4) * 0.025,
        Math.sin(a) * 0.42, noodleMat, potNoodles);
      n.rotation.y = a;
    }
    const steam = makeSteam(-0.55, 0, 1.35);

    const bubbles = [];
    for (let i = 0; i < 10; i += 1) {
      const b = sphere(0.055, 0, 0.93, 0, waterMat, content, 8);
      b.castShadow = false;
      b.userData.a = i * 2.4;
      b.userData.r = 0.25 + (i % 4) * 0.17;
      b.visible = false;
      bubbles.push(b);
    }

    const scoop = new THREE.Group();
    const stickGeo = new THREE.CylinderGeometry(0.035, 0.045, 2.7, 7);
    stickGeo.rotateX(Math.PI / 2);
    for (const x of [-0.10, 0.10]) addMesh(stickGeo, woodDark, x, 0, 0, scoop);
    scoop.position.set(0.7, 1.7, 0.2);
    scoop.visible = false;
    content.add(scoop);

    let dropT = -1;
    let scoopT = -1;
    updateFns.push((time, dt) => {
      if (dropT >= 0 && dropT < 1) {
        dropT = Math.min(1, dropT + dt * 1.8);
        const k = dropT;
        bundle.position.x = -2.85 + 2.30 * k;
        bundle.position.y = 0.34 + Math.sin(k * Math.PI) * 0.85;
        bundle.position.z = 0.55 - 0.55 * k;
        bundle.rotation.z = k * 0.5;
        if (k >= 1) {
          bundle.visible = false;
          potNoodles.visible = true;
          steam.visible = true;
          for (const b of bubbles) b.visible = true;
        }
      }
      if (potNoodles.visible) {
        potNoodles.position.y = 1.20 + Math.sin(time * 3.1) * 0.025;
        for (let i = 0; i < bubbles.length; i += 1) {
          const b = bubbles[i];
          const a = b.userData.a + time * 0.8;
          b.position.set(-0.55 + Math.cos(a) * b.userData.r, 0.94 + Math.sin(time * 4 + i) * 0.018,
            Math.sin(a) * b.userData.r);
          const s = 0.7 + ((time * 0.8 + i * 0.17) % 1) * 0.9;
          b.scale.setScalar(s);
        }
      }
      if (scoopT >= 0 && scoopT < 1) {
        scoopT = Math.min(1, scoopT + dt * 1.25);
        const k = scoopT;
        scoop.visible = true;
        scoop.position.x = 0.7 - 0.55 * Math.sin(k * Math.PI);
        scoop.position.y = 1.70 - Math.sin(k * Math.PI) * 0.55 + k * 0.55;
        scoop.rotation.z = -0.25 * Math.sin(k * Math.PI);
        if (k > 0.55) potNoodles.position.y = 1.23 + (k - 0.55) * 1.5;
      }
    });
    return finish({
      dropNoodles() { if (dropT < 0) dropT = 0; },
      scoop() { if (scoopT < 0) scoopT = 0; },
    });
  }

  /* ------------------------------------------------------------ 出锅 */
  if (mode === 'done') {
    const bowl = makeBowl(0, 0.25, 1.55, true);
    bowl.position.y = 0.02;
    const steam = makeSteam(0, 0.25, 1.15);
    steam.visible = true;
    const chopGeo = new THREE.CylinderGeometry(0.035, 0.045, 2.9, 8);
    chopGeo.rotateZ(Math.PI / 2);
    for (const z of [-0.12, 0.12]) {
      const chop = addMesh(chopGeo, woodDark, 0.55, 1.00, 0.25 + z, content);
      chop.rotation.y = -0.28;
    }
    updateFns.push((time) => { bowl.rotation.y = Math.sin(time * 0.45) * 0.035; });
  }

  function finish(api = {}) {
    let alive = true;
    let raf = 0;
    let last = performance.now();
    const clockTime = { value: 0 };

    function loop(now) {
      if (!alive) return;
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      clockTime.value += dt;
      for (const fn of updateFns) fn(clockTime.value, dt);
      renderer.render(scene, camera);
    }
    raf = requestAnimationFrame(loop);

    return {
      ...api,
      destroy() {
        if (!alive) return;
        alive = false;
        cancelAnimationFrame(raf);
        ac.abort();
        ro.disconnect();
        root.traverse((o) => {
          if (o.isMesh) {
            o.geometry?.dispose();
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            for (const m of mats) m?.dispose();
          }
        });
        renderer.dispose();
        host.remove();
      },
    };
  }

  return finish();
}
