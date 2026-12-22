// src/design/geometryAdapter.js — Pure adapters between saved Dim-based rooms and U1 plain-number geometry core.
import { formatLength, r2 } from '../core/measure.js';
import { SIDES } from '../core/frames.js';
import { validateRoom } from '../core/validate.js';

const DOORISH = ['door', 'arch', 'balcony-door'];

export const LAYOUT_LABELS = {
  straight: 'Straight',
  L: 'L',
  U: 'U',
  parallel: 'Parallel',
  island: 'Island',
  auto: 'Auto',
};

export function dimVal(d, fallback = 0) {
  if (d && typeof d === 'object' && Number.isFinite(Number(d.v))) return Number(d.v);
  if (Number.isFinite(Number(d))) return Number(d);
  return fallback;
}

/**
 * Convert a saved room (Dim objects + walls array) into the plain-number shape
 * expected by planRuns(), validateRoom(), chooseWall(), and planBedroom().
 */
export function toPlainRoom(room) {
  if (!room) return { widthFt: 10, lengthFt: 12, ceilingFt: 10, walls: {}, runs: [] };
  const widthFt = Math.max(1, dimVal(room.widthFt, 10));
  const lengthFt = Math.max(1, dimVal(room.lengthFt, 12));
  const ceilingFt = Math.max(6, dimVal(room.ceilingFt, 10));

  const walls = {};
  if (Array.isArray(room.walls)) {
    for (const w of room.walls) {
      if (!w?.side) continue;
      walls[w.side] = {
        lengthFt: dimVal(w.lengthFt, w.side === 'N' || w.side === 'S' ? widthFt : lengthFt),
        openings: (w.openings || []).map((o) => ({
          id: o.id,
          kind: o.kind || 'door',
          offsetFt: dimVal(o.offsetFt, 0),
          widthFt: dimVal(o.widthFt, 3),
          heightFt: dimVal(o.heightFt, o.kind === 'window' ? 4 : 7),
          sillFt: Number.isFinite(Number(o.sillFt)) ? Number(o.sillFt) : o.kind === 'window' ? 3 : 0,
        })),
      };
    }
  } else if (room.walls && typeof room.walls === 'object') {
    for (const side of SIDES) {
      if (room.walls[side]) walls[side] = room.walls[side];
    }
  }

  const runs = (room.runs || []).map((run) => {
    const side = run.side || run.wall || 'N';
    const u0 = Number.isFinite(Number(run.u0)) ? Number(run.u0) : Number(run.deductFt) || 0;
    const netFt = Number.isFinite(Number(run.netFt)) ? Number(run.netFt) : Math.max(0, Number(run.lengthFt) || 0);
    const u1 = Number.isFinite(Number(run.u1)) ? Number(run.u1) : r2(u0 + netFt);
    return {
      ...run,
      side,
      u0,
      u1,
      netFt,
    };
  });

  return { widthFt, lengthFt, ceilingFt, walls, runs };
}

export function needsDesignRegenerate(room) {
  if (!room || !Array.isArray(room.runs) || room.runs.length === 0) return false;
  return room.runs.some((r) => !r.side);
}

export function wallHasDoor(room, side) {
  const plain = toPlainRoom(room);
  const ops = plain.walls?.[side]?.openings || [];
  return ops.some((o) => DOORISH.includes(o.kind));
}

export function formatLayoutBadge(layout, source) {
  const l = LAYOUT_LABELS[layout] || layout || 'Auto';
  const srcText =
    source === 'user'
      ? 'chosen by you'
      : source === 'plan'
      ? 'read from plan'
      : 'automatic';
  return `${l} · ${srcText}`;
}

export function formatKitchenToast(layout, runs = [], aisle = null, mode = 'ftin') {
  const label = LAYOUT_LABELS[layout] || layout;
  const walls = runs.map((r) => (r.side === 'ISLAND' ? 'island' : r.side));
  const wallText =
    walls.length === 0
      ? ''
      : walls.length === 1
      ? `wall ${walls[0]}`
      : walls.length === 2
      ? `walls ${walls[0]} and ${walls[1]}`
      : `walls ${walls.slice(0, -1).join(', ')} and ${walls[walls.length - 1]}`;
  const aisleText = Number.isFinite(aisle) ? `, aisle ${formatLength(aisle, mode)}` : '';
  return `${label} kitchen on ${wallText}${aisleText}`;
}

export function validateSavedRoom(room, fixtures = [], opts = {}) {
  if (!room || !Array.isArray(room.runs) || room.runs.length === 0) {
    return { ok: true, errors: [], warnings: [], issues: [] };
  }
  return validateRoom(toPlainRoom(room), fixtures, opts);
}
