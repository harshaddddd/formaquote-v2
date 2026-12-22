// src/core/roomEngines.js — Pure auto-layout engines for EVERY room type using U1 geometry core (U5 §7). PURE.
// Every room uses: chooseWall / planBedroom / planRuns -> physical-order runs ({ side, u0, u1, netFt, rows }) -> validateRoom.
import { r2 } from './measure.js';
import { SIDES, oppositeSide, wallLength } from './frames.js';
import { planRuns } from './runs.js';
import { chooseWall } from './walls.js';
import { planBedroom } from './bedroom.js';
import { createModuleFromKind } from './moduleCatalog.js';
import { autoLayoutKitchen } from './kitchen.js';

function plainDims(room) {
  const widthFt = Math.max(3, Number(room.widthFt?.v ?? room.widthFt ?? 10) || 10);
  const lengthFt = Math.max(3, Number(room.lengthFt?.v ?? room.lengthFt ?? 12) || 12);
  const ceilingFt = Math.max(6, Number(room.ceilingFt?.v ?? room.ceilingFt ?? 10) || 10);
  return { widthFt, lengthFt, ceilingFt };
}

function wallsMapFromRoom(room, widthFt, lengthFt) {
  const out = {};
  if (Array.isArray(room.walls)) {
    for (const w of room.walls) {
      if (!w?.side) continue;
      out[w.side] = {
        lengthFt: Number(w.lengthFt?.v ?? w.lengthFt ?? wallLength(w.side, widthFt, lengthFt)),
        openings: (w.openings || []).map((o) => ({
          id: o.id,
          kind: o.kind || 'door',
          offsetFt: Number(o.offsetFt?.v ?? o.offsetFt ?? 0),
          widthFt: Number(o.widthFt?.v ?? o.widthFt ?? 3),
          heightFt: Number(o.heightFt?.v ?? o.heightFt ?? (o.kind === 'window' ? 4 : 7)),
          sillFt: Number.isFinite(Number(o.sillFt)) ? Number(o.sillFt) : o.kind === 'window' ? 3 : 0,
        })),
      };
    }
  } else if (room.walls && typeof room.walls === 'object') {
    for (const s of SIDES) {
      if (room.walls[s]) out[s] = room.walls[s];
    }
  }
  return out;
}

function segmentSpan(segment, desiredW, len) {
  const segLen = r2(segment.u1 - segment.u0);
  const w = Math.min(desiredW, segLen);
  if (segment.u0 <= 0.01) return { u0: 0, u1: r2(w), netFt: r2(w) };
  if (segment.u1 >= len - 0.01) return { u0: r2(len - w), u1: r2(len), netFt: r2(w) };
  const u0 = r2(segment.u0 + (segLen - w) / 2);
  return { u0, u1: r2(u0 + w), netFt: r2(w) };
}

function makeRun(id, side, role, W, L, u0, u1, rows, extra = {}) {
  const len = wallLength(side, W, L);
  const netFt = r2(u1 - u0);
  return {
    id,
    side,
    wall: side,
    role,
    lengthFt: len,
    u0: r2(u0),
    u1: r2(u1),
    deductFt: r2(len - netFt),
    netFt,
    cornerEnd: extra.cornerEnd ?? null,
    rows,
  };
}

function fillWardrobeRow(netFt, doorsStyle, newId) {
  const mods = [];
  let rem = r2(netFt);
  if (rem <= 0) return mods;

  if (doorsStyle === 'sliding') {
    while (rem >= 3) {
      const w = rem >= 4 && (r2(rem - 4) === 0 || r2(rem - 4) >= 3) ? 4 : Math.min(6, rem);
      mods.push(createModuleFromKind('ward-sliding', { width: w }, newId));
      rem = r2(rem - w);
    }
    if (rem > 0) {
      if (mods.length) mods[mods.length - 1].width = r2(mods[mods.length - 1].width + rem);
      else mods.push(createModuleFromKind('ward-hinged', { width: rem }, newId));
    }
    return mods;
  }

  if (rem >= 6) {
    mods.push(createModuleFromKind('ward-drawer', { width: 1.5 }, newId));
    rem = r2(rem - 1.5);
  }
  while (rem >= 1) {
    const prefs = [2, 2.5, 1.5, 1];
    const w = prefs.find((p) => p <= rem + 1e-9 && (r2(rem - p) === 0 || r2(rem - p) >= 1));
    if (w === undefined) {
      mods.push(createModuleFromKind('ward-hinged', { width: rem }, newId));
      rem = 0;
      break;
    }
    mods.push(createModuleFromKind('ward-hinged', { width: w }, newId));
    rem = r2(rem - w);
  }
  if (rem > 0) {
    if (mods.length) mods[mods.length - 1].width = r2(mods[mods.length - 1].width + rem);
    else mods.push(createModuleFromKind('ward-hinged', { width: rem }, newId));
  }
  return mods;
}

function fillLoftRow(netFt, loftH, newId) {
  const mods = [];
  let rem = r2(netFt);
  while (rem >= 1) {
    const prefs = [3, 2.5, 2, 1.5, 1];
    const w = prefs.find((p) => p <= rem + 1e-9 && (r2(rem - p) === 0 || r2(rem - p) >= 1));
    if (w === undefined) {
      mods.push(createModuleFromKind('wloft-shutter', { width: rem, height: loftH, elevation: 7 }, newId));
      rem = 0;
      break;
    }
    mods.push(createModuleFromKind('wloft-shutter', { width: w, height: loftH, elevation: 7 }, newId));
    rem = r2(rem - w);
  }
  if (rem > 0 && mods.length) {
    mods[mods.length - 1].width = r2(mods[mods.length - 1].width + rem);
  }
  return mods;
}

// U5 Bedroom engine (master, bedroom, kids, guest) via planBedroom + planRuns (for L/U)
export function autoLayoutBedroom(room, opts = {}, newId) {
  let seq = 0;
  const id = newId || (() => 'bm_' + (++seq));
  const { widthFt: W, lengthFt: L, ceilingFt: ceiling } = plainDims(room);
  const walls = wallsMapFromRoom(room, W, L);
  const isMaster = room.type === 'master';
  const area = r2(W * L);
  const options = { ...(room.options || {}), ...(opts.options || {}) };
  const layout = opts.layout || room.layout || 'straight';
  const bedSize = options.bedSize || (isMaster ? 'king' : area >= 100 ? 'queen' : 'single');
  const cap = options.wardrobeWidth > 0 ? r2(Number(options.wardrobeWidth)) : isMaster ? 9 : 6;
  const depth = 2;

  const bp = planBedroom({
    widthFt: W,
    lengthFt: L,
    walls,
    bedSize,
    wardrobeDepth: depth,
    wardrobeMaxWidthFt: cap,
  });

  const warnings = (bp.issues || []).map((i) => i.message);
  const includeWardrobe = options.wardrobe !== false;
  const includeLoft = options.loft !== false && ceiling - 7 >= 1.5;
  const loftH = r2(Math.min(2.0, Math.max(0, ceiling - 7.0)));
  const runs = [];
  let wallSummary = '';

  if (includeWardrobe) {
    if (layout === 'L' || layout === 'U') {
      const allowed = SIDES.filter((s) => s !== bp.bedWall);
      const pr = planRuns({
        widthFt: W,
        lengthFt: L,
        layout,
        walls,
        allowed,
        depth,
      });
      warnings.push(...(pr.issues || []).map((i) => i.message));
      for (const r of pr.runs) {
        const cappedNet = Math.min(r.netFt, r.role === 'main' ? cap : Math.max(3, Math.min(6, r.netFt)));
        const u1 = r2(r.u0 + cappedNet);
        const tall = fillWardrobeRow(cappedNet, options.wardrobeDoors || 'hinged', id);
        const wloft = includeLoft ? fillLoftRow(cappedNet, loftH, id) : [];
        runs.push(
          makeRun(r.id || id(), r.side, r.role, W, L, r.u0, u1, { tall, ...(wloft.length ? { wloft } : {}) }, { cornerEnd: r.cornerEnd })
        );
      }
      wallSummary = `Wardrobe (${layout}) on ${pr.runs.map((r) => r.side).join(' + ')} (bed on ${bp.bedWall})`;
    } else if (bp.wardrobe?.run) {
      const wr = bp.wardrobe.run;
      const tall = fillWardrobeRow(wr.netFt, options.wardrobeDoors || 'hinged', id);
      const wloft = includeLoft ? fillLoftRow(wr.netFt, loftH, id) : [];
      runs.push(
        makeRun(wr.id || id(), wr.side, 'main', W, L, wr.u0, wr.u1, { tall, ...(wloft.length ? { wloft } : {}) })
      );
      const relation = oppositeSide(bp.bedWall) === wr.side ? ' (opposite the bed)' : ` (bed on ${bp.bedWall})`;
      wallSummary = `Wardrobe on ${wr.side} wall${relation}`;
    } else {
      wallSummary = 'No wall is long enough for wardrobe';
    }
  }

  return {
    runs,
    warnings,
    fixtures: bp.fixtures || [],
    bedWall: bp.bedWall,
    wallSummary,
  };
}

// U5 Living / TV via chooseWall
export function autoLayoutLiving(room, opts = {}, newId) {
  let seq = 0;
  const id = newId || (() => 'lv_' + (++seq));
  const { widthFt: W, lengthFt: L } = plainDims(room);
  const walls = wallsMapFromRoom(room, W, L);
  const options = { ...(room.options || {}), ...(opts.options || {}) };
  const tvW = options.tvWidth > 0 ? r2(Number(options.tvWidth)) : 9;
  const preferred = Array.isArray(room.allowedWalls) && room.allowedWalls.length
    ? SIDES.filter((s) => !room.allowedWalls.includes(s))
    : [];

  const pick =
    chooseWall({
      widthFt: W,
      lengthFt: L,
      walls,
      needFt: Math.min(tvW, Math.max(4, Math.min(W, L))),
      avoid: ['door', 'window'],
      prefer: ['opposite-door', 'longest'],
      exclude: preferred,
    }) ||
    chooseWall({
      widthFt: W,
      lengthFt: L,
      walls,
      needFt: 4,
      exclude: preferred,
    });

  if (!pick) {
    return { runs: [], warnings: ['No wall is long enough for TV unit'], wallSummary: 'No wall is long enough' };
  }

  const len = wallLength(pick.side, W, L);
  const span = segmentSpan(pick.segment, Math.min(tvW, len), len);
  const runs = [
    makeRun(id(), pick.side, 'main', W, L, span.u0, span.u1, {
      panel: [createModuleFromKind('tv-panel', { width: span.netFt, height: 7.0, elevation: 0 }, id)],
    }),
  ];

  return {
    runs,
    warnings: [],
    wallSummary: `TV unit on ${pick.side} wall`,
  };
}

// U5 Foyer / Entry via chooseWall (adjacent to entrance door, depth 1.35)
export function autoLayoutFoyer(room, opts = {}, newId) {
  let seq = 0;
  const id = newId || (() => 'fy_' + (++seq));
  const { widthFt: W, lengthFt: L } = plainDims(room);
  const walls = wallsMapFromRoom(room, W, L);
  const options = { ...(room.options || {}), ...(opts.options || {}) };
  const totalW = options.shoeWidth > 0 ? r2(Number(options.shoeWidth)) : 2.5;
  const exclude = Array.isArray(room.allowedWalls) && room.allowedWalls.length
    ? SIDES.filter((s) => !room.allowedWalls.includes(s))
    : [];

  const pick = chooseWall({
    widthFt: W,
    lengthFt: L,
    walls,
    needFt: Math.min(2.5, totalW),
    avoid: ['door'],
    prefer: ['adjacent-door'],
    exclude,
  });

  if (!pick) {
    return { runs: [], warnings: ['No wall is long enough for shoe rack'], wallSummary: 'No wall is long enough' };
  }

  const len = wallLength(pick.side, W, L);
  const span = segmentSpan(pick.segment, totalW, len);
  const depth = 1.35;

  let rows;
  if (span.netFt >= 4) {
    const cabW = r2(Math.max(2, span.netFt - 1.5));
    const benchW = r2(span.netFt - cabW);
    rows = {
      tall: [
        createModuleFromKind('shoe-cabinet', { width: cabW, height: 7.0, depth }, id),
        createModuleFromKind('foyer-bench', { width: benchW, height: 1.5, depth }, id),
      ],
      panel: [
        { id: id(), kind: 'gap', width: cabW },
        createModuleFromKind('foyer-mirror', { width: benchW, height: 4.5, elevation: 2.5, depth: 0.2 }, id),
      ],
    };
  } else {
    rows = {
      tall: [createModuleFromKind('shoe-cabinet', { width: span.netFt, height: 7.0, depth }, id)],
    };
  }

  return {
    runs: [makeRun(id(), pick.side, 'main', W, L, span.u0, span.u1, rows)],
    warnings: [],
    wallSummary: `Shoe rack on ${pick.side} wall (next to entrance door)`,
  };
}

// U5 Dining / Crockery via chooseWall
export function autoLayoutDining(room, opts = {}, newId) {
  let seq = 0;
  const id = newId || (() => 'dn_' + (++seq));
  const { widthFt: W, lengthFt: L } = plainDims(room);
  const walls = wallsMapFromRoom(room, W, L);
  const options = { ...(room.options || {}), ...(opts.options || {}) };
  const crockW = options.crockeryWidth > 0 ? r2(Number(options.crockeryWidth)) : 2.5;
  const exclude = Array.isArray(room.allowedWalls) && room.allowedWalls.length
    ? SIDES.filter((s) => !room.allowedWalls.includes(s))
    : [];

  const pick = chooseWall({
    widthFt: W,
    lengthFt: L,
    walls,
    needFt: Math.min(2.5, crockW),
    avoid: ['door', 'window'],
    prefer: ['longest'],
    exclude,
  });

  if (!pick) {
    return { runs: [], warnings: ['No wall is long enough for crockery unit'], wallSummary: 'No wall is long enough' };
  }

  const len = wallLength(pick.side, W, L);
  const span = segmentSpan(pick.segment, crockW, len);
  const runs = [
    makeRun(id(), pick.side, 'main', W, L, span.u0, span.u1, {
      tall: [
        createModuleFromKind('crockery', { width: span.netFt, height: 7.0, parts: { doors: 2, glassDoors: 1, light: true } }, id),
      ],
    }),
  ];

  return {
    runs,
    warnings: [],
    wallSummary: `Crockery on ${pick.side} wall`,
  };
}

// U5 Utility via planRuns + new autoLayoutKitchen
export function autoLayoutUtility(room, opts = {}, newId) {
  const { widthFt: W, lengthFt: L, ceilingFt: ceiling } = plainDims(room);
  const walls = wallsMapFromRoom(room, W, L);
  const plan = planRuns({
    widthFt: W,
    lengthFt: L,
    layout: 'straight',
    walls,
    allowed: Array.isArray(room.allowedWalls) && room.allowedWalls.length ? room.allowedWalls : undefined,
  });
  const res = autoLayoutKitchen(
    {
      runs: plan.runs,
      ceilingFt: ceiling,
      brief: { drawers: 2, baskets: 0, profileShutters: 0, loft: false, cutlery: false },
      config: opts.config || {},
    },
    newId
  );
  return {
    runs: res.runs.map((r) => ({ ...r, wall: r.side })),
    warnings: [...(plan.issues || []).map((i) => i.message), ...res.warnings],
    wallSummary: `Utility counter on ${plan.runs[0]?.side || 'N'} wall`,
  };
}

// U5 Study via chooseWall (desk depth 2.0)
export function autoLayoutStudy(room, _opts = {}, newId) {
  let seq = 0;
  const id = newId || (() => 'st_' + (++seq));
  const { widthFt: W, lengthFt: L } = plainDims(room);
  const walls = wallsMapFromRoom(room, W, L);
  const exclude = Array.isArray(room.allowedWalls) && room.allowedWalls.length
    ? SIDES.filter((s) => !room.allowedWalls.includes(s))
    : [];

  const pick = chooseWall({
    widthFt: W,
    lengthFt: L,
    walls,
    needFt: 3.5,
    avoid: ['door'],
    prefer: ['longest'],
    exclude,
  });

  if (!pick) {
    return { runs: [], warnings: ['No wall is long enough for study desk'], wallSummary: 'No wall is long enough' };
  }

  const len = wallLength(pick.side, W, L);
  const span = segmentSpan(pick.segment, 5.5, len);
  const shelfW = Math.min(4.0, span.netFt);
  return {
    runs: [
      makeRun(id(), pick.side, 'main', W, L, span.u0, span.u1, {
        desk: [createModuleFromKind('study-desk', { width: span.netFt, height: 2.5, depth: 2.0 }, id)],
        panel: [
          createModuleFromKind('study-shelf', { width: shelfW, height: 5.0, elevation: 2.5, depth: 0.9 }, id),
          ...(span.netFt - shelfW > 0.02 ? [{ id: id(), kind: 'gap', width: r2(span.netFt - shelfW) }] : []),
        ],
      }),
    ],
    warnings: [],
    wallSummary: `Study desk on ${pick.side} wall`,
  };
}

export function autoLayoutPuja(room, _opts = {}, newId) {
  let seq = 0;
  const id = newId || (() => 'pj_' + (++seq));
  const { widthFt: W, lengthFt: L } = plainDims(room);
  const walls = wallsMapFromRoom(room, W, L);
  const pick = chooseWall({ widthFt: W, lengthFt: L, walls, needFt: 2.5, avoid: ['door'], prefer: ['longest'] });
  if (!pick) return { runs: [], warnings: ['No wall is long enough for puja unit'], wallSummary: 'No wall is long enough' };
  const len = wallLength(pick.side, W, L);
  const span = segmentSpan(pick.segment, 2.5, len);
  return {
    runs: [
      makeRun(id(), pick.side, 'main', W, L, span.u0, span.u1, {
        tall: [createModuleFromKind('puja-unit', { width: span.netFt, height: 4.0, elevation: 2.5 }, id)],
      }),
    ],
    warnings: [],
    wallSummary: `Puja unit on ${pick.side} wall`,
  };
}

export function autoLayoutBathroom(room, _opts = {}, newId) {
  let seq = 0;
  const id = newId || (() => 'bt_' + (++seq));
  const { widthFt: W, lengthFt: L } = plainDims(room);
  const walls = wallsMapFromRoom(room, W, L);
  const pick = chooseWall({ widthFt: W, lengthFt: L, walls, needFt: 2, avoid: ['door'] });
  if (!pick) return { runs: [], warnings: ['No wall is long enough for vanity'], wallSummary: 'No wall is long enough' };
  const len = wallLength(pick.side, W, L);
  const span = segmentSpan(pick.segment, 3.0, len);
  return {
    runs: [
      makeRun(id(), pick.side, 'main', W, L, span.u0, span.u1, {
        desk: [createModuleFromKind('vanity', { width: span.netFt, height: 2.5 }, id)],
      }),
    ],
    warnings: [],
    wallSummary: `Vanity on ${pick.side} wall`,
  };
}

export function autoLayoutBalcony(room, _opts = {}, newId) {
  let seq = 0;
  const id = newId || (() => 'bl_' + (++seq));
  const { widthFt: W, lengthFt: L } = plainDims(room);
  const walls = wallsMapFromRoom(room, W, L);
  const pick = chooseWall({ widthFt: W, lengthFt: L, walls, needFt: 3, avoid: ['door'] });
  if (!pick) return { runs: [], warnings: ['No wall is long enough for balcony unit'], wallSummary: 'No wall is long enough' };
  const len = wallLength(pick.side, W, L);
  const span = segmentSpan(pick.segment, 7.0, len);
  const storageW = Math.min(3.0, span.netFt);
  const seatW = r2(span.netFt - storageW);
  const tall = [createModuleFromKind('balcony-storage', { width: storageW, height: 3.0 }, id)];
  if (seatW >= 1) tall.push(createModuleFromKind('balcony-seat', { width: seatW, height: 1.5 }, id));
  else if (seatW > 0) tall[0].width = span.netFt;
  return {
    runs: [makeRun(id(), pick.side, 'main', W, L, span.u0, span.u1, { tall })],
    warnings: [],
    wallSummary: `Balcony storage on ${pick.side} wall`,
  };
}

export function autoLayoutGenericRoom(room, opts = {}, newId) {
  switch (room.type) {
    case 'master':
    case 'bedroom':
    case 'kids':
    case 'guest':
      return autoLayoutBedroom(room, opts, newId);
    case 'living':
      return autoLayoutLiving(room, opts, newId);
    case 'foyer':
      return autoLayoutFoyer(room, opts, newId);
    case 'dining':
      return autoLayoutDining(room, opts, newId);
    case 'utility':
      return autoLayoutUtility(room, opts, newId);
    case 'study':
      return autoLayoutStudy(room, opts, newId);
    case 'puja':
      return autoLayoutPuja(room, opts, newId);
    case 'bathroom':
      return autoLayoutBathroom(room, opts, newId);
    case 'balcony':
      return autoLayoutBalcony(room, opts, newId);
    default:
      return { runs: [], warnings: [] };
  }
}
