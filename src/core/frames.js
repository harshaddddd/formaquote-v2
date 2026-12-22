// src/core/frames.js — THE ONLY place that knows how a wall maps to world coordinates. PURE.
// World: x = east (0..W), y = up (0..H), z = south (0..L). North wall is the plane z = 0.
// Every wall has a frame: origin = its START corner, u = reading direction (left to right when you stand INSIDE the room
// facing that wall), n = unit vector pointing INTO the room.
import { r2 } from './measure.js';

export const SIDES = ['N', 'E', 'S', 'W'];                       // clockwise
export const nextSide = (s) => SIDES[(SIDES.indexOf(s) + 1) % 4];
export const prevSide = (s) => SIDES[(SIDES.indexOf(s) + 3) % 4];
export const oppositeSide = (s) => SIDES[(SIDES.indexOf(s) + 2) % 4];
export const wallLength = (side, W, L) => (side === 'N' || side === 'S' ? W : L);

export function wallFrame(side, W, L) {
  switch (side) {
    case 'N': return { side, origin: { x: 0, z: 0 }, u: { x: 1, z: 0 }, n: { x: 0, z: 1 }, length: W, rotY: 0 };
    case 'E': return { side, origin: { x: W, z: 0 }, u: { x: 0, z: 1 }, n: { x: -1, z: 0 }, length: L, rotY: -Math.PI / 2 };
    case 'S': return { side, origin: { x: W, z: L }, u: { x: -1, z: 0 }, n: { x: 0, z: -1 }, length: W, rotY: Math.PI };
    case 'W': return { side, origin: { x: 0, z: L }, u: { x: 0, z: -1 }, n: { x: 1, z: 0 }, length: L, rotY: Math.PI / 2 };
    default: throw new Error('Unknown wall side ' + side);
  }
}

// Island: a free-standing run parallel to `main`, its fronts facing the main run (so its frame is the main frame turned 180 degrees).
export function islandFrame(main, { mainDepth, aisle, islandDepth, uStart, length }) {
  const d = mainDepth + aisle + islandDepth;               // distance from the main wall to the island's back
  const uEnd = uStart + length;                            // island u=0 sits at the main-frame coordinate uEnd
  return {
    side: 'ISLAND',
    origin: { x: r2(main.origin.x + main.n.x * d + main.u.x * uEnd), z: r2(main.origin.z + main.n.z * d + main.u.z * uEnd) },
    u: { x: -main.u.x, z: -main.u.z }, n: { x: -main.n.x, z: -main.n.z }, length, rotY: main.rotY + Math.PI,
  };
}

// local (u along the wall, n into the room) -> world x/z
export function toWorld(frame, u, n = 0, y = 0) {
  return { x: r2(frame.origin.x + frame.u.x * u + frame.n.x * n), y, z: r2(frame.origin.z + frame.u.z * u + frame.n.z * n) };
}

// World bounding box of a box that spans u0..u0+width along the wall, 0..depth into the room, y0..y0+height.
export function boxOnFrame(frame, u0, width, depth, y0, height) {
  const a = toWorld(frame, u0, 0); const b = toWorld(frame, u0 + width, depth);
  return { min: { x: Math.min(a.x, b.x), y: y0, z: Math.min(a.z, b.z) }, max: { x: Math.max(a.x, b.x), y: r2(y0 + height), z: Math.max(a.z, b.z) } };
}

// How to place a module group in three.js:  group.position = toWorld(frame, m.u0, 0, elevation);  group.rotation.y = frame.rotY;
// Inside the group every part is defined by its MIN corner (x along the wall, y up, z out of the wall) and its size;
// the mesh centre is min + size / 2.   Never place a centred box directly on the wall plane (it would poke 50% outside).
