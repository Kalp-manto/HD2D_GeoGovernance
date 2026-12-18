/** 右侧抽屉式书柜：研究手册 + 人文手账，共用 BookView 与翻页帧。
 *
 *  - Runner 级单例：run() 创建、exit() 销毁，跨阶段复用；
 *  - 阶段开始时自动展开研究手册的「作业」页，玩家可随时合上；
 *  - 进入村庄 / 室内 / NPC 对话 / 小游戏时由 CSS 自动隐藏。
 */
import { h, clear } from './dom.js';
import { BookView } from './bookview.js';
import { BOOKS } from '../codex/schema.js';
import { buildFieldPages } from '../game/fieldbook.js';
import { buildHumanPages } from '../game/humanbook.js';

export function createBookcase({ level, state, toast }) {
  const root = h('aside', 'bookcase');
  root.innerHTML = `
    <div class="bookcase-marks">
      <button class="book-mark" data-book="field" aria-label="研究手册">
        <img src="${BOOKS.field.mark}" alt=""><span>研究手册</span><i class="mark-dot"></i>
      </button>
      <button class="book-mark" data-book="human" aria-label="人文手账">
        <img src="${BOOKS.human.mark}" alt=""><span>人文手账</span><i class="mark-dot"></i>
      </button>
    </div>
    <div class="bookcase-drawer">
      <div class="bookcase-book">
        <img class="bookcase-spine" alt="">
        <div class="book-frame">
          <div class="book-host field"></div>
          <div class="book-host human"></div>
        </div>
      </div>
      <button class="bookcase-close" aria-label="合上书">×</button>
    </div>`;

  const marks = [...root.querySelectorAll('.book-mark')];
  const drawer = root.querySelector('.bookcase-drawer');
  const frame = root.querySelector('.book-frame');
  const spine = root.querySelector('.bookcase-spine');
  const hosts = { field: root.querySelector('.book-host.field'), human: root.querySelector('.book-host.human') };

  let current = 'field';
  let opened = false;
  let stageEl = null;
  let ready = false;
  let pendingWorkbench = false;
  const seen = { field: 0, human: 0 };

  const ctx = { level, state };
  const pages = {
    field: () => buildFieldPages(ctx),
    human: () => buildHumanPages(ctx),
  };
  const views = {
    field: new BookView(hosts.field, {
      book: BOOKS.field,
      tabs: [
        { label: '作业', kind: 'workbench', img: BOOKS.field.tabWork },
        { label: '判读', kind: 'chapter', img: BOOKS.field.tabRead },
      ],
    }),
    human: new BookView(hosts.human, {
      book: BOOKS.human,
      tabs: [
        { label: '风物', kind: 'chapter', img: BOOKS.human.tabScene },
        { label: '日子', kind: 'appendix', img: BOOKS.human.tabLife },
      ],
    }),
  };
  const workbench = views.field.workbench;

  function styleBook(id) {
    const b = BOOKS[id];
    drawer.style.setProperty('--book-frame', `url('${b.frame}')`);
    drawer.style.setProperty('--book-paper', `url('${b.paper}')`);
    frame.style.borderImageSource = `url('${b.frame}')`;
    spine.src = b.spine;
    hosts.field.style.display = id === 'field' ? 'block' : 'none';
    hosts.human.style.display = id === 'human' ? 'block' : 'none';
    marks.forEach((m) => m.classList.toggle('on', m.dataset.book === id));
    drawer.dataset.book = id;
  }

  function rebuild(id) {
    views[id].setPages(pages[id]());
    const n = views[id].pages.length;
    if (ready && n > seen[id]) marks.find((m) => m.dataset.book === id)?.classList.add('unread');
    seen[id] = n;
  }

  function refresh() {
    rebuild('field');
    rebuild('human');
    markTodo();
  }

  function markTodo() {
    const hasStage = !!stageEl;
    marks.find((m) => m.dataset.book === 'field')?.classList.toggle('todo', hasStage && !opened);
  }

  function select(id) {
    current = id;
    styleBook(id);
    rebuild(id);
    markTodo();
  }

  function open(id = current) {
    if (id !== current || !views[id].pages.length) select(id);
    if (id === 'field' && pendingWorkbench) {
      views.field.goto('workbench');
      pendingWorkbench = false;
    }
    opened = true;
    root.classList.add('open');
    document.body.classList.add('book-open');
    marks.find((m) => m.dataset.book === id)?.classList.remove('unread');
    markTodo();
  }

  function close() {
    opened = false;
    root.classList.remove('open');
    document.body.classList.remove('book-open');
    markTodo();
  }

  function toggle(id = current) {
    if (opened && id === current) close();
    else open(id);
  }

  function openWorkbench() {
    select('field');
    pendingWorkbench = false;
    views.field.goto('workbench');
    open('field');
  }

  function setStage({ name, el }) {
    clear(workbench);
    if (el) workbench.appendChild(el);
    workbench.dataset.stage = name ?? '';
    stageEl = el ?? null;
    pendingWorkbench = !!el;
    if (views.field.page?.kind === 'workbench') views.field.render();
    markTodo();
  }

  function clearStage() {
    clear(workbench);
    stageEl = null;
    markTodo();
  }

  for (const m of marks) {
    m.onclick = (e) => {
      e.stopPropagation();
      const id = m.dataset.book;
      if (opened && id === current) close();
      else open(id);
    };
  }
  root.querySelector('.bookcase-close').onclick = close;
  drawer.addEventListener('click', (e) => e.stopPropagation());

  const onKey = (e) => {
    if (!opened) return;
    if (document.body.classList.contains('vn-open')
      || document.body.classList.contains('village-open')
      || document.body.classList.contains('interior-open')) return;
    if (e.key === 'Escape') { close(); return; }
    if (e.key === 'ArrowLeft') { e.preventDefault(); views[current].turn(-1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); views[current].turn(1); }
  };
  const onRefresh = () => refresh();
  window.addEventListener('keydown', onKey);
  window.addEventListener('geo-clue', onRefresh);
  window.addEventListener('geo-op', onRefresh);
  window.addEventListener('geo-longline', onRefresh);

  document.getElementById('hud').appendChild(root);
  styleBook('field');
  rebuild('field');
  rebuild('human');
  seen.field = views.field.pages.length;
  seen.human = views.human.pages.length;
  ready = true;

  return {
    el: root,
    open,
    close,
    toggle,
    refresh,
    setStage,
    clearStage,
    openWorkbench,
    get isOpen() { return opened; },
    get book() { return current; },
    destroy() {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('geo-clue', onRefresh);
      window.removeEventListener('geo-op', onRefresh);
      window.removeEventListener('geo-longline', onRefresh);
      root.remove();
      document.body.classList.remove('book-open');
    },
  };
}
