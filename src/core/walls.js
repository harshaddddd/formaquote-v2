// src/core/walls.js — which wall should a feature (TV unit, shoe rack, crockery, desk, vanity...) go on? PURE.
import { r2 } from './measure.js';
import { SIDES, oppositeSide, nextSide, prevSide, wallLength } from './frames.js';
import { freeSegments } from './runs.js';

const DOORISH = ['door', 'arch', 'balcony-door'];

// input: { widthFt, lengthFt, walls:{N:{openings}}, needFt, avoid:['door','window'], prefer:['longest','opposite-door','adjacent-door','door-wall'], exclude:[sides] }
// returns { side, segment:{u0,u1}, score } or null.  Deterministic: ties go N, E, S, W.
export function chooseWall(input) {
  const W = input.widthFt; const L = input.lengthFt; const walls = input.walls || {};
  const avoid = input.avoid || []; const prefer = input.prefer || []; const exclude = input.exclude || [];
  const ops = (s) => (walls[s] && walls[s].openings) || [];
  const hasDoor = (s) => ops(s).some((o) => DOORISH.includes(o.kind));
  const hasWindow = (s) => ops(s).some((o) => o.kind === 'window');
  const doorSides = SIDES.filter(hasDoor);
  const out = [];
  for (const s of SIDES) {
    if (exclude.includes(s)) continue;
    const len = wallLength(s, W, L);
    const seg = freeSegments(len, ops(s)).sort((a, b) => (b.u1 - b.u0) - (a.u1 - a.u0))[0];
    const longest = seg ? seg.u1 - seg.u0 : 0;
    if (longest < (input.needFt || 0)) continue;
    let score = longest;
    if (avoid.includes('door') && hasDoor(s)) score -= 100;
    if (avoid.includes('window') && hasWindow(s)) score -= 6;
    if (prefer.includes('opposite-door') && doorSides.some((d) => oppositeSide(d) === s)) score += 3;
    if (prefer.includes('adjacent-door') && doorSides.some((d) => nextSide(d) === s || prevSide(d) === s)) score += 4;
    if (prefer.includes('door-wall') && hasDoor(s)) score += 4;
    out.push({ side: s, segment: seg, score: r2(score) });
  }
  out.sort((a, b) => b.score - a.score || SIDES.indexOf(a.side) - SIDES.indexOf(b.side));
  return out[0] || null;
}
