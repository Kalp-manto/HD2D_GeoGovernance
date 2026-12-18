/**
 * 场景时间轴：把镜头、场景组件、角色精灵与对白串成一段可跳过的演出。
 *
 * 契约：
 * - 每个 cue 必须有 dur（毫秒）和终态 poster；poster 幂等，只写终态。
 * - update(t) 只写数值，t ∈ [0,1]；不要在 update 里 new 对象。
 * - play() 返回的 Promise 只会 resolve 一次：播完、skip()、abort()、看门狗超时都会 resolve。
 * - skip() 按队列顺序执行所有 cue 的终态（poster），跳过点之后的 cue 也一起落位，
 *   因此「跳过」与「播完」得到同一份终态。
 */

/** 常用缓动；与 hd2d.js 的 quintic 保持一致的观感 */
export const EASINGS = {
  linear: (t) => t,
  inQuad: (t) => t * t,
  outQuad: (t) => 1 - (1 - t) * (1 - t),
  inOutQuad: (t) => (t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2),
  inCubic: (t) => t * t * t,
  outCubic: (t) => 1 - (1 - t) ** 3,
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2),
  inOutQuint: (t) => (t < 0.5 ? 16 * t ** 5 : 1 - ((-2 * t + 2) ** 5) / 2),
  outBack: (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2,
  steps2: (t) => (t < 0.5 ? 0 : 1),
};

const easeOf = (ease) => (typeof ease === 'function' ? ease : EASINGS[ease] ?? EASINGS.linear);

const rawVec = (v) => (v?.isVector3 ? v : { x: v?.[0] ?? 0, y: v?.[1] ?? 0, z: v?.[2] ?? 0 });

/** 把 seq/all 树编译成「绝对开始时间 + 时长」的平坦 cue 列表 */
function compile(node, start) {
  const n = Array.isArray(node) ? { type: 'seq', items: node } : node;
  if (!n) return { duration: 0, items: [] };
  if (n.type === 'seq') {
    let cursor = start;
    const items = [];
    for (const child of n.items ?? []) {
      const r = compile(child, cursor);
      items.push(...r.items);
      cursor += r.duration;
    }
    return { duration: cursor - start, items };
  }
  if (n.type === 'all') {
    let duration = 0;
    const items = [];
    for (const child of n.items ?? []) {
      const r = compile(child, start);
      items.push(...r.items);
      duration = Math.max(duration, r.duration);
    }
    return { duration, items };
  }
  const dur = Math.max(0, n.dur ?? 0);
  return { duration: dur, items: [{ ...n, start, dur }] };
}

export function createTimeline(scene, { onSay } = {}) {
  let items = [];
  let total = 0;
  let elapsed = 0;
  let playing = false;
  let paused = false;
  let offFrame = null;
  let watchdog = 0;
  let lastProgress = 0;
  let resolvePlay = null;

  const cue = (def) => ({
    type: 'cue',
    id: def.id,
    dur: Math.max(0, def.dur ?? 0),
    onStart: def.onStart,
    onEnd: def.onEnd,
    update: def.update,
    poster: def.poster ?? (def.update ? () => def.update(1) : undefined),
  });

  const seq = (...list) => ({ type: 'seq', items: list.flat(Infinity).filter(Boolean) });
  const all = (...list) => ({ type: 'all', items: list.flat(Infinity).filter(Boolean) });
  const wait = (ms) => cue({ id: 'wait', dur: ms });

  /** 纯函数副作用：正常播放执行一次，跳过时按队列位置执行一次 */
  const call = (fn, id = 'call') => ({
    type: 'cue',
    id,
    dur: 0,
    onStart: fn,
    poster: undefined,
  });

  const camSnapshot = () => ({
    radius: scene.camState.radius,
    phi: scene.camState.phi,
    theta: scene.camState.theta,
    target: scene.camState.target.clone(),
  });

  const applyCam = (from, to, e) => {
    const s = scene.camState;
    s.radius = from.radius + (to.radius - from.radius) * e;
    s.phi = from.phi + (to.phi - from.phi) * e;
    s.theta = from.theta + (to.theta - from.theta) * e;
    s.target.lerpVectors(from.target, to.target, e);
    scene._updateCamera(true);
  };

  /** 运镜：只写 camState，随后立刻收敛相机，避免 0.12 lerp 造成的「跳过没跳」 */
  const camTo = (to, dur = 1000, { ease = 'inOutQuint', id = 'cam' } = {}) => {
    const fn = easeOf(ease);
    let from = null;
    let dst = null;
    const build = () => {
      from = camSnapshot();
      const p = rawVec(to.target ?? from.target);
      dst = {
        radius: to.radius ?? from.radius,
        phi: to.phi ?? from.phi,
        theta: to.theta ?? from.theta,
        target: from.target.clone().set(p.x, p.y, p.z),
      };
    };
    return cue({
      id,
      dur,
      onStart: build,
      update: (t) => { if (!dst) build(); applyCam(from, dst, fn(t)); },
      poster: () => { if (!dst) build(); applyCam(from, dst, 1); },
    });
  };

  /** 场景组件/精灵位移 */
  const moveTo = (obj, to, dur = 600, { ease = 'inOutQuad', id = 'move' } = {}) => {
    const fn = easeOf(ease);
    let from = null;
    let dst = null;
    const build = () => {
      from = obj.position.clone();
      const p = rawVec(to);
      dst = from.clone().set(p.x, p.y, p.z);
    };
    return cue({
      id,
      dur,
      onStart: build,
      update: (t) => { if (!dst) build(); obj.position.lerpVectors(from, dst, fn(t)); },
      poster: () => { if (!dst) build(); obj.position.copy(dst); },
    });
  };

  /** 数值属性（rotation.x/y/z、材质 opacity 等） */
  const numTo = (obj, key, to, dur = 500, { ease = 'inOutQuad', id = 'num' } = {}) => {
    const fn = easeOf(ease);
    let from = null;
    const build = () => { from = obj[key] ?? 0; };
    return cue({
      id,
      dur,
      onStart: build,
      update: (t) => { if (from === null) build(); obj[key] = from + (to - from) * fn(t); },
      poster: () => { if (from === null) build(); obj[key] = to; },
    });
  };

  /** 对白：打字机 + 停留；跳过时直接置为完整句 */
  const say = (text, { who = '', hold = 1600, type = 26 } = {}) => {
    const typeMs = Math.max(0, text.length * type);
    return cue({
      id: 'say',
      dur: typeMs + hold,
      onStart: () => onSay?.({ text, who, full: false }),
      poster: () => onSay?.({ text, who, full: true }),
      onEnd: () => onSay?.({ clear: true }),
    });
  };

  const disarm = () => {
    if (watchdog) clearInterval(watchdog);
    watchdog = 0;
  };

  /** 看门狗只看「是否还在推进」，不预设总时长：低帧率下不会把正常播放提前掐断 */
  const arm = () => {
    lastProgress = Date.now();
    if (watchdog) return;
    watchdog = setInterval(() => {
      if (!playing || paused) return;
      if (Date.now() - lastProgress > 8000) skip();
    }, 1000);
  };

  const finish = () => {
    if (!playing) return;
    playing = false;
    paused = false;
    if (offFrame) offFrame();
    offFrame = null;
    disarm();
    const done = resolvePlay;
    resolvePlay = null;
    done?.();
  };

  const tick = (dt) => {
    if (!playing || paused) return;
    elapsed += Math.min(Math.max(dt, 0), 0.1) * 1000;
    lastProgress = Date.now();
    for (const it of items) {
      if (elapsed < it.start) continue;
      if (it.ended) continue;
      const local = it.dur > 0 ? Math.min(1, (elapsed - it.start) / it.dur) : 1;
      if (!it.started) {
        it.started = true;
        it.onStart?.();
        // 相位标记可能在这一刻请求暂停，暂停后不再启动同一帧的后续 cue
        if (paused) break;
      }
      it.update?.(local);
      if (local >= 1) {
        it.ended = true;
        it.onEnd?.();
      }
    }
    if (elapsed >= total) finish();
  };

  /** 调试用：停在某一帧（截图/验收），暂停期间看门狗不触发 */
  const pause = () => {
    if (!playing || paused) return;
    paused = true;
    disarm();
  };

  const resume = () => {
    if (!playing || !paused) return;
    paused = false;
    arm();
  };

  /** 跳到整段演出终态：所有 cue 依次落到 poster，然后 resolve */
  const skip = () => {
    if (!playing) return;
    paused = false;
    for (const it of items) {
      if (!it.started) {
        it.started = true;
        it.onStart?.();
      }
      it.update?.(1);
      if (!it.ended) {
        it.ended = true;
        it.onEnd?.();
      }
    }
    for (const it of items) it.poster?.();
    elapsed = total;
    finish();
  };

  /** 中止：不落终态，只保证 Promise 结算（退出关卡/销毁时用） */
  const abort = () => {
    if (!playing) {
      offFrame?.();
      offFrame = null;
      disarm();
      return;
    }
    finish();
  };

  const play = (root) => {
    abort();
    const compiled = compile(root, 0);
    items = compiled.items.map((it) => ({ ...it, started: false, ended: false }));
    total = Math.max(1, compiled.duration);
    elapsed = 0;
    playing = true;
    paused = false;
    return new Promise((resolve) => {
      resolvePlay = resolve;
      offFrame = scene.onFrame((dt) => tick(dt));
      arm();
      tick(0);
    });
  };

  const destroy = () => {
    abort();
    items = [];
  };

  return {
    cue, seq, all, wait, call,
    camTo, moveTo, numTo, say,
    play, skip, abort, destroy, pause, resume,
    get playing() { return playing; },
    get paused() { return paused; },
    get duration() { return total; },
  };
}
