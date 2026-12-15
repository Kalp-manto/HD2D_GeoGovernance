/** 长线记忆与徽章：只存"带回家的一件东西"，不参与任何一关的环境判定。
 *
 *  存档独立于 geo4.progress.v1，旧存档不受影响；家乡关（第 4 关）通过
 *  getMemoryPages / getBadges / getClayCreation 读取，不触碰主线数值。
 */
const KEY = 'geo4.longline.v1';

export const BADGES = {
  kouxian: {
    id: 'kouxian', name: '口弦合奏', level: 1, icon: '/art/game/badge_kouxian.png',
    desc: '跟老村长合完一段口弦。',
  },
  noodle: {
    id: 'noodle', name: '一碗蒿子面', level: 1, icon: '/art/game/badge_noodle.png',
    desc: '从和面到捞面，亲手做出一碗蒿子面。',
  },
  clay: {
    id: 'clay', name: '面塑小像', level: 2, icon: '/art/game/badge_clay.png',
    desc: '捏了一件面塑，寄回胡奶奶家。',
  },
  sunflower: {
    id: 'sunflower', name: '葵花收割', level: 2, icon: '/art/game/badge_sunflower.png',
    desc: '按收割要领，跟虎子比完一场。',
  },
};

/** 记忆页 = 一关的两件回执；页与乡村振兴方案段的对应关系见设计文档 2.2.1。 */
export const MEMORY_PAGES = {
  1: {
    page: 1, level: 1, place: '沙坡头', segment: 'D', segmentName: '社区参与与生计先行',
    receipts: [
      { id: 'kouxian_recording', name: '口弦录音', kind: '声音' },
      { id: 'haozi_recipe', name: '蒿子面方子', kind: '方子' },
    ],
  },
  2: {
    page: 2, level: 2, place: '河套', segment: 'B', segmentName: '候鸟节律与生态农业',
    receipts: [
      { id: 'dough_bird', name: '面塑小像', kind: '物件' },
      { id: 'sunflower_seeds', name: '葵花籽', kind: '物件' },
    ],
  },
};

const EMPTY = () => ({
  receipts: [],
  pages: [],
  badges: [],
  planSlots: {},
  clay: null,
  seenScenes: [],
  optionalTopics: [],
  lastSentFrom: null,
  updatedAt: null,
});

export function loadLongline() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    const s = { ...EMPTY(), ...(raw || {}) };
    s.receipts = Array.isArray(s.receipts) ? s.receipts : [];
    s.pages = Array.isArray(s.pages) ? s.pages : [];
    s.badges = Array.isArray(s.badges) ? s.badges : [];
    s.planSlots = s.planSlots && typeof s.planSlots === 'object' ? s.planSlots : {};
    return s;
  } catch (_) {
    return EMPTY();
  }
}

export function saveLongline(s) {
  s.updatedAt = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (_) { /* 存档失败不阻塞游戏 */ }
  window.dispatchEvent(new CustomEvent('geo-longline', { detail: s }));
  return s;
}

export function hasReceipt(id) {
  return loadLongline().receipts.some((r) => r.id === id);
}

export function hasBadge(id) {
  return loadLongline().badges.some((b) => b.id === id);
}

/** 收下一件回执；同页两件齐了就点亮记忆页，并写回方案段状态。 */
export function grantReceipt(id, meta = {}) {
  const s = loadLongline();
  if (s.receipts.some((r) => r.id === id)) return { state: s, isNew: false };
  s.receipts.push({
    id, name: meta.name ?? id, kind: meta.kind ?? '物件',
    level: meta.level ?? null, page: meta.page ?? null, at: Date.now(),
  });
  recompute(s);
  saveLongline(s);
  return { state: s, isNew: true };
}

export function grantBadge(id) {
  const meta = BADGES[id];
  if (!meta) return { state: loadLongline(), isNew: false };
  const s = loadLongline();
  if (s.badges.some((b) => b.id === id)) return { state: s, isNew: false };
  s.badges.push({ ...meta, at: Date.now() });
  saveLongline(s);
  return { state: s, isNew: true };
}

function recompute(s) {
  s.pages = [];
  for (const p of Object.values(MEMORY_PAGES)) {
    const got = p.receipts.filter((r) => s.receipts.some((x) => x.id === r.id));
    if (got.length >= p.receipts.length) {
      s.pages.push({ page: p.page, level: p.level, place: p.place, segment: p.segment, segmentName: p.segmentName });
    }
  }
  // 方案段：有整页 = complete；一页里只有一件 = default；一件没有 = missing
  const slots = {};
  for (const p of Object.values(MEMORY_PAGES)) {
    const n = p.receipts.filter((r) => s.receipts.some((x) => x.id === r.id)).length;
    slots[p.segment] = n >= p.receipts.length ? 'complete' : n > 0 ? 'default' : 'missing';
  }
  s.planSlots = slots;
}

export function getMemoryPages() {
  const s = loadLongline();
  return Object.values(MEMORY_PAGES).map((p) => {
    const got = p.receipts.filter((r) => s.receipts.some((x) => x.id === r.id));
    return { ...p, got, complete: got.length >= p.receipts.length };
  });
}

export function getBadges() {
  return loadLongline().badges;
}

/** 体素面塑：只存格子与配色，家乡关按同一份数据重建，不需要额外模型文件。 */
export function saveClayCreation(creation) {
  const s = loadLongline();
  s.clay = {
    voxels: creation.voxels ?? [],
    name: creation.name ?? '面塑小像',
    at: Date.now(),
  };
  saveLongline(s);
  return s.clay;
}

export function getClayCreation() {
  return loadLongline().clay;
}

/** 家乡关入口：一次取齐记忆页、徽章、方案段与窗台上的面塑。 */
export function getHomecomingSnapshot() {
  const s = loadLongline();
  return {
    pages: getMemoryPages(),
    badges: getBadges(),
    planSlots: s.planSlots,
    clay: s.clay,
  };
}
