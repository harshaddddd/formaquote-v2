// src/core/roomEngines.js — Pure auto-layout engines for EVERY room type in §4, §7, §8.4. PURE.
import { r2 } from './measure.js';
import { applyCornerDeduction } from './geometry.js';
import { createModuleFromKind } from './moduleCatalog.js';
import { autoLayoutKitchen } from './kitchen.js';

function longestFreeWallFt(room) {
  const walls = room.walls || [];
  if (!walls.length) {
    return Math.max(Number(room.widthFt?.v ?? 10) || 10, Number(room.lengthFt?.v ?? 12) || 12);
  }
  let best = 0;
  for (const w of walls) {
    const len = Number(w.lengthFt?.v ?? 0) || 0;
    const ops = (w.openings || []).reduce((a, o) => a + (Number(o.widthFt?.v ?? 0) || 0), 0);
    best = Math.max(best, r2(Math.max(0, len - ops)));
  }
  return best || 10;
}

function roundDownHalf(v) {
  return Math.max(0, Math.floor((Number(v) || 0) * 2 + 1e-9) / 2);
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

  // Hinged: add one drawer bank (1.5 ft) if run >= 6 ft, fill rest with 2 ft hinged sections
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

// §8.4 Bedroom engine (master, bedroom, kids, guest)
export function autoLayoutBedroom(room, opts = {}, newId) {
  let seq = 0;
  const id = newId || (() => 'bm_' + (++seq));
  const isMaster = room.type === 'master';
  const isKids = room.type === 'kids';
  const W = Number(room.widthFt?.v ?? 10) || 10;
  const L = Number(room.lengthFt?.v ?? 12) || 12;
  const ceiling = Number(room.ceilingFt?.v ?? 10) || 10;
  const area = r2(W * L);
  const options = { ...(room.options || {}), ...(opts.options || {}) };
  const layout = opts.layout || room.layout || 'straight';
  const cornerDepth = opts.config?.cornerDepth ?? 2;

  const freeWall = longestFreeWallFt(room);
  const cap = isMaster ? 9 : 6;
  const mainWardLen =
    options.wardrobeWidth > 0
      ? r2(Number(options.wardrobeWidth))
      : Math.max(2, roundDownHalf(Math.min(freeWall, cap)));

  const rawWardRuns =
    layout === 'L'
      ? [
          { wall: 'N', lengthFt: mainWardLen },
          { wall: 'E', lengthFt: Math.max(4, roundDownHalf(Math.min(W, 6))) },
        ]
      : layout === 'U'
      ? [
          { wall: 'N', lengthFt: mainWardLen },
          { wall: 'E', lengthFt: Math.max(4, roundDownHalf(Math.min(W, 6))) },
          { wall: 'W', lengthFt: Math.max(4, roundDownHalf(Math.min(W, 6))) },
        ]
      : [{ wall: 'N', lengthFt: mainWardLen }];

  const deducted = applyCornerDeduction(layout, rawWardRuns, cornerDepth);
  const includeWardrobe = options.wardrobe !== false;
  const includeLoft = options.loft !== false && ceiling - 7 >= 1.5;
  const loftH = r2(Math.min(2.0, Math.max(0, ceiling - 7.0)));

  const runs = [];
  if (includeWardrobe) {
    deducted.forEach((r, i) => {
      const tall = fillWardrobeRow(r.netFt, options.wardrobeDoors || 'hinged', id);
      const wloft = includeLoft ? fillLoftRow(r.netFt, loftH, id) : [];
      runs.push({
        id: id(),
        wall: r.wall,
        role: i === 0 ? 'main' : 'return',
        lengthFt: r.lengthFt,
        deductFt: r.deductFt,
        netFt: r.netFt,
        rows: { tall, wloft },
      });
    });
  }

  // Bed wall (placed on S wall opposite N wardrobe)
  const includeBed = options.bed !== false;
  if (includeBed) {
    const bedSize =
      options.bedSize ||
      (isMaster ? 'king' : area >= 100 ? 'queen' : 'single');
    const bedW = bedSize === 'king' ? 6.0 : bedSize === 'queen' ? 5.0 : 3.0;
    const sideCount =
      options.sideTables !== undefined
        ? Number(options.sideTables)
        : bedSize === 'single'
        ? 1
        : 2;

    const floorMods = [];
    if (sideCount >= 1) floorMods.push(createModuleFromKind('sidetable', { width: 1.5 }, id));
    if (isKids && options.bunk) {
      floorMods.push(createModuleFromKind('kids-bunk', { width: 3.0, depth: 6.5 }, id));
    } else {
      floorMods.push(
        createModuleFromKind(
          'bed',
          { width: bedW, depth: 6.5, parts: { storage: options.bedStorage || 'hydraulic' } },
          id
        )
      );
    }
    if (sideCount >= 2) floorMods.push(createModuleFromKind('sidetable', { width: 1.5 }, id));

    const panelMods = [];
    if (options.headboard !== false && !(isKids && options.bunk)) {
      panelMods.push(
        createModuleFromKind('headboard', { width: r2(bedW + 1.0), height: 4.0, elevation: 1.5 }, id)
      );
    }

    const bedWallLen = Math.max(
      W,
      r2(floorMods.reduce((a, m) => a + m.width, 0))
    );
    runs.push({
      id: id(),
      wall: 'S',
      role: 'main',
      lengthFt: bedWallLen,
      deductFt: 0,
      netFt: bedWallLen,
      rows: { floor: floorMods, panel: panelMods },
    });
  }

  // Optional Study / Dresser / Bedroom TV on W wall (when layout is straight/L)
  const extraDesk = [];
  const extraPanel = [];
  if (options.studyTable) extraDesk.push(createModuleFromKind('desk-study', {}, id));
  if (options.dresser) extraDesk.push(createModuleFromKind('dresser', {}, id));
  if (options.bedroomTv) extraPanel.push(createModuleFromKind('bedroom-tv', {}, id));
  if (extraDesk.length || extraPanel.length) {
    const extLen = Math.max(
      L,
      r2(extraDesk.reduce((a, m) => a + m.width, 0)),
      r2(extraPanel.reduce((a, m) => a + m.width, 0))
    );
    runs.push({
      id: id(),
      wall: layout === 'U' ? 'S' : 'W',
      role: 'main',
      lengthFt: extLen,
      deductFt: 0,
      netFt: extLen,
      rows: {
        ...(extraDesk.length ? { desk: extraDesk } : {}),
        ...(extraPanel.length ? { panel: extraPanel } : {}),
      },
    });
  }

  return { runs, warnings: [] };
}

// §8.4 Living / TV
export function autoLayoutLiving(room, opts = {}, newId) {
  let seq = 0;
  const id = newId || (() => 'lv_' + (++seq));
  const options = { ...(room.options || {}), ...(opts.options || {}) };
  const freeWall = longestFreeWallFt(room);
  const tvW = options.tvWidth > 0 ? r2(Number(options.tvWidth)) : Math.max(4, r2(Math.min(freeWall, 9)));
  const runs = [
    {
      id: id(),
      wall: 'N',
      role: 'main',
      lengthFt: tvW,
      deductFt: 0,
      netFt: tvW,
      rows: {
        panel: [createModuleFromKind('tv-panel', { width: tvW, height: 7.0, elevation: 0 }, id)],
      },
    },
  ];
  if (options.sofaPaneling) {
    const pw = Math.min(freeWall, 8);
    runs.push({
      id: id(),
      wall: 'S',
      role: 'main',
      lengthFt: pw,
      deductFt: 0,
      netFt: pw,
      rows: { panel: [createModuleFromKind('sofa-paneling', { width: pw }, id)] },
    });
  }
  if (options.windowSeating) {
    runs.push({
      id: id(),
      wall: 'E',
      role: 'main',
      lengthFt: 4,
      deductFt: 0,
      netFt: 4,
      rows: { floor: [createModuleFromKind('seating', { width: 4 }, id)] },
    });
  }
  return { runs, warnings: [] };
}

// §7.3 & §8.4 Foyer (2.5' default = 17.5; >= 4' uses shoe-cabinet + foyer-bench + foyer-mirror = width * 7)
export function autoLayoutFoyer(room, opts = {}, newId) {
  let seq = 0;
  const id = newId || (() => 'fy_' + (++seq));
  const options = { ...(room.options || {}), ...(opts.options || {}) };
  const totalW = options.shoeWidth > 0 ? r2(Number(options.shoeWidth)) : 2.5;

  if (totalW >= 4) {
    const cabW = r2(Math.max(2, totalW - 1.5));
    const benchW = r2(totalW - cabW);
    return {
      runs: [
        {
          id: id(),
          wall: 'N',
          role: 'main',
          lengthFt: totalW,
          deductFt: 0,
          netFt: totalW,
          rows: {
            tall: [
              createModuleFromKind('shoe-cabinet', { width: cabW, height: 7.0 }, id),
              createModuleFromKind('foyer-bench', { width: benchW, height: 1.5 }, id),
            ],
            panel: [
              { id: id(), kind: 'gap', width: cabW },
              createModuleFromKind('foyer-mirror', { width: benchW, height: 4.5, elevation: 2.5 }, id),
            ],
          },
        },
      ],
      warnings: [],
    };
  }

  return {
    runs: [
      {
        id: id(),
        wall: 'N',
        role: 'main',
        lengthFt: totalW,
        deductFt: 0,
        netFt: totalW,
        rows: {
          tall: [createModuleFromKind('shoe-cabinet', { width: totalW, height: 7.0 }, id)],
        },
      },
    ],
    warnings: [],
  };
}

// Dining / Crockery (§7.3, §8.4)
export function autoLayoutDining(room, opts = {}, newId) {
  let seq = 0;
  const id = newId || (() => 'dn_' + (++seq));
  const options = { ...(room.options || {}), ...(opts.options || {}) };
  const crockW = options.crockeryWidth > 0 ? r2(Number(options.crockeryWidth)) : 2.5;
  const runs = [
    {
      id: id(),
      wall: 'N',
      role: 'main',
      lengthFt: crockW,
      deductFt: 0,
      netFt: crockW,
      rows: {
        tall: [
          createModuleFromKind('crockery', { width: crockW, height: 7.0, parts: { doors: 2, glassDoors: 1, light: true } }, id),
        ],
      },
    },
  ];
  if (options.breakfastCounter) {
    runs.push({
      id: id(),
      wall: 'E',
      role: 'main',
      lengthFt: 4,
      deductFt: 0,
      netFt: 4,
      rows: { desk: [createModuleFromKind('breakfast-counter', { width: 4, height: 2.0 }, id)] },
    });
  }
  return { runs, warnings: [] };
}

export function autoLayoutUtility(room, opts = {}, newId) {
  const len = Math.max(4, r2(Number(room.widthFt?.v ?? 6) || 6));
  const res = autoLayoutKitchen(
    {
      layout: 'straight',
      runLengths: [len],
      ceilingFt: Number(room.ceilingFt?.v ?? 10) || 10,
      brief: { drawers: 2, baskets: 0, profileShutters: 0, loft: false, cutlery: false },
      config: opts.config || {},
    },
    newId
  );
  return {
    runs: res.runs.map((r, i) => ({
      ...r,
      id: (newId ? newId() : 'ut_' + i),
      wall: 'N',
      role: 'main',
    })),
    warnings: res.warnings,
  };
}

export function autoLayoutStudy(room, _opts = {}, newId) {
  let seq = 0;
  const id = newId || (() => 'st_' + (++seq));
  return {
    runs: [
      {
        id: id(),
        wall: 'N',
        role: 'main',
        lengthFt: 5.5,
        deductFt: 0,
        netFt: 5.5,
        rows: {
          desk: [createModuleFromKind('study-desk', { width: 5.5, height: 2.5 }, id)],
          panel: [createModuleFromKind('study-shelf', { width: 4.0, height: 5.0, elevation: 2.5 }, id)],
        },
      },
    ],
    warnings: [],
  };
}

export function autoLayoutPuja(_room, _opts = {}, newId) {
  let seq = 0;
  const id = newId || (() => 'pj_' + (++seq));
  return {
    runs: [
      {
        id: id(),
        wall: 'N',
        role: 'main',
        lengthFt: 2.5,
        deductFt: 0,
        netFt: 2.5,
        rows: { tall: [createModuleFromKind('puja-unit', { width: 2.5, height: 4.0, elevation: 2.5 }, id)] },
      },
    ],
    warnings: [],
  };
}

export function autoLayoutBathroom(_room, _opts = {}, newId) {
  let seq = 0;
  const id = newId || (() => 'bt_' + (++seq));
  return {
    runs: [
      {
        id: id(),
        wall: 'N',
        role: 'main',
        lengthFt: 3.0,
        deductFt: 0,
        netFt: 3.0,
        rows: { desk: [createModuleFromKind('vanity', { width: 3.0, height: 2.5 }, id)] },
      },
    ],
    warnings: [],
  };
}

export function autoLayoutBalcony(_room, _opts = {}, newId) {
  let seq = 0;
  const id = newId || (() => 'bl_' + (++seq));
  return {
    runs: [
      {
        id: id(),
        wall: 'N',
        role: 'main',
        lengthFt: 7.0,
        deductFt: 0,
        netFt: 7.0,
        rows: {
          tall: [
            createModuleFromKind('balcony-storage', { width: 3.0, height: 3.0 }, id),
            createModuleFromKind('balcony-seat', { width: 4.0, height: 1.5 }, id),
          ],
        },
      },
    ],
    warnings: [],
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
