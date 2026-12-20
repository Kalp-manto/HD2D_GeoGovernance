/** NPC 走访：不占作业时段的口述线索系统。
 *
 *  对话按状态机推进（首次 / 已聊 / 已说透 / 可帮忙 / 已完成）：
 *  - 首次见面只播一次 introFirst；
 *  - 已记话题再点只给一句 repeat，不复述数字；
 *  - 有小游戏的 NPC 问完关键话题后，再次点击直接进入“搭把手”入口。
 *  采集逻辑（clues / ledger / hints / geo-clue 事件）沿用旧版。
 */
import { h, clear } from '../ui/dom.js';
import { createLedger } from './ops.js';
import {
  NPC_STATE, resolveNpcState, markNpcSeen, topicsDone, repeatLineOf,
} from './npcState.js';

const TIER_CONF = { best: '高', ok: '中', bad: '低' };
const TYPE_MS = 26;

export function createInterviewHub({
  level, data, state, toast, getHelp,
}) {
  const npcs = data?.npcs || [];
  if (!npcs.length) return null;

  const ledger = state.ledger || (state.ledger = createLedger(level.slots ?? 6));
  const clues = state.clues || (state.clues = { collected: {}, notes: [], hints: [] });
  const spots = new Map((level.scene?.villagers || []).map((v) => [v.npcId, v]));
  const recentNpcs = [];
  const MAX_STAGE_NPCS = 3;

  let currentNpc = npcs[0];
  let mode = 'topics'; // topics | dialogue | clue
  let busy = false;
  let fixedActions = false;
  let destroyed = false;

  let lines = [];
  let lineIndex = 0;
  let typing = false;
  let typeTimer = 0;
  let fullText = '';
  let onDialogueEnd = null;

  const layer = h('div', 'iv-layer vn-layer');
  layer.style.display = 'none';
  layer.innerHTML = `
    <div class="vn-shade"></div>
    <button class="vn-close" aria-label="关闭">×</button>
    <div class="vn-portraits" aria-hidden="true">
      <div class="vn-npcs"></div>
      <div class="vn-pt huzi" data-speaker="虎子">
        <div class="vn-cut"><img alt=""></div><span>虎子</span>
      </div>
    </div>
    <div class="vn-box">
      <div class="vn-name"></div>
      <div class="vn-text"><span class="vn-typed"></span><i class="vn-caret"></i></div>
      <div class="vn-extra"></div>
      <div class="vn-actions"></div>
      <div class="vn-key">空格</div>
    </div>`;

  const npcStage = layer.querySelector('.vn-npcs');
  const huziImg = layer.querySelector('.vn-pt.huzi img');
  const nameEl = layer.querySelector('.vn-name');
  const typedEl = layer.querySelector('.vn-typed');
  const caretEl = layer.querySelector('.vn-caret');
  const extraEl = layer.querySelector('.vn-extra');
  const actions = layer.querySelector('.vn-actions');
  const boxEl = layer.querySelector('.vn-box');
  const keyEl = layer.querySelector('.vn-key');

  setPortrait(huziImg, { id: 'huzi', name: '虎子', portrait: '/art/portrait/portrait_huzi.png' }, true);

  const topicKey = (npc, topic) => `${npc.id}:${topic.id}`;
  const collected = (npc, topic) => !!clues.collected[topicKey(npc, topic)];

  function portraitCandidates(npc) {
    const spot = spots.get(npc.id);
    const sprite = spot?.sprite ?? npc.sprite ?? 'crew_stand';
    const list = [
      npc.portrait,
      spot?.portrait,
      `/art/portrait/portrait_l${level.id}_${npc.id}.png`,
      `/art/portrait/portrait_${npc.id}.png`,
      `/art/portrait/portrait_${sprite}.png`,
      '/art/portrait/portrait_default.png',
    ];
    return list.filter(Boolean);
  }

  function fullBodyCandidates(npc) {
    return portraitCandidates(npc).map((url) => url.replace('/art/portrait/', '/art/portrait_full/'));
  }

  function setPortrait(img, npc, fullBody = false) {
    const sig = `l${level.id}:${npc.id}:${fullBody ? 'full' : 'bust'}`;
    if (img.dataset.portraitSig === sig) return;
    img.dataset.portraitSig = sig;
    const list = fullBody ? fullBodyCandidates(npc) : portraitCandidates(npc);
    let i = 0;
    img.onerror = () => {
      i += 1;
      if (i < list.length) img.src = list[i];
      else if (fullBody) {
        img.onerror = null;
        setPortrait(img, npc, false);
      } else { img.onerror = null; img.src = '/art/portrait/portrait_default.png'; }
    };
    img.src = list[0];
  }

  function rememberNpc(npc) {
    const i = recentNpcs.indexOf(npc);
    if (i >= 0) recentNpcs.splice(i, 1);
    recentNpcs.unshift(npc);
    while (recentNpcs.length > MAX_STAGE_NPCS) recentNpcs.pop();
  }

  function resolveClue(npc, topic) {
    if (topic.clue) {
      return { title: topic.title, kind: topic.kind ?? 'human', ...topic.clue };
    }
    if (topic.yieldFrom) {
      const pt = (level.fieldwork?.points || []).find((p) => p.id === topic.yieldFrom);
      const y = pt?.yields?.interview;
      if (y) {
        return {
          title: topic.title ?? y.label,
          kind: topic.kind ?? (y.key ? 'human' : 'natural'),
          pointId: pt.id,
          pointName: pt.name,
          key: y.key,
          label: y.label,
          value: y.value,
          unit: y.unit,
          tier: y.tier,
          text: y.text,
          why: y.why,
          precision: topic.precision ?? (y.tier === 'best' ? 8 : 12),
          hint: topic.hint,
        };
      }
    }
    if (topic.text || topic.key) {
      return {
        title: topic.title ?? topic.q,
        kind: topic.kind ?? (topic.key ? 'human' : 'natural'),
        key: topic.key ?? null,
        label: topic.label ?? topic.title ?? topic.q,
        value: topic.value,
        unit: topic.unit ?? '',
        tier: topic.tier ?? 'ok',
        precision: topic.precision ?? 12,
        text: topic.text ?? topic.lines?.[topic.lines.length - 1] ?? '',
        why: topic.why ?? '',
        pointId: topic.pointId,
        pointName: topic.pointName,
        hint: topic.hint,
      };
    }
    return {
      title: topic.title ?? topic.q,
      kind: topic.kind ?? 'natural',
      text: topic.lines?.[topic.lines.length - 1] ?? '',
      precision: topic.precision ?? 15,
      hint: topic.hint,
    };
  }

  function collect(npc, topic) {
    const key = topicKey(npc, topic);
    if (clues.collected[key]) return null;
    const clue = resolveClue(npc, topic);
    clues.collected[key] = true;
    clues.notes.push({
      id: key, npc: npc.name, role: npc.role, kind: clue.kind,
      title: clue.title, text: clue.text, key: clue.key ?? null,
    });
    if (clue.hint) {
      const dup = clues.hints.some((x) => x.pointId === clue.hint.pointId
        && x.methodId === clue.hint.methodId && x.text === clue.hint.text);
      if (!dup) clues.hints.push({ ...clue.hint, from: npc.name });
    }
    if (clue.key) {
      ledger.records.push({
        id: `iv:${key}`, pointId: clue.pointId ?? 'iv', pointName: clue.pointName ?? npc.name,
        methodId: 'interview', methodName: '走访',
        key: clue.key, label: clue.label, value: clue.value ?? null, unit: clue.unit ?? '',
        text: clue.text, why: clue.why ?? '', tier: clue.tier ?? 'ok',
        precision: clue.precision ?? 12, conf: TIER_CONF[clue.tier ?? 'ok'],
        cost: 0, source: 'interview',
      });
    }
    window.dispatchEvent(new CustomEvent('geo-clue', { detail: clue }));
    return clue;
  }

  /* ------------------------------------------------------------ 立绘层 */
  function npcElement(npc) {
    let el = npcStage.querySelector(`[data-npc-id="${npc.id}"]`);
    if (el) return el;
    el = document.createElement('div');
    el.className = 'vn-pt npc';
    el.dataset.npcId = npc.id;
    el.innerHTML = '<div class="vn-cut"><img alt=""></div><span></span>';
    el.querySelector('span').textContent = npc.name;
    setPortrait(el.querySelector('img'), npc, true);
    npcStage.appendChild(el);
    return el;
  }

  function syncPortraits() {
    const huziEl = layer.querySelector('.vn-pt.huzi');
    const line = (mode === 'dialogue' || mode === 'talk') ? lines[lineIndex] : null;
    const speakingName = line?.speaker ?? (mode === 'topics' || mode === 'clue' ? currentNpc.name : '');
    const playerSpeaking = !!line?.me;
    const huziSpeaking = !playerSpeaking && speakingName === '虎子';
    let primary = currentNpc;

    if (!playerSpeaking && speakingName && speakingName !== currentNpc.name) {
      const found = npcs.find((n) => n.name === speakingName || n.id === speakingName);
      if (found) primary = found;
    }
    if (npcs.includes(primary)) rememberNpc(primary);

    const ordered = recentNpcs.slice(0, MAX_STAGE_NPCS);
    const secondary = ordered.slice(1).reverse();
    const layout = [...secondary, ordered[0]];
    const before = new Map();
    for (const npc of ordered) {
      const el = npcElement(npc);
      before.set(npc.id, el.getBoundingClientRect().left);
    }
    for (const npc of layout) {
      const el = npcElement(npc);
      npcStage.appendChild(el);
      const rank = ordered.indexOf(npc);
      el.style.setProperty('--rank', rank);
      el.dataset.rank = String(rank);
      el.style.zIndex = String(6 - rank);
      const active = !playerSpeaking && !huziSpeaking && npc === primary;
      el.classList.toggle('speaking', active);
      el.classList.toggle('dim', !active);
      if (before.has(npc.id)) {
        const dx = before.get(npc.id) - el.getBoundingClientRect().left;
        if (Math.abs(dx) > 4) {
          el.animate(
            [{ transform: `translateX(${dx}px)` }, { transform: 'translateX(0)' }],
            { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' },
          );
        }
      }
    }
    for (const el of [...npcStage.children]) {
      if (!ordered.some((n) => n.id === el.dataset.npcId)) el.remove();
    }

    huziEl.classList.toggle('speaking', huziSpeaking && !playerSpeaking);
    huziEl.classList.toggle('dim', !huziSpeaking || playerSpeaking);
    layer.classList.toggle('huzi-talk', mode === 'talk' && speakingName === '虎子');
  }

  function setActions(nodes) {
    clear(actions);
    for (const n of nodes) actions.appendChild(n);
    actions.classList.toggle('empty', !nodes.length);
  }

  function stopTyping() {
    clearInterval(typeTimer);
    typeTimer = 0;
    typing = false;
    caretEl.style.display = 'none';
  }

  function type(text, done) {
    stopTyping();
    fullText = text || '';
    typedEl.textContent = '';
    extraEl.innerHTML = '';
    caretEl.style.display = '';
    typing = true;
    let i = 0;
    const chars = Array.from(fullText);
    const finish = () => {
      stopTyping();
      typedEl.textContent = fullText;
      done?.();
    };
    if (!chars.length) { finish(); return; }
    typeTimer = setInterval(() => {
      i += 1;
      typedEl.textContent = chars.slice(0, i).join('');
      if (i >= chars.length) finish();
    }, TYPE_MS);
    type._finish = finish;
  }

  function showAll() {
    if (!typing) return;
    stopTyping();
    typedEl.textContent = fullText;
    updateDialogueAction();
  }

  function updateDialogueAction() {
    if (fixedActions) return;
    if (mode !== 'dialogue' && mode !== 'talk') return;
    if (typing) {
      setActions([button('显示全部', showAll)]);
      return;
    }
    if (lineIndex < lines.length - 1) {
      setActions([button('继续 ▸', advance)]);
      return;
    }
    setActions([button(mode === 'talk' ? '知道了 ▸' : '记下来 ▸', advance, 'primary')]);
  }

  function sayLine() {
    const line = lines[lineIndex];
    if (!line) return;
    nameEl.textContent = line.speaker;
    nameEl.classList.toggle('you', !!line.me);
    boxEl.classList.toggle('you', !!line.me);
    syncPortraits();
    extraEl.innerHTML = '';
    type(line.text, () => updateDialogueAction());
    updateDialogueAction();
  }

  function advance() {
    if (typing) { showAll(); return; }
    if (mode !== 'dialogue' && mode !== 'talk') return;
    if (lineIndex < lines.length - 1) {
      lineIndex += 1;
      sayLine();
      return;
    }
    const cb = onDialogueEnd;
    onDialogueEnd = null;
    if (mode === 'talk') { close(); return; }
    mode = 'topics';
    busy = false;
    cb?.();
  }

  /** 播放一段台词，结束后执行回调。 */
  function play(npc, texts, done, { withQuestion, actions: fixed } = {}) {
    if (!texts?.length) { done?.(); return; }
    mode = 'dialogue';
    busy = true;
    fixedActions = !!fixed;
    lines = texts.map((text) => ({ speaker: npc.name, text }));
    if (withQuestion) lines.unshift({ speaker: '你', text: withQuestion, me: true });
    lineIndex = 0;
    keyEl.style.display = '';
    syncPortraits();
    sayLine();
    if (fixed) setActions(fixed);
    onDialogueEnd = () => { fixedActions = false; busy = false; done?.(); };
  }

  /* ------------------------------------------------------------ 话题 */
  function showTopics({ repeatMode = false, first = false } = {}) {
    mode = 'topics';
    busy = false;
    fixedActions = false;
    stopTyping();
    lines = [];
    lineIndex = 0;
    onDialogueEnd = null;
    syncPortraits();
    nameEl.textContent = currentNpc.name;
    nameEl.classList.remove('you');
    boxEl.classList.remove('you');
    extraEl.innerHTML = '';
    const intro = first
      ? '想问什么，你挑一个。'
      : currentNpc.introRepeat?.length
        ? currentNpc.introRepeat.join(' ')
        : (currentNpc.intro?.[0] ?? '……');
    typedEl.textContent = intro;
    caretEl.style.display = 'none';

    const list = h('div', 'vn-topics');
    for (const topic of currentNpc.topics) {
      const got = collected(currentNpc, topic);
      if (got && topic.flavorOnly) continue;
      const b = h('button', 'vn-topic' + (got ? ' got' : ''));
      b.innerHTML = `<i>${got ? '✓' : '?'}</i><span>${topic.q}</span><em>${got ? '已记下' : '问一句'}</em>`;
      b.onclick = () => (got ? playRepeat(currentNpc, topic) : playTopic(currentNpc, topic));
      list.appendChild(b);
    }
    if (currentNpc.closing && topicsDone(currentNpc, state) && !currentNpc.help) {
      extraEl.appendChild(h('div', 'vn-note', currentNpc.closing));
    }
    if (!list.children.length) {
      list.appendChild(h('div', 'vn-empty', currentNpc.smallTalk ?? '该问的都问过了。'));
    }
    setActions([list]);
    keyEl.style.display = 'none';
    void repeatMode;
  }

  function playTopic(npc, topic) {
    if (busy) return;
    play(npc, topic.lines || [], () => {
      const clue = collect(npc, topic);
      if (clue) renderClueResult(npc, clue, topic);
      else showTopics();
    }, { withQuestion: topic.q });
  }

  function playRepeat(npc, topic) {
    if (busy) return;
    play(npc, [repeatLineOf(npc, topic)], () => showTopics());
  }

  function renderClueResult(npc, clue, topic) {
    mode = 'clue';
    busy = false;
    stopTyping();
    syncPortraits();
    nameEl.textContent = '线索';
    nameEl.classList.remove('you');
    boxEl.classList.remove('you');
    typedEl.textContent = clue.text;
    caretEl.style.display = 'none';
    keyEl.style.display = 'none';

    const card = h('div', 'vn-clue ' + clue.kind);
    card.innerHTML = `
      <div class="vn-clue-hd"><span>${clue.kind === 'natural' ? '自然线索' : '人的旧账'}</span>${clue.title}</div>
      ${clue.value != null ? `<div class="vn-clue-val">${clue.value}${clue.unit ?? ''} <small>±${clue.precision ?? 12}%</small></div>` : ''}
      ${clue.why ? `<div class="vn-clue-why">判读：${clue.why}</div>` : ''}
      ${clue.hint ? `<div class="vn-clue-hint">取证提示：${clue.hint.text}</div>` : ''}`;
    extraEl.appendChild(card);
    toast?.(`记下线索：${clue.title}`, 'good');

    const acts = [button('继续问他别的', () => showTopics(), 'primary')];
    if (npc.help && topicsDone(npc, state)) {
      acts.unshift(button('搭把手', () => startHelp(npc), 'primary'));
    }
    setActions(acts);
    void topic;
  }

  function startHelp(npc) {
    if (!npc.help) return;
    const info = helpInfo(npc);
    if (!info.unlocked) {
      play(npc, [npc.help.prompt], () => showTopics());
      return;
    }
    close();
    onHelp?.(npc);
  }

  function helpInfo(npc) {
    return getHelp?.(npc) ?? { unlocked: false, done: false };
  }

  let onHelp = null;

  /* ------------------------------------------------------------ 开关 */
  function openNpc(id) {
    const npc = npcs.find((n) => n.id === id);
    if (!npc) return;
    currentNpc = npc;
    const info = helpInfo(npc);
    const st = resolveNpcState(npc, { state, helpUnlocked: info.unlocked, helpDone: info.done });
    layer.style.display = 'block';
    document.body.classList.add('vn-open');
    requestAnimationFrame(() => layer.classList.add('on'));

    if (st === NPC_STATE.UNMET) {
      markNpcSeen(state, npc.id);
      play(npc, npc.introFirst ?? npc.intro ?? [], () => {
        if (npc.closing && topicsDone(npc, state)) play(npc, [npc.closing], () => showTopics());
        else showTopics({ first: true });
      });
      return;
    }
    if (st === NPC_STATE.HELP_READY && npc.help) {
      play(npc, [npc.help.prompt], null, {
        actions: [
          button('搭把手', () => startHelp(npc), 'primary'),
          button('先说说话', () => showTopics()),
        ],
      });
      return;
    }
    if (st === NPC_STATE.HELP_DONE && npc.help) {
      play(npc, [npc.help.done], null, {
        actions: [
          button('再帮一次', () => startHelp(npc), 'primary'),
          button('说说话', () => showTopics()),
        ],
      });
      return;
    }
    if (st === NPC_STATE.REPEAT) {
      play(npc, [npc.smallTalk ?? npc.closing ?? '……'], () => showTopics({ repeatMode: true }));
      return;
    }
    // met：不再自我介绍，直接进话题列表
    showTopics();
  }

  function close() {
    stopTyping();
    layer.classList.remove('on');
    window.dispatchEvent(new CustomEvent('geo-npc'));
    document.body.classList.remove('vn-open');
    setTimeout(() => {
      if (!layer.classList.contains('on')) layer.style.display = 'none';
    }, 180);
  }

  /** 虎子随行搭话：只播立绘对白，不产出线索 */
  function openHuziTalk(texts, name = '虎子') {
    if (!texts?.length) return;
    mode = 'talk';
    busy = false;
    layer.classList.add('huzi-talk');
    layer.style.display = 'block';
    document.body.classList.add('vn-open');
    requestAnimationFrame(() => layer.classList.add('on'));
    currentNpc = { id: 'huzi', name, portrait: '/art/portrait/portrait_huzi.png', topics: [], _talk: true };
    lines = texts.map((text) => ({ speaker: name, text }));
    lineIndex = 0;
    keyEl.style.display = '';
    syncPortraits();
    sayLine();
  }

  function onKey(e) {
    if (layer.style.display === 'none') return;
    if (e.key === 'Escape') { close(); return; }
    if (e.code === 'Space' || e.key === 'Enter') {
      if (mode === 'dialogue' || mode === 'talk') {
        e.preventDefault();
        advance();
      }
    }
  }

  layer.querySelector('.vn-close').onclick = close;
  layer.addEventListener('click', (e) => {
    if ((mode === 'dialogue' || mode === 'talk') && e.target === layer) advance();
  });
  boxEl.addEventListener('click', (e) => {
    if ((mode === 'dialogue' || mode === 'talk') && !e.target.closest('button')) advance();
  });
  window.addEventListener('keydown', onKey);

  document.body.appendChild(layer);

  return {
    el: layer,
    open: () => openNpc(currentNpc?.id ?? npcs[0].id),
    openNpc,
    openHuziTalk,
    close,
    refresh() { if (mode === 'topics') showTopics(); },
    setHelpHandler(fn) { onHelp = fn; },
    destroy() {
      destroyed = true;
      stopTyping();
      document.body.classList.remove('vn-open');
      window.removeEventListener('keydown', onKey);
      layer.remove();
    },
    get destroyed() { return destroyed; },
  };
}

function button(label, onClick, kind = '') {
  const b = h('button', 'vn-btn ' + kind);
  b.textContent = label;
  b.onclick = onClick;
  return b;
}
