// src/core/bedroom.js — picks the bed wall and the wardrobe wall so they never fight. PURE.
import { r2 } from './measure.js';
import { SIDES, oppositeSide, wallFrame, wallLength, boxOnFrame } from './frames.js';
import { freeSegments } from './runs.js';

export const BED_SIZES = { king: { w: 6, l: 6.5 }, queen: { w: 5, l: 6.5 }, single: { w: 3, l: 6.5 } };
const DOORISH = ['door', 'arch', 'balcony-door'];
const grow = (b, m) => ({ min: { x: b.min.x - m, y: b.min.y, z: b.min.z - m }, max: { x: b.max.x + m, y: b.max.y, z: b.max.z + m } });
const hit = (a, b) => Math.min(a.max.x, b.max.x) - Math.max(a.min.x, b.min.x) > 0.02 && Math.min(a.max.z, b.max.z) - Math.max(a.min.z, b.min.z) > 0.02;

// input: { widthFt, lengthFt, walls:{N:{openings}}, bedSize, wardrobeDepth, wardrobeMaxWidthFt }
// returns { bedWall, bed:{box,u0}, sideTables:[box], wardrobe:{ run, box }|null, fixtures:[boxes], issues }
export function planBedroom(input) {
  const W = input.widthFt; const L = input.lengthFt; const walls = input.walls || {};
  const bed = BED_SIZES[input.bedSize || 'queen']; const depth = input.wardrobeDepth === undefined ? 2 : input.wardrobeDepth;
  const cap = input.wardrobeMaxWidthFt === undefined ? 9 : input.wardrobeMaxWidthFt;
  const ops = (s) => (walls[s] && walls[s].openings) || [];
  const hasDoor = (s) => ops(s).some((o) => DOORISH.includes(o.kind));
  const hasWindow = (s) => ops(s).some((o) => o.kind === 'window');
  const doorSides = SIDES.filter(hasDoor);
  const issues = [];
  const need = bed.w + 3;
  let cands = SIDES.filter((s) => !hasDoor(s) && wallLength(s, W, L) >= need);
  if (!cands.length) { issues.push({ severity: 'warn', code: 'NO_CLEAN_BED_WALL', message: 'No door-free wall is long enough for the bed.' }); cands = SIDES.filter((s) => wallLength(s, W, L) >= need); }
  if (!cands.length) cands = SIDES.slice();
  const score = (s) => wallLength(s, W, L) - (hasWindow(s) ? 6 : 0) + (doorSides.some((d) => oppositeSide(d) === s) ? 3 : 0);
  cands.sort((a, b) => score(b) - score(a) || SIDES.indexOf(a) - SIDES.indexOf(b));
  const bedWall = cands[0];
  const bf = wallFrame(bedWall, W, L);
  const bu0 = r2((bf.length - bed.w) / 2);
  const bedBox = { id: 'bed', kind: 'bed', ...boxOnFrame(bf, bu0, bed.w, bed.l, 0, 1.5) };
  const tables = [];
  if (bu0 >= 1.5) tables.push({ id: 'side-1', kind: 'sidetable', ...boxOnFrame(bf, bu0 - 1.5, 1.5, 1.5, 0, 1.75) });
  if (bu0 + bed.w + 1.5 <= bf.length) tables.push({ id: 'side-2', kind: 'sidetable', ...boxOnFrame(bf, bu0 + bed.w, 1.5, 1.5, 0, 1.75) });
  const keepOut = [bedBox, ...tables].map((b) => grow(b, 1.5));

  const options = SIDES.filter((s) => s !== bedWall).map((s) => {
    const len = wallLength(s, W, L);
    const seg = freeSegments(len, ops(s)).sort((a, b) => (b.u1 - b.u0) - (a.u1 - a.u0))[0];
    const width = seg ? Math.floor(Math.min(seg.u1 - seg.u0, cap) * 2) / 2 : 0;
    return { s, len, seg, width };
  }).filter((o) => o.width >= 3).sort((a, b) => (b.width - (hasWindow(b.s) ? 2 : 0)) - (a.width - (hasWindow(a.s) ? 2 : 0)) || SIDES.indexOf(a.s) - SIDES.indexOf(b.s));
  let chosen = null;
  for (const o of options) {
    const u0 = o.seg.u0 <= 0.01 ? 0 : o.seg.u1 >= o.len - 0.01 ? r2(o.len - o.width) : r2(o.seg.u0 + (o.seg.u1 - o.seg.u0 - o.width) / 2);
    const fr = wallFrame(o.s, W, L);
    const box = { id: 'wardrobe', kind: 'wardrobe', ...boxOnFrame(fr, u0, o.width, depth, 0, 7) };
    if (keepOut.some((k) => hit(k, box))) continue;
    chosen = { o, u0, box }; break;
  }
  if (!chosen && options.length) {
    const o = options[0]; const u0 = 0; const fr = wallFrame(o.s, W, L);
    chosen = { o, u0, box: { id: 'wardrobe', kind: 'wardrobe', ...boxOnFrame(fr, u0, o.width, depth, 0, 7) } };
    issues.push({ severity: 'warn', code: 'WARDROBE_CLOSE_TO_BED', message: 'The wardrobe is closer than 1.5 ft to the bed. Consider a smaller bed or wardrobe.' });
  }
  if (!chosen) issues.push({ severity: 'warn', code: 'NO_WARDROBE_WALL', message: 'No free wall is wide enough for a wardrobe.' });
  const wardrobe = chosen ? { run: { id: 'run-' + chosen.o.s, side: chosen.o.s, role: 'main', lengthFt: chosen.o.len, u0: chosen.u0, u1: r2(chosen.u0 + chosen.o.width), netFt: chosen.o.width, cornerEnd: null }, box: chosen.box } : null;
  return { bedWall, bed: { box: bedBox, u0: bu0, size: bed }, sideTables: tables, wardrobe, fixtures: [bedBox, ...tables], issues };
}
