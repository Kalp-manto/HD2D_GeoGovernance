/** 研究手册页模型：封面 → 作业 → 章节 → 条目 → 实测记录 → 口述自然线索。
 *
 *  只把 state 转成页面数据，不碰 DOM；页面块由 ui/bookview.js 渲染。
 */
import { BOOKS, CATEGORIES } from '../codex/schema.js';
import { unlockedEntries, chapterProgress } from '../codex/index.js';

const FIELD_CHAPTER = { 1: '风与沙', 2: '白与盐', 3: '石与土', 4: '河与账', 5: '湖与藻', 6: '海与潮' };

const TIER_LABEL = { best: '高', ok: '中', bad: '低' };

export function buildFieldPages({ level, state }) {
  const book = 'field';
  const entries = unlockedEntries(level.id, book, { state });
  const progress = chapterProgress(level.id, book, { state });
  const chapter = FIELD_CHAPTER[level.id] ?? level.title;
  const pages = [
    {
      kind: 'cover', id: 'field:cover', book, title: '研究手册',
      kicker: '区域环境调查记录', meta: [`第 ${level.id} 章 · ${chapter}`],
      art: BOOKS.field.cover,
    },
    { kind: 'workbench', id: 'workbench', book, title: '作业', retain: true },
    {
      kind: 'chapter', id: `field:chapter:${level.id}`, book,
      kicker: `第 ${level.id} 章 · ${level.region ?? ''}`,
      title: chapter,
      meta: [
        { label: '环境问题', value: level.problem ?? '' },
        { label: '已记录', value: `${progress.done} / ${progress.total}` },
      ],
      progress,
      art: BOOKS.field.illu,
    },
  ];

  for (const e of entries) {
    const blocks = e.body.map((text) => ({ type: 'p', text }));
    blocks.push({ type: 'source', text: sourceText(e.source) });
    pages.push({
      kind: 'entry', id: e.id, book, category: e.category,
      kicker: `${CATEGORIES[e.category]?.name ?? '记录'} · ${e.chapter}`,
      title: e.title, blocks, art: e.art,
    });
  }

  const records = (state.ledger?.records ?? []).filter((r) => r.source !== 'interview' && r.value != null);
  if (records.length) {
    pages.push({
      kind: 'entry', id: 'field:records', book, category: 'water',
      kicker: '点位记录 · 本次实测', title: '台账摘录',
      blocks: [
        {
          type: 'facts',
          rows: records.map((r) => ({
            label: `${r.pointName} · ${r.methodName}`,
            value: r.value,
            unit: r.unit,
            precision: `±${r.precision}%`,
            note: TIER_LABEL[r.tier] ?? '',
            tier: r.tier,
          })),
        },
        { type: 'source', text: '来源：本次作业台账，数值与作业台一致。' },
      ],
    });
  }

  const oral = (state.clues?.notes ?? []).filter((n) => n.kind === 'natural');
  if (oral.length) {
    pages.push({
      kind: 'entry', id: 'field:oral', book, category: 'climate',
      kicker: '口述记录 · 自然变化', title: '村民说的自然线索',
      blocks: [
        ...oral.map((n) => ({ type: 'quote', text: n.text, from: `${n.npc}（${n.role}）` })),
        { type: 'source', text: '来源：本次走访，原话记录。' },
      ],
    });
  }

  return pages;
}

function sourceText(src) {
  if (!src) return '来源：现场记录。';
  if (src.type === 'reading') return `来源：${src.ref}`;
  if (src.type === 'interview') return `来源：走访记录。${src.text ?? ''}`;
  return `来源：${src.text ?? '现场记录'}`;
}
