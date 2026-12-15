/** 分支判定的公共计算：数据支撑度、选项门槛、决策日志、雷达合分。 */

const WEIGHT = { best: 1, ok: 0.5, bad: 0 };

/** 只保留每个指标里置信度最高的一条记录 */
export function bestByKey(records, keys) {
  const map = new Map();
  for (const r of records) {
    if (!keys.includes(r.key)) continue;
    const w = WEIGHT[r.tier] ?? 0;
    const old = map.get(r.key);
    if (!old || w > old.w) map.set(r.key, { w, rec: r });
  }
  return map;
}

/**
 * 统计自然侧 / 人为侧的支撑分。
 * sides = { natural: [key...], human: [key...] }
 */
export function assessLedger(ledger, sides) {
  const nat = bestByKey(ledger.records, sides.natural);
  const hum = bestByKey(ledger.records, sides.human);
  const sum = (m) => [...m.values()].reduce((a, b) => a + b.w, 0);
  return {
    natural: sum(nat), human: sum(hum),
    natHits: nat, humHits: hum,
    natCount: [...nat.values()].filter((x) => x.w > 0).length,
    humCount: [...hum.values()].filter((x) => x.w > 0).length,
  };
}

/** 逐项检查每个选项的门槛，返回可提交 / 依据不足及各缺什么 */
export function judgeOptions(assess, options) {
  return options.map((o) => {
    const miss = o.need(assess);
    return { id: o.id, ok: miss.length === 0, missing: miss };
  });
}

/** 依据不足时的通用表述 */
export function missingText(missing) {
  return missing.length ? `缺少支撑：${missing.join('、')}` : '';
}

export function logDecision(state, entry) {
  state.decisions = state.decisions || [];
  state.decisions.push({ t: Date.now(), ...entry });
}

export function fmtData(r) {
  if (!r) return '未测';
  if (r.value == null) return r.label;
  return `${r.label} ${r.value}${r.unit}（±${r.precision}%）`;
}

/** 四轴雷达值 → 总评（仅用于关卡进度存档，不替代雷达） */
export function scoreOf(axes) {
  const v = axes.reduce((a, b) => a + b.value, 0) / Math.max(1, axes.length);
  return Math.round(Math.max(0, Math.min(100, v)));
}

export function starsOf(total) {
  return total >= 86 ? 3 : total >= 68 ? 2 : 1;
}

/** 把决策日志转成回放时间线条目 */
export function timeline(state, level) {
  const out = [];
  for (const d of state.decisions || []) {
    out.push({ stage: d.stage, title: d.title, detail: d.detail, tag: d.tag });
  }
  return out;
}
