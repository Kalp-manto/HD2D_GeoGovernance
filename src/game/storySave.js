/**
 * 剧情存档：只记录「哪些过场看过」，不记录分数、阶段或台账。
 * 旧键 geo4.progress.v1 / geo4.longline.v1 一律不碰。
 *
 * 结构：
 * { v: 1, levels: { 1: { seen: ['n01'], node: 'n02', at: 1734600000000 } } }
 */
export const STORY_KEY = 'geo4.story.v1';

const empty = () => ({ v: 1, levels: {} });

/** 宽容读取：缺键、坏 JSON、版本不符都返回空档，不抛错 */
export function readStory() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORY_KEY) || 'null');
    if (!raw || raw.v !== 1 || !raw.levels || typeof raw.levels !== 'object') return empty();
    const levels = {};
    for (const [key, val] of Object.entries(raw.levels)) {
      const id = Number(key);
      if (!Number.isFinite(id) || !val || typeof val !== 'object') continue;
      levels[id] = {
        seen: Array.isArray(val.seen) ? val.seen.filter((x) => typeof x === 'string') : [],
        node: typeof val.node === 'string' ? val.node : undefined,
        at: Number.isFinite(val.at) ? val.at : undefined,
      };
    }
    return { v: 1, levels };
  } catch (_) {
    return empty();
  }
}

/** 未知节点（版本回滚/改名）按「没看过」处理，从片头重播 */
export function hasSeenStory(levelId, nodeId) {
  if (!nodeId) return false;
  const level = readStory().levels[levelId];
  return !!level?.seen?.includes(nodeId);
}

/** 幂等标记：重复跳过/重看/刷新不会产生重复记录，也不会覆盖旧字段 */
export function markStorySeen(levelId, nodeId, node) {
  const data = readStory();
  const cur = data.levels[levelId] ?? { seen: [] };
  const seen = Array.isArray(cur.seen) ? [...cur.seen] : [];
  if (nodeId && !seen.includes(nodeId)) seen.push(nodeId);
  data.levels[levelId] = {
    seen,
    node: node ?? cur.node,
    at: Date.now(),
  };
  try {
    localStorage.setItem(STORY_KEY, JSON.stringify(data));
  } catch (_) {
    // 隐私模式/配额满时静默失败，不阻断过场
  }
  return data.levels[levelId];
}
