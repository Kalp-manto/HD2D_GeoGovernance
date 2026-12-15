/** 手册条目注册表与解锁判定。
 *
 *  codex 只依赖 state / longline 的只读查询，不依赖 UI 与关卡模块；
 *  条目按 level.id 自动注册，新增关卡只需加 codex/levels/levelN.js。
 */
import { TIER_RANK } from './schema.js';
import { hasReceipt, hasBadge } from '../game/longline.js';
import L1 from './levels/level1.js';
import L2 from './levels/level2.js';
import L3 from './levels/level3.js';
import L4 from './levels/level4.js';
import L5 from './levels/level5.js';
import L6 from './levels/level6.js';

const REGISTRY = { 1: L1, 2: L2, 3: L3, 4: L4, 5: L5, 6: L6 };

export function codexOf(levelId) {
  return REGISTRY[levelId] ?? { field: [], human: [] };
}

const hasKey = (state, key, minTier) => {
  const need = TIER_RANK[minTier] ?? 0;
  return !!state.ledger?.records?.some((r) => r.key === key
    && (TIER_RANK[r.tier] ?? 0) >= need);
};

function evalRule(rule, ctx) {
  if (!rule) return true;
  const { state } = ctx;
  switch (rule.type) {
    case 'always': return true;
    case 'key': return (rule.anyOf ?? []).some((k) => hasKey(state, k, rule.minTier));
    case 'clue': return !!state.clues?.collected?.[`${rule.npcId}:${rule.topicId}`];
    case 'branch': return hasReceipt(rule.receiptId) || hasBadge(rule.branchId);
    case 'stage': return !!state.stages?.[rule.stageKey];
    case 'all': return (rule.rules ?? []).every((r) => evalRule(r, ctx));
    case 'any': return (rule.rules ?? []).some((r) => evalRule(r, ctx));
    default: return false;
  }
}

export function isUnlocked(entry, ctx) {
  return evalRule(entry.unlock, ctx);
}

/** 当前已解锁条目，按 order 排序。 */
export function unlockedEntries(levelId, book, ctx) {
  return (codexOf(levelId)[book] ?? [])
    .filter((e) => isUnlocked(e, ctx))
    .sort((a, b) => a.order - b.order);
}

/** 章节进度：只给计数，不列未解锁标题。 */
export function chapterProgress(levelId, book, ctx) {
  const all = codexOf(levelId)[book] ?? [];
  return { total: all.length, done: all.filter((e) => isUnlocked(e, ctx)).length };
}
