/** 书页渲染与翻页：只认识页面数据与页面块，不认识关卡。
 *
 *  - 单页书；封面 / 章节 / 条目 / 保留型作业页四种页面；
 *  - 翻页用 4 帧像素序列图，steps(4) 约 280ms，翻页期间锁输入；
 *  - 作业页是保留型页面：只切换显示，不重渲染，避免滑块与输入被销毁。
 */
import { h, clear } from './dom.js';
import { CATEGORIES } from '../codex/schema.js';

const FLIP_MS = 280;

export class BookView {
  constructor(host, { book, tabs = [], onPageChange } = {}) {
    this.host = host;
    this.book = book;
    this.pages = [];
    this.index = 0;
    this.turning = false;
    this.onPageChange = onPageChange;

    this.el = h('div', 'book-view');
    this.paper = h('div', 'book-paper');
    this.body = h('div', 'book-body');
    this.workbench = h('div', 'book-workbench');
    this.flip = h('div', 'book-flip');
    this.tabs = h('div', 'book-tabs');
    this.foot = h('div', 'book-foot');
    this.prev = h('button', 'book-arrow book-prev', '‹');
    this.next = h('button', 'book-arrow book-next', '›');
    this.no = h('span', 'book-no');
    this.prev.setAttribute('aria-label', '上一页');
    this.next.setAttribute('aria-label', '下一页');
    this.foot.append(this.prev, this.no, this.next);
    if (tabs.length) {
      for (const t of tabs) {
        const b = h('button', 'book-tab', t.label);
        b.style.backgroundImage = `url('${t.img}')`;
        b.onclick = () => this.gotoKind(t.kind);
        this.tabs.appendChild(b);
      }
      this.paper.classList.add('has-tabs');
    }
    this.paper.append(this.tabs, this.body, this.workbench);
    this.el.append(this.paper, this.flip, this.foot);
    host.appendChild(this.el);

    this.prev.onclick = () => this.turn(-1);
    this.next.onclick = () => this.turn(1);
    this.el.style.setProperty('--flip-url', `url('${book.flip}')`);
  }

  get page() { return this.pages[this.index] ?? null; }

  setPages(pages) {
    const keep = this.page?.id;
    this.pages = pages ?? [];
    let i = keep ? this.pages.findIndex((p) => p.id === keep) : 0;
    if (i < 0) i = Math.min(this.index, Math.max(0, this.pages.length - 1));
    this.index = Math.max(0, i);
    this.render();
  }

  gotoKind(kind) {
    const i = this.pages.findIndex((p) => p.kind === kind);
    if (i < 0 || i === this.index) return false;
    this.index = i;
    this.render();
    return true;
  }

  goto(id) {
    const i = this.pages.findIndex((p) => p.id === id);
    if (i < 0 || i === this.index) return false;
    this.index = i;
    this.render();
    return true;
  }

  turn(dir) {
    if (this.turning) return;
    const next = this.index + dir;
    if (next < 0 || next >= this.pages.length) return;
    this.turning = true;
    this.flip.className = 'book-flip on ' + (dir > 0 ? 'next' : 'prev');
    // 与 CSS steps(4) 同步：帧播完再换正文，避免文字被翻页层裁切
    window.setTimeout(() => {
      this.index = next;
      this.render();
    }, FLIP_MS);
    window.setTimeout(() => {
      this.flip.className = 'book-flip';
      this.turning = false;
    }, FLIP_MS + 40);
  }

  render() {
    const page = this.page;
    this.prev.disabled = this.index <= 0;
    this.next.disabled = this.index >= this.pages.length - 1;
    this.no.textContent = `${pad(this.index + 1)} / ${pad(this.pages.length)}`;
    if (!page) {
      clear(this.body);
      this.workbench.classList.remove('show');
      this.body.appendChild(h('div', 'book-empty', '还没有记录。'));
      return;
    }
    const isWorkbench = page.kind === 'workbench';
    this.workbench.classList.toggle('show', isWorkbench);
    this.paper.classList.toggle('has-workbench', isWorkbench);
    clear(this.body);
    if (isWorkbench) {
      this.body.appendChild(h('div', 'book-lead', this.workbench.dataset.stage || page.title || '作业台'));
      this.onPageChange?.(page);
      return;
    }
    this.renderPage(page);
    this.onPageChange?.(page);
  }

  renderPage(page) {
    if (page.kind === 'cover') {
      const cover = h('div', 'book-cover');
      cover.innerHTML = `<img class="book-cover-art" src="${page.art}" alt="">
        <div class="book-cover-tx"><div class="book-kicker">${page.kicker ?? ''}</div>
        <h2>${page.title}</h2>
        ${(page.meta ?? []).map((m) => `<p>${m}</p>`).join('')}</div>`;
      this.body.appendChild(cover);
      return;
    }
    if (page.kind === 'chapter') {
      const box = h('div', 'book-chapter');
      box.innerHTML = `${page.art ? `<img class="book-illu" src="${page.art}" alt="">` : ''}
        <div class="book-kicker">${page.kicker ?? ''}</div>
        <h3>${page.title}</h3>
        <div class="book-meta">${(page.meta ?? []).map((m) => `<div><span>${m.label}</span><b>${m.value}</b></div>`).join('')}</div>
        <div class="book-progress"><i style="width:${pct(page.progress)}%"></i></div>
        <p class="book-lead">已记录 ${page.progress?.done ?? 0} / ${page.progress?.total ?? 0} 条。</p>`;
      this.body.appendChild(box);
      return;
    }
    // entry
    const head = h('div', 'book-entry-head');
    const icon = page.art?.icon ?? CATEGORIES[page.category]?.icon;
    head.innerHTML = `${icon ? `<img class="book-entry-icon" src="${icon}" alt="">` : ''}
      <div><div class="book-kicker">${page.kicker ?? ''}</div><h3>${page.title}</h3></div>`;
    this.body.appendChild(head);
    for (const b of page.blocks ?? []) this.body.appendChild(renderBlock(b));
  }
}

function renderBlock(b) {
  if (b.type === 'p') {
    const p = h('p', 'book-p', b.text);
    return p;
  }
  if (b.type === 'facts') {
    const ul = h('ul', 'book-facts');
    for (const r of b.rows ?? []) {
      const li = h('li', 'book-fact ' + (r.tier ?? ''));
      const val = r.value == null ? '—' : `${r.value}${r.unit ?? ''}`;
      li.innerHTML = `<span>${r.label}</span><b>${val}</b>
        <em>${[r.precision, r.note].filter(Boolean).join(' · ')}</em>`;
      ul.appendChild(li);
    }
    return ul;
  }
  if (b.type === 'quote') {
    const q = h('blockquote', 'book-quote');
    q.innerHTML = `${b.text}<cite>—— ${b.from ?? ''}</cite>`;
    return q;
  }
  if (b.type === 'source') {
    return h('div', 'book-source', b.text);
  }
  if (b.type === 'list') {
    const ul = h('ul', 'book-list');
    for (const it of b.items ?? []) ul.appendChild(h('li', '', it));
    return ul;
  }
  return h('div', 'book-p', b.text ?? '');
}

const pad = (n) => String(n).padStart(2, '0');
const pct = (p) => (p?.total ? Math.round((p.done / p.total) * 100) : 0);
