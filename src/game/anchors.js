/** 入口锚点：挂在村庄/室内建筑上方的像素牌，点击切换场景。
 *
 *  一个目标只保留一个锚点；阶段切换后由 Runner 统一重建，
 *  显示条件随 geo-clue / geo-op / geo-stage 重新求值。
 */
export function createAnchors({ level, scene, state, onEntry }) {
  const entries = level.entries ?? [];
  const mounted = new Map();
  let stageKey = null;

  function visible(a) {
    const w = a.visibleWhen;
    if (!w) return true;
    if (w.stages && w.stages !== '*') {
      if (!stageKey || !w.stages.includes(stageKey)) return false;
    }
    if (w.afterStage && !state.stages?.[w.afterStage]) return false;
    if (w.minClueNotes != null && (state.clues?.notes?.length ?? 0) < w.minClueNotes) return false;
    if (w.fn) {
      try { if (!w.fn({ level, stageKey, state })) return false; } catch (_) { return false; }
    }
    return true;
  }

  function heightAt(x, y) {
    return level.scene?.heightAt?.(x, y) ?? 0;
  }

  function add(a) {
    const [x, y] = a.at;
    const hs = scene.addHotspot({
      id: a.id,
      kind: 'entry',
      tag: a.label,
      sub: a.sub,
      icon: a.icon,
      at: [x, y, heightAt(x, y) + (a.lift ?? 4.5)],
      onClick: () => onEntry?.(a),
    });
    hs.el.classList.add('entry-anchor');
    hs.el.dataset.entry = a.id;
    if (a.bob) hs.el.style.setProperty('--bob', `${a.bob}px`);
    mounted.set(a.id, hs);
  }

  function clear() {
    for (const [id, hs] of mounted) {
      hs.el.remove();
      scene.hotspots = scene.hotspots.filter((x) => x !== hs);
      scene.markers = scene.markers.filter((x) => x !== hs);
      mounted.delete(id);
    }
  }

  function mount(key = stageKey) {
    stageKey = key ?? stageKey;
    clear();
    for (const a of entries) if (visible(a)) add(a);
  }

  function refresh() {
    for (const a of entries) {
      const hs = mounted.get(a.id);
      if (!visible(a)) {
        if (hs) {
          hs.el.remove();
          scene.hotspots = scene.hotspots.filter((x) => x !== hs);
          scene.markers = scene.markers.filter((x) => x !== hs);
          mounted.delete(a.id);
        }
      } else if (!hs) add(a);
    }
  }

  const onRefresh = () => refresh();
  window.addEventListener('geo-clue', onRefresh);
  window.addEventListener('geo-op', onRefresh);
  window.addEventListener('geo-stage', onRefresh);

  return {
    mount,
    clear,
    refresh,
    destroy() {
      window.removeEventListener('geo-clue', onRefresh);
      window.removeEventListener('geo-op', onRefresh);
      window.removeEventListener('geo-stage', onRefresh);
      for (const hs of mounted.values()) hs.el.remove();
      mounted.clear();
    },
  };
}
