/** 人文手账页模型：封面 → 章节 → 条目 → 附录（行囊 / 徽章）。
 *
 *  条目正文来自 codex/levels；行囊与徽章只读 longline.js，不重复发放。
 */
import { BOOKS, CATEGORIES } from '../codex/schema.js';
import { unlockedEntries, chapterProgress } from '../codex/index.js';
import { getMemoryPages, getBadges, BADGES } from './longline.js';

const HUMAN_CHAPTER = { 1: '村里的声音', 2: '渠边的日子', 3: '火塘与山寨', 4: '渡口人家', 5: '湖边的生计', 6: '海上营生' };
const KIND_NAME = { 声音: '声音', 方子: '方子', 物件: '物件' };

export function buildHumanPages({ level, state }) {
  const book = 'human';
  const entries = unlockedEntries(level.id, book, { state });
  const progress = chapterProgress(level.id, book, { state });
  const chapter = HUMAN_CHAPTER[level.id] ?? level.title;
  const pages = [
    {
      kind: 'cover', id: 'human:cover', book, title: '人文手账',
      kicker: '风物与日子', meta: [`第 ${level.id} 章 · ${chapter}`],
      art: BOOKS.human.cover,
    },
    {
      kind: 'chapter', id: `human:chapter:${level.id}`, book,
      kicker: `第 ${level.id} 章 · ${level.region ?? ''}`,
      title: chapter,
      meta: [
        { label: '人文线索', value: `${progress.done} / ${progress.total}` },
        { label: '行囊', value: `${getMemoryPages().reduce((n, p) => n + p.got.length, 0)} 件` },
      ],
      progress,
      art: BOOKS.human.illu,
    },
  ];

  for (const e of entries) {
    const blocks = e.body.map((text) => ({ type: 'p', text }));
    blocks.push({ type: 'source', text: e.source?.type === 'interview'
      ? `来源：${e.source.text ?? '走访记录'}`
      : `来源：${e.source?.ref ?? '走访记录'}` });
    pages.push({
      kind: 'entry', id: e.id, book, category: e.category,
      kicker: `${CATEGORIES[e.category]?.name ?? '风物'} · ${e.chapter}`,
      title: e.title, blocks, art: e.art,
    });
  }

  const bagItems = [];
  for (const p of getMemoryPages()) {
    for (const r of p.got) bagItems.push(`${p.place} · ${r.name}（${KIND_NAME[r.kind] ?? r.kind}）`);
  }
  const badges = getBadges();
  const badgeItems = Object.values(BADGES).map((b) => (badges.some((x) => x.id === b.id)
    ? `${b.name} · ${b.desc}`
    : `${b.name} · 未得`));
  pages.push({
    kind: 'appendix', id: 'human:appendix', book, category: 'craft',
    kicker: '附录 · 带回来的东西', title: '行囊与徽章',
    blocks: [
      { type: 'list', items: bagItems.length ? bagItems : ['行囊还空着。'] },
      { type: 'list', items: badgeItems },
      { type: 'source', text: '来源：行囊与徽章账户，跨关保留。' },
    ],
  });

  return pages;
}
