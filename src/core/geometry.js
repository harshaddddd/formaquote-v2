// src/core/geometry.js — corner overlap rule.
import { r2 } from './measure.js';

// In L / U kitchens and wardrobes the perpendicular run (depth ~2 ft) occupies 2 ft of the adjoining wall.
// Run 0 is the MAIN run and keeps its full length. In an L layout run 1 loses `depth` at the corner; in a U layout
// runs 1 and 2 each lose `depth`. Straight, parallel and island layouts never deduct.
export function applyCornerDeduction(layout, runs, depth = 2) {
  const deductCount = layout === 'L' ? 1 : layout === 'U' ? 2 : 0;
  return runs.map((r, i) => {
    const deduct = i >= 1 && i <= deductCount ? depth : 0;
    return { ...r, deductFt: deduct, netFt: r2(Math.max(0, r.lengthFt - deduct)) };
  });
}
