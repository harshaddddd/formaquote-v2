// src/core/rowOps.js — PURE, immutable operations on one "row" of modules (a wall's base row, upper row, loft row...).
// A module is { id, kind, width, minWidth?, maxWidth?, locked?, flex?, ...anything }. A free space is { kind:'gap' }.
import { r2, snapTo } from './measure.js';

const minW = (m) => (m.minWidth === undefined ? 0.5 : m.minWidth);
const maxW = (m) => (m.maxWidth === undefined ? 30 : m.maxWidth);

export const rowTotal = (row) => r2(row.reduce((a, m) => a + m.width, 0));

export function offsets(row) {
  let x = 0;
  return row.map((m) => { const start = x; x = r2(x + m.width); return { id: m.id, start, end: x }; });
}

// Excel-style: drag the border between module i and i+1. Total length stays constant.
export function resizeBoundary(row, i, delta, step = 0.25) {
  if (i < 0 || i >= row.length - 1) return row;
  const a = row[i]; const b = row[i + 1];
  if (a.locked || b.locked) return row;
  const pair = r2(a.width + b.width);
  const lo = Math.max(minW(a), r2(pair - maxW(b)));
  const hi = Math.min(maxW(a), r2(pair - minW(b)));
  if (lo > hi) return row;
  const wa = Math.min(hi, Math.max(lo, snapTo(a.width + delta, step)));
  const wb = r2(pair - wa);
  return row.map((m, k) => (k === i ? { ...m, width: wa } : k === i + 1 ? { ...m, width: wb } : m));
}

// Type a new width for module i. mode "neighbor" (default) takes/gives the difference to the next module
// (or the previous one if i is last) so the wall total does not change; mode "free" lets the total change.
export function resizeModule(row, i, newWidth, mode = 'neighbor', step = 0.25) {
  const m = row[i];
  if (!m || m.locked) return row;
  const w = Math.min(maxW(m), Math.max(minW(m), snapTo(newWidth, step)));
  const delta = r2(w - m.width);
  if (delta === 0) return row;
  if (mode === 'free') return row.map((x, k) => (k === i ? { ...x, width: w } : x));
  if (i < row.length - 1) return resizeBoundary(row, i, delta, step);
  if (i > 0) return resizeBoundary(row, i - 1, -delta, step);
  return row.map((x, k) => (k === i ? { ...x, width: w } : x));
}

export function splitModule(row, i, newId, ratio = 0.5, step = 0.25) {
  const m = row[i];
  if (!m || m.locked) return row;
  const left = Math.max(minW(m), snapTo(m.width * ratio, step));
  const right = r2(m.width - left);
  if (right < minW(m)) return row;
  const out = row.slice();
  out.splice(i, 1, { ...m, width: left }, { ...m, id: newId, width: right });
  return out;
}

export function coalesceGaps(row) {
  const out = [];
  for (const m of row) {
    const prev = out[out.length - 1];
    if (m.kind === 'gap' && prev && prev.kind === 'gap') out[out.length - 1] = { ...prev, width: r2(prev.width + m.width) };
    else out.push(m);
  }
  return out;
}

export function mergeModules(row, i) {
  if (i < 0 || i >= row.length - 1) return row;
  const a = row[i]; const b = row[i + 1];
  if (a.locked || b.locked) return row;
  const merged = { ...a, width: r2(a.width + b.width) };
  const out = row.slice();
  out.splice(i, 2, merged);
  return coalesceGaps(out);
}

// The "x" button: remove a module but keep the wall covered by turning it into free space.
export function removeToGap(row, i, newId) {
  const m = row[i];
  if (!m) return row;
  const out = row.slice();
  out[i] = { id: newId, kind: 'gap', width: m.width };
  return coalesceGaps(out);
}

// Make the row exactly `target` long. Growing adds/extends a trailing gap. Shrinking takes from gaps first,
// then flexible modules, then any unlocked module (never below its minimum). Returns { row, overflow }.
export function fitRowToLength(row, target, newId, step = 0.25) {
  const diff = r2(target - rowTotal(row));
  if (diff === 0) return { row, overflow: 0 };
  if (diff > 0) {
    const last = row[row.length - 1];
    if (last && last.kind === 'gap') return { row: row.map((m, k) => (k === row.length - 1 ? { ...m, width: r2(m.width + diff) } : m)), overflow: 0 };
    return { row: [...row, { id: newId, kind: 'gap', width: diff }], overflow: 0 };
  }
  let need = r2(-diff);
  const out = row.map((m) => ({ ...m }));
  for (const pass of ['gap', 'flex', 'any']) {
    for (let i = out.length - 1; i >= 0 && need > 0; i--) {
      const m = out[i];
      if (m.locked) continue;
      const isGap = m.kind === 'gap';
      if (pass === 'gap' && !isGap) continue;
      if (pass === 'flex' && !m.flex) continue;
      const floor = isGap ? 0 : minW(m);
      const take = Math.min(need, r2(m.width - floor));
      if (take > 0) { m.width = r2(m.width - take); need = r2(need - take); }
    }
  }
  return { row: out.filter((m) => !(m.kind === 'gap' && m.width <= 0)), overflow: need };
}

// Reorder module from `fromIdx` to `toIdx`. Locked modules cannot be moved.
export function moveModule(row, fromIdx, toIdx) {
  if (fromIdx === toIdx) return row;
  if (fromIdx < 0 || fromIdx >= row.length || toIdx < 0 || toIdx >= row.length) return row;
  if (row[fromIdx]?.locked) return row;
  const out = row.slice();
  const [item] = out.splice(fromIdx, 1);
  out.splice(toIdx, 0, item);
  return coalesceGaps(out);
}

// Insert a module at `atIdx` (defaults to end). If landing on a gap, replaces/shrinks that gap;
// otherwise shrinks a trailing gap if present so wall coverage stays tight.
export function insertModule(row, mod, atIdx = row.length, newGapId = null) {
  if (!mod || !Number.isFinite(mod.width) || mod.width <= 0) return row;
  const out = row.map((m) => ({ ...m }));
  const idx = Math.max(0, Math.min(atIdx, out.length));

  // Case 1: inserting directly onto an existing gap slot
  if (idx < out.length && out[idx].kind === 'gap') {
    const gap = out[idx];
    const rem = r2(gap.width - mod.width);
    if (rem > 0) {
      out.splice(idx, 1, { ...mod }, { ...gap, id: newGapId || gap.id, width: rem });
    } else {
      out.splice(idx, 1, { ...mod });
    }
    return coalesceGaps(out);
  }

  // Case 2: insert at slot, then trim trailing gap if one exists
  out.splice(idx, 0, { ...mod });
  const last = out[out.length - 1];
  if (last && last.kind === 'gap') {
    const rem = r2(last.width - mod.width);
    if (rem > 0) out[out.length - 1] = { ...last, width: rem };
    else out.pop();
  }
  return coalesceGaps(out);
}
