// src/core/runs.js — decides WHICH WALLS carry the kitchen/wardrobe and where each run starts and ends. PURE.
// Fixes the "I chose parallel and got an L" bug: there is now ONE layout field and ONE planner.
import { r2 } from './measure.js';
import { SIDES, nextSide, prevSide, oppositeSide, wallLength, wallFrame, islandFrame } from './frames.js';

export const RUN_DEFAULTS = { depth: 2, minAisle: 3.5, maxAisle: 6.5, minRun: 2, islandAisle: 4, islandDepth: 2, islandBackClear: 3.5 };
const DOORISH = ['door', 'arch', 'balcony-door'];

export function freeLengths(W, L, walls) {
  const out = {};
  for (const s of SIDES) {
    const blocked = ((walls && walls[s] && walls[s].openings) || []).filter((o) => DOORISH.includes(o.kind)).reduce((a, o) => a + (o.widthFt || 0), 0);
    out[s] = r2(Math.max(0, wallLength(s, W, L) - blocked));
  }
  return out;
}

// Stretches of a wall not blocked by openings (default: all kinds). Used for wardrobes.
export function freeSegments(len, openings, kinds) {
  const blocks = (openings || []).filter((o) => !kinds || kinds.includes(o.kind))
    .map((o) => [Math.max(0, o.offsetFt), Math.min(len, o.offsetFt + o.widthFt)]).sort((a, b) => a[0] - b[0]);
  const out = []; let cur = 0;
  for (const [a, b] of blocks) { if (a - cur > 0.01) out.push({ u0: r2(cur), u1: r2(a) }); cur = Math.max(cur, b); }
  if (len - cur > 0.01) out.push({ u0: r2(cur), u1: r2(len) });
  return out;
}

// ONE layout decision. Precedence: what the user chose > what the AI SAW drawn on the plan (only if not low confidence) > automatic.
export function resolveLayout({ userLayout, aiGuess, aiConfidence, widthFt, lengthFt }) {
  if (userLayout && userLayout !== 'auto') return { layout: userLayout, source: 'user' };
  if (aiGuess && aiGuess !== 'unknown' && aiConfidence !== 'low') return { layout: aiGuess, source: 'plan' };
  return { layout: Math.min(widthFt, lengthFt) >= 6.5 ? 'L' : 'straight', source: 'auto' };
}

export function planRuns(input) {
  const W = input.widthFt; const L = input.lengthFt;
  const layout = input.layout || 'straight';
  const depth = input.depth === undefined ? RUN_DEFAULTS.depth : input.depth;
  const minAisle = input.minAisle === undefined ? RUN_DEFAULTS.minAisle : input.minAisle;
  const maxAisle = input.maxAisle === undefined ? RUN_DEFAULTS.maxAisle : input.maxAisle;
  const allow = input.allowed && input.allowed.length ? input.allowed : SIDES;
  const free = freeLengths(W, L, input.walls);
  const issues = [];
  const ord = (s) => SIDES.indexOf(s);
  const mk = (side, role, u0, u1, cornerEnd, extra) => ({
    id: 'run-' + side, side, role, lengthFt: wallLength(side, W, L), u0: r2(u0), u1: r2(u1),
    deductFt: r2(wallLength(side, W, L) - (u1 - u0)), netFt: r2(u1 - u0), cornerEnd, ...(extra || {}),
  });
  const straight = () => {
    const cands = allow.slice().sort((a, b) => free[b] - free[a] || ord(a) - ord(b));
    const main = input.preferredMain && allow.includes(input.preferredMain) ? input.preferredMain : cands[0];
    return [mk(main, 'main', 0, wallLength(main, W, L), null)];
  };
  const fallback = (code, message) => { issues.push({ severity: 'warn', code, message }); return { layout: 'straight', runs: straight(), issues }; };

  if (layout === 'straight') return { layout, runs: straight(), issues };

  if (layout === 'L') {
    const pairs = SIDES.filter((s) => allow.includes(s) && allow.includes(nextSide(s))).map((s) => [s, nextSide(s)]);
    if (!pairs.length) return fallback('NO_ADJACENT_WALLS', 'No two adjacent walls are available for an L layout.');
    pairs.sort((p, q) => (free[q[0]] + free[q[1]]) - (free[p[0]] + free[p[1]]) || ord(p[0]) - ord(q[0]));
    let [a, b] = pairs[0];
    if (input.preferredMain) { const hit = pairs.find((p) => p.includes(input.preferredMain)); if (hit) [a, b] = hit; }
    const main = input.preferredMain && [a, b].includes(input.preferredMain) ? input.preferredMain : (free[a] > free[b] ? a : free[b] > free[a] ? b : (ord(a) < ord(b) ? a : b));
    const ret = main === a ? b : a;
    const lenM = wallLength(main, W, L); const lenR = wallLength(ret, W, L);
    let runs;
    if (ret === nextSide(main)) runs = [mk(main, 'main', 0, lenM, 'end'), mk(ret, 'return', depth, lenR, 'start')];      // corner at main's END = return's START
    else runs = [mk(main, 'main', 0, lenM, 'start'), mk(ret, 'return', 0, lenR - depth, 'end')];                          // corner at main's START = return's END
    if (runs[1].netFt < RUN_DEFAULTS.minRun) return fallback('RETURN_TOO_SHORT', 'The second wall is too short for an L layout, using a straight kitchen.');
    return { layout, runs, issues };
  }

  if (layout === 'U') {
    const opts = SIDES.filter((b) => allow.includes(b) && allow.includes(prevSide(b)) && allow.includes(nextSide(b))).map((b) => {
      const across = b === 'N' || b === 'S' ? W : L;
      return { b, aisle: r2(across - 2 * depth), total: r2(free[b] + (free[prevSide(b)] - depth) + (free[nextSide(b)] - depth)) };
    });
    const ok = opts.filter((o) => o.aisle >= minAisle).sort((p, q) => q.total - p.total || ord(p.b) - ord(q.b));
    if (!ok.length) {
      issues.push({ severity: 'warn', code: 'U_NEEDS_WIDER_ROOM', message: 'A U layout needs at least ' + (2 * depth + minAisle) + ' ft between the side walls. Using an L layout.' });
      const l = planRuns({ ...input, layout: 'L' });
      return { layout: l.layout, runs: l.runs, issues: [...issues, ...l.issues] };
    }
    const { b, aisle } = ok[0];
    if (aisle > maxAisle) issues.push({ severity: 'warn', code: 'AISLE_WIDE', message: 'The aisle is ' + aisle + ' ft wide. An L layout with an island may work better.' });
    const r1 = nextSide(b); const r2s = prevSide(b);
    return { layout, aisle, issues, runs: [mk(b, 'main', 0, wallLength(b, W, L), 'both'), mk(r1, 'return', depth, wallLength(r1, W, L), 'start'), mk(r2s, 'return', 0, wallLength(r2s, W, L) - depth, 'end')] };
  }

  if (layout === 'parallel') {
    const pairs = [['N', 'S'], ['E', 'W']].filter(([p, q]) => allow.includes(p) && allow.includes(q)).map(([p, q]) => ({
      p, q, aisle: r2((p === 'N' ? L : W) - 2 * depth), total: r2(free[p] + free[q]),
    }));
    if (!pairs.length) return fallback('NO_OPPOSITE_WALLS', 'No two opposite walls are available for a parallel layout.');
    const ok = pairs.filter((x) => x.aisle >= minAisle).sort((x, y) => y.total - x.total || ord(x.p) - ord(y.p));
    const pick = ok[0] || pairs.sort((x, y) => y.aisle - x.aisle)[0];
    if (!ok.length) issues.push({ severity: 'error', code: 'AISLE_TOO_NARROW', message: 'The aisle would be only ' + pick.aisle + ' ft. A parallel kitchen needs at least ' + minAisle + ' ft between the two counters.' });
    if (pick.aisle > maxAisle) issues.push({ severity: 'warn', code: 'AISLE_WIDE', message: 'The aisle is ' + pick.aisle + ' ft wide. Consider a U layout or an island.' });
    const [m, s] = free[pick.p] >= free[pick.q] ? [pick.p, pick.q] : [pick.q, pick.p];
    return { layout, aisle: pick.aisle, issues, runs: [mk(m, 'main', 0, wallLength(m, W, L), null), mk(s, 'second', 0, wallLength(s, W, L), null)] };
  }

  if (layout === 'island') {
    const base = straight(); const m = base[0]; const main = wallFrame(m.side, W, L);
    const across = m.side === 'N' || m.side === 'S' ? L : W;
    const need = depth + RUN_DEFAULTS.islandAisle + RUN_DEFAULTS.islandDepth + RUN_DEFAULTS.islandBackClear;
    if (across < need) return fallback('ISLAND_NO_SPACE', 'The room is too small for an island (needs ' + need + ' ft across). Using a straight kitchen.');
    const islandLen = Math.min(8, Math.floor((m.lengthFt - 2) * 4) / 4);
    const uStart = r2((m.lengthFt - islandLen) / 2);
    const spec = { mainDepth: depth, aisle: RUN_DEFAULTS.islandAisle, islandDepth: RUN_DEFAULTS.islandDepth, uStart, length: islandLen };
    return { layout, issues, runs: [m, { id: 'run-ISLAND', side: 'ISLAND', role: 'island', lengthFt: islandLen, u0: 0, u1: islandLen, deductFt: 0, netFt: islandLen, cornerEnd: null, islandOf: m.side, islandSpec: spec }] };
  }
  return fallback('UNKNOWN_LAYOUT', 'Unknown layout "' + layout + '", using straight.');
}

export function frameForRun(run, W, L) {
  if (run.side === 'ISLAND') return islandFrame(wallFrame(run.islandOf, W, L), run.islandSpec);
  return wallFrame(run.side, W, L);
}
