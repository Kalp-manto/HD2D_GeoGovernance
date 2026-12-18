/** NPC 状态机：以 state.clues / state.npcSeen / 支线状态推导六态。
 *
 *  纯函数，不写存档：npcSeen 只存在本次运行（Runner.state），
 *  因此“重新调查”会重新播放首次对话，而回执/徽章仍由 longline 持久化。
 */
export const NPC_STATE = {
  UNMET: 'unmet',
  MET: 'met',
  REPEAT: 'repeat',
  HELP_READY: 'help_ready',
  HELP_DONE: 'help_done',
  HELP_ACTIVE: 'help_active',
};

export const topicsDone = (npc, state) => (npc.topics ?? [])
  .every((t) => !!state.clues?.collected?.[`${npc.id}:${t.id}`]);

export function resolveNpcState(npc, { state, helpUnlocked = false, helpDone = false } = {}) {
  if (!state.npcSeen?.[npc.id]) return NPC_STATE.UNMET;
  if (npc.help) {
    if (helpDone) return NPC_STATE.HELP_DONE;
    if (helpUnlocked) return NPC_STATE.HELP_READY;
  }
  if (topicsDone(npc, state)) return NPC_STATE.REPEAT;
  return NPC_STATE.MET;
}

export function markNpcSeen(state, npcId) {
  state.npcSeen = state.npcSeen || {};
  state.npcSeen[npcId] = true;
}

/** 已记话题只给一句；缺省时按声线补一句，不再复述数字。 */
export function repeatLineOf(npc, topic) {
  if (topic.repeat) return topic.repeat;
  const who = npc.voice?.archetype;
  if (who === 'elder') return '上回说过了，你记着就好。';
  if (who === 'researcher') return '这条上回记过了；要更细的数，得再测一次。';
  if (who === 'official') return '这事上回说过，还是那个进度。';
  return '上回说过了，你记在本子上了嘛。';
}

/** 虎子台词去重：同一句在一次调查里只说一次，全说过后停在最后一句。 */
export function nextHuziLine(state, lines) {
  if (!lines?.length) return '……';
  state.huziSeen = state.huziSeen || {};
  const unseen = lines.findIndex((l) => !state.huziSeen[l]);
  const i = unseen >= 0 ? unseen : lines.length - 1;
  state.huziSeen[lines[i]] = true;
  return lines[i];
}
