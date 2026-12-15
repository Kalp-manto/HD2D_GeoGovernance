/** 可复用的三种分支阶段：成因判定、治理路线、延迟反馈。 */
import { h, sectionTitle, button, slider, meter, statRow, modal, clear } from '../ui/dom.js';
import { assessLedger, logDecision, scoreOf, starsOf } from './branch.js';

const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));

export function causeStage(cfg) {
  return {
    key: cfg.key ?? 'cause',
    name: cfg.name ?? '成因分支',
    brief: cfg.brief,
    mount(ctx) {
      const { ui, state } = ctx;
      const ledger = state.ledger || { records: [] };
      const assess = assessLedger(ledger, cfg.sides);
      state.assessment = assess;
      let picked = null;

      ui.appendChild(sectionTitle(cfg.title ?? '成因判定 · 分支'));

      const board = h('div', 'evidence-board');
      const col = (title, keys, hits, score, cls) => {
        const box = h('div', 'ev-col ' + cls);
        box.appendChild(h('div', 'ev-h', title));
        for (const k of keys) {
          const hit = hits.get(k);
          const row = h('div', 'ev-row' + (hit ? ' got' : ''));
          const src = hit?.rec.source === 'interview' ? ' · 口述' : '';
          row.innerHTML = hit
            ? `<span>${hit.rec.label}${src}</span><b>${hit.rec.value ?? ''}${hit.rec.unit ?? ''}</b><em class="cf ${hit.rec.tier}">${hit.rec.conf}</em>`
            : '<span>未测</span><b>—</b>';
          box.appendChild(row);
        }
        box.appendChild(h('div', 'ev-sum', `支撑分 ${score.toFixed(1)}`));
        return box;
      };
      board.append(
        col(cfg.sides.name?.natural ?? '自然侧', cfg.sides.natural, assess.natHits, assess.natural, 'nat'),
        col(cfg.sides.name?.human ?? '人为侧', cfg.sides.human, assess.humHits, assess.human, 'hum'),
      );
      ui.appendChild(board);

      const cards = h('div', 'branch-cards');
      ui.appendChild(cards);
      const hint = h('div', 'hint', '');
      ui.append(h('div', 'hint', '同一指标只认最可靠的那一条。'), hint);

      const submit = button(cfg.submitLabel ?? '提交成因结论', () => {
        const c = cfg.causes.find((x) => x.id === picked);
        const miss = c.need(assess);
        const grounded = miss.length === 0;
        const apply = () => {
          state.cause = { id: c.id, grounded };
          logDecision(state, {
            stage: '判因', title: `结论 ${c.id} · ${c.name}`,
            detail: `${cfg.sides.name?.natural ?? '自然侧'} ${assess.natural.toFixed(1)} 分 / ${cfg.sides.name?.human ?? '人为侧'} ${assess.human.toFixed(1)} 分。`
              + (grounded ? '支撑数据充分。' : `依据不足：${miss.join('；')}。`),
            tag: grounded ? '依据充分' : '依据不足', kind: grounded ? 'good' : 'bad',
          });
          ctx.done({
            score: grounded ? 92 : 56,
            label: grounded ? '成因结论有数据支撑' : '成因结论依据不足',
            detail: `${c.name}；自然 ${assess.natural.toFixed(1)} / 人为 ${assess.human.toFixed(1)}。`,
          });
        };
        if (!grounded) {
          modal({
            title: '依据不足，仍要提交吗？',
            body: `<p>你的结论缺少支撑：${miss.join('；')}。</p>
              <p class="quote">也可以就这么签字。只是往后两三年，没测过的变量会挨个找上来。</p>`,
            actions: [{ label: '回去补数据' }, { label: '坚持提交', cls: 'primary', onClick: apply }],
          });
          return;
        }
        apply();
      }, 'primary');
      submit.style.marginTop = '10px';
      ui.appendChild(submit);

      function paint() {
        clear(cards);
        for (const c of cfg.causes) {
          const miss = c.need(assess);
          const ok = miss.length === 0;
          const el = h('div', 'branch-card' + (picked === c.id ? ' picked' : '') + (ok ? ' ok' : ''));
          el.innerHTML = `<div class="bh"><span class="bid">${c.id}</span>${c.name}
              <em class="${ok ? 'good' : 'bad'}">${ok ? '依据充分' : '依据不足'}</em></div>
            <div class="bd">${c.brief}</div>
            <div class="bw">影响：${c.open}</div>
            ${miss.length ? `<div class="bm bad">缺少：${miss.join('；')}</div>` : ''}`;
          el.onclick = () => { picked = c.id; paint(); sync(); };
          cards.appendChild(el);
        }
      }
      function sync() {
        submit.disabled = !picked;
        if (!picked) { hint.textContent = '三条结论各有各的理，代价也各不相同。'; return; }
        const c = cfg.causes.find((x) => x.id === picked);
        const miss = c.need(assess);
        hint.innerHTML = miss.length
          ? `<span class="bad">这条结论目前依据不足：${miss.join('；')}</span>`
          : '<span class="good">这条结论有数据支撑，三年后不容易翻车。</span>';
      }
      paint();
      sync();
      if (cfg.say) ctx.say(cfg.say);
      return () => {};
    },
  };
}

export function planStage(cfg) {
  return {
    key: cfg.key ?? 'plan',
    name: cfg.name ?? '治理路线',
    brief: cfg.brief,
    mount(ctx) {
      const { ui, state } = ctx;
      const ledger = state.ledger || { records: [], slots: 6, used: 0 };
      const sl = ledger.slots || 6;
      const usedN = ledger.used ?? ledger.records.length;
      let picked = null;
      if (cfg.quota) state.quota = state.quota ?? cfg.quota.default ?? 0;

      ui.appendChild(sectionTitle(cfg.title ?? '治理路线 · 分支'));
      ui.appendChild(h('div', 'hint',
        `调查用掉 ${usedN}/${sl} 个作业时段。路线不再是"买不买得起"，而是"敢不敢承担它的副作用"。`));

      const cards = h('div', 'branch-cards');
      ui.appendChild(cards);

      let quotaS = null;
      if (cfg.quota) {
        const q = cfg.quota;
        const row = statRow(q.label, '');
        const m = meter({ value: 0, target: q.target ?? null });
        quotaS = slider({
          label: q.sliderLabel ?? q.label, min: q.min, max: q.max, step: 1,
          value: state.quota, unit: q.unit ?? '',
          onInput: (v) => { state.quota = v; paintQuota(); },
        });
        ui.append(row, m, quotaS);
        var paintQuota = () => {
          row.set(`${state.quota}${q.unit ?? ''}`, q.danger && q.danger(state.quota) ? 'bad' : '');
          m.set((state.quota - q.min) / Math.max(1, q.max - q.min) * 100, q.danger && q.danger(state.quota) ? 'bad' : '');
          paintPreview();
        };
      }

      const preview = h('div', 'hint', '');

      // 第三处耦合：离散选项（排水去向 / 生计替代 等）
      let paintChoice = null;
      if (cfg.choice) {
        const ch = cfg.choice;
        state.choice = state.choice ?? ch.default ?? ch.options[0].id;
        const box = h('div', '');
        box.appendChild(h('div', 'sub-label', ch.label));
        const row = h('div', 'branch-cards');
        box.appendChild(row);
        paintChoice = () => {
          clear(row);
          for (const o of ch.options) {
            const el = h('div', 'branch-card' + (state.choice === o.id ? ' picked' : ''));
            el.innerHTML = `<div class="bh">${o.name}</div><div class="bd">${o.desc}</div>`;
            el.onclick = () => { state.choice = o.id; paintChoice(); paintPreview(); };
            row.appendChild(el);
          }
        };
        ui.appendChild(box);
        paintChoice();
      }
      ui.appendChild(preview);

      const submit = button(cfg.submitLabel ?? '提交治理方案', () => {
        const r = cfg.routes.find((x) => x.id === picked);
        if (!r) return;
        const tips = cfg.coupling(r, state, ctx);
        const bad = tips.filter((t) => t.kind === 'bad')[0];
        const apply = () => {
          state.route = { id: r.id, cost: r.cost, name: r.name, variant: r.variant };
          logDecision(state, {
            stage: '施策', title: `${r.id} · ${r.name}（投入 ${r.cost}）`,
            detail: `${cfg.quota ? `调控量 ${state.quota}${cfg.quota.unit ?? ''}。` : ''}${bad ? bad.text : '路线与成因结论匹配。'}`,
            tag: bad ? '存在耦合风险' : '耦合合理', kind: bad ? 'warn' : 'good',
          });
          ctx.done({
            score: bad ? 64 : 90,
            label: r.name,
            detail: `参考投入 ${r.cost} 万元${cfg.quota ? `；调控量 ${state.quota}${cfg.quota.unit ?? ''}` : ''}。`,
          });
        };
        if (tips.some((t) => t.kind !== 'good')) {
          modal({
            title: '这条路线有耦合风险',
            body: `<p>${tips.filter((t) => t.kind !== 'good').map((t) => t.text).join('</p><p>')}</p>
              <p class="quote">可以照常提交，风险会在第 2–3 年兑现。</p>`,
            actions: [{ label: '再想想' }, { label: '仍然提交', cls: 'primary', onClick: apply }],
          });
          return;
        }
        apply();
      }, 'primary');
      submit.style.marginTop = '10px';
      ui.appendChild(submit);

      function paintPreview() {
        const r = cfg.routes.find((x) => x.id === picked);
        if (!r) { preview.textContent = '还没有定下路线。'; return; }
        const tips = cfg.coupling(r, state, ctx);
        preview.innerHTML = tips.length
          ? tips.map((t) => `<span class="${t.kind}">${t.text}</span>`).join('<br>')
          : '<span class="good">按目前的数据与配额，这条路线没有明显硬伤。</span>';
      }

      for (const r of cfg.routes) {
        const el = h('div', 'branch-card' + (picked === r.id ? ' picked' : ''));
        el.innerHTML = `<div class="bh"><span class="bid">${r.id}</span>${r.name}
            <em class="good">参考投入 ${r.cost}</em></div>
          <div class="bd">${r.body}</div>
          <div class="bw">见效：${r.speed}　·　副作用：${r.side}</div>`;
        el.onclick = () => {
          picked = r.id;
          for (const c of cards.children) c.classList.remove('picked');
          el.classList.add('picked');
          paintPreview();
        };
        cards.appendChild(el);
      }
      if (quotaS) paintQuota(); else paintPreview();
      if (cfg.say) ctx.say(cfg.say);
      return () => {};
    },
  };
}

export function aftermathStage(cfg) {
  return {
    key: cfg.key ?? 'aftermath',
    name: cfg.name ?? '三年回响',
    brief: cfg.brief ?? '一年一年往下推。每个事件都在检验你前面的判断。',
    mount(ctx) {
      const { ui, state } = ctx;
      const out = cfg.resolve(state);
      state.outcome = out;

      ui.appendChild(sectionTitle(cfg.title ?? '延迟反馈'));
      const list = h('div', 'event-list');
      ui.appendChild(list);
      const hint = h('div', 'hint', '');
      ui.appendChild(hint);
      const nextBtn = button('推进一年', () => step(), 'primary');
      nextBtn.style.marginTop = '10px';
      ui.appendChild(nextBtn);

      const years = [...new Set(out.events.map((e) => e.y))].sort();
      let yi = 0;

      function step() {
        const y = years[yi];
        for (const e of out.events.filter((x) => x.y === y)) {
          const row = h('div', 'event ' + e.kind);
          row.innerHTML = `<div class="eh">${e.title}</div><div class="et">${e.text}</div>`;
          list.appendChild(row);
        }
        yi += 1;
        if (yi >= years.length) {
          nextBtn.remove();
          finish();
        } else {
          hint.textContent = `第 ${y} 年的账，记下了。`;
        }
      }

      function finish() {
        ctx.scene.setVariant(out.variant, { animate: true, push: 8 });
        const vName = cfg.variantName?.[out.variant] ?? staticName[out.variant] ?? '现场';
        const tail = h('div', 'scene-note');
        tail.innerHTML = `<b>${cfg.sceneTitle ?? '治理后的现场'} · ${vName}</b>
          <span>${cfg.sceneText?.(out.variant, out) ?? ''}</span>`;
        ui.appendChild(tail);
        const done = button('提交结案', () => {
          const ax = out.axes;
          ctx.done({
            score: scoreOf(ax),
            label: `${cfg.sceneTitle ?? '结果'} · ${vName}`,
            detail: ax.map((a) => `${a.name} ${Math.round(a.value)}`).join(' / ') + '。',
          });
        }, 'primary');
        done.style.marginTop = '10px';
        ui.appendChild(done);
        if (cfg.say) ctx.say(cfg.say(out));
      }
      if (cfg.intro) ctx.say(cfg.intro);
      return () => {};
    },
  };
}

const staticName = { A: '基线', B: '主路线', C: '次路线', D: '退化' };

/** 统一的四轴结算，附决策回放 */
export function finalGrade(state, cfg) {
  const out = state.outcome || cfg.resolve(state);
  const total = scoreOf(out.axes);
  return {
    total,
    stars: starsOf(total),
    axes: out.axes,
    parts: cfg.parts.map((p) => ({
      h: p.h,
      s: state.stages[p.key]?.score ?? 0,
      l: state.stages[p.key]?.detail ?? '未完成',
    })),
    replay: [
      ...(state.hypothesis ? [{
        stage: '假设',
        title: cfg.hypoName?.[state.hypothesis] ?? '初始假设',
        detail: `调查结束时自然侧 ${(state.assessment?.natural ?? 0).toFixed(1)} 分 / 人为侧 ${(state.assessment?.human ?? 0).toFixed(1)} 分。`,
        tag: '初始假设', kind: 'warn',
      }] : []),
      ...(state.decisions || []).map((d) => ({
        stage: d.stage, title: d.title, detail: d.detail, tag: d.tag, kind: d.kind,
      })),
      ...(state.clues?.notes?.length ? [{
        stage: '走访',
        title: `走访村民 ${state.clues.notes.length} 条线索`,
        detail: state.clues.notes.slice(0, 3).map((n) => `${n.npc}：${n.title}`).join('；')
          + (state.clues.notes.length > 3 ? ' 等' : ''),
        tag: '口述证据', kind: 'good',
      }] : []),
      {
        stage: '结果',
        title: `${cfg.resultLabel?.(out) ?? '结果'}：${cfg.variantName?.[out.variant] ?? out.variant}`,
        detail: out.axes.map((a) => `${a.name} ${Math.round(a.value)}`).join(' / '),
        tag: out.variant === 'D' ? '代价兑现' : '站住了',
        kind: out.variant === 'D' ? 'bad' : 'good',
      },
    ],
  };
}

export { clamp };
