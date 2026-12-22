// src/core/rows.js — default row geometry (feet). Editable later in Settings, Design rules.
import { r2 } from './measure.js';

export const ROW_GEOMETRY = {
  base:  { elev: 0,   height: 2.5, depth: 2 },
  upper: { elev: 4.5, height: 2.5, depth: 1 },
  loft:  { elev: null, height: 2,  depth: 1 },   // elevation = top of the upper row, DEPTH = SAME AS UPPER (was 2.0: that made the stepped slabs)
  tall:  { elev: 0,   height: 7,   depth: 2 },
  wloft: { elev: 7,   height: 2,   depth: 2 },
};
export const upperTop = (geom = ROW_GEOMETRY) => r2(geom.upper.elev + geom.upper.height);

// Where does this module really sit? Returns { y0, height, depth }.
export function rowBox(rowName, m, geom = ROW_GEOMETRY) {
  const g = geom[rowName] || geom.base;
  return {
    y0: m.elevation !== undefined ? m.elevation : rowName === 'loft' ? upperTop(geom) : g.elev,
    height: m.height !== undefined ? m.height : g.height,
    depth: m.depth !== undefined ? m.depth : g.depth,
  };
}
