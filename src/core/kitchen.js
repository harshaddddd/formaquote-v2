// src/core/kitchen.js — kitchen auto-layout on PLANNED RUNS + "design to billing" bridge. PURE.
// v2: takes the runs from planRuns() (which walls, where they start and end). Rows are stored in PHYSICAL order along each wall.
import { r2 } from './measure.js';
import { ROW_GEOMETRY, upperTop } from './rows.js';

export const KITCHEN_DEFAULTS = {
  baseH: 2.5, upperH: 2.5, loftH: 2, loftMinCeilingFt: 9, cornerW: 3,
  drawerEveryFt: 3, gallerySetsPerDrawer: 0.8, carcassFactor: 0.92,
};

export const MODULE_DEFS = {
  'base-corner': { w: 3, minW: 2.5, maxW: 4, row: 'base' }, 'base-sink': { w: 3, minW: 2.5, maxW: 4, row: 'base' },
  'base-hob': { w: 2.5, minW: 2, maxW: 3, row: 'base' }, 'base-drawer': { w: 2, minW: 1.25, maxW: 3, row: 'base' },
  'base-basket': { w: 2, minW: 1.5, maxW: 2.5, row: 'base' }, 'base-shutter': { w: 2, minW: 1, maxW: 3, row: 'base' },
  'base-fridge': { w: 2.33, minW: 2, maxW: 3, row: 'base', billed: false }, 'base-filler': { w: 0.5, minW: 0.25, maxW: 1, row: 'base' },
  'upper-shutter': { w: 2, minW: 1, maxW: 3, row: 'upper' }, 'upper-glass': { w: 2, minW: 1.5, maxW: 3, row: 'upper' },
  'loft-shutter': { w: 3, minW: 1, maxW: 4, row: 'loft' },
};

// Fill `remaining` feet with standard-width modules; never leave a sliver under 1 ft.
function fillRow(remaining, kind, prefs, mk) {
  const out = []; let r = r2(remaining);
  while (r >= 1) {
    const w = prefs.find((p) => p <= r + 1e-9 && (r2(r - p) === 0 || r2(r - p) >= 1));
    if (w === undefined) { out.push(mk(kind, r)); r = 0; break; }
    out.push(mk(kind, w)); r = r2(r - w);
  }
  if (r > 0) {
    const last = out[out.length - 1];
    if (last && last.width + r <= (MODULE_DEFS[kind].maxW || 3)) last.width = r2(last.width + r);
    else out.push(mk(kind === 'base-shutter' ? 'base-filler' : kind, r));
  }
  return out;
}

// input: { runs (from planRuns), ceilingFt, brief:{drawers,baskets,profileShutters,loft,cutlery,fridge}, config }
export function autoLayoutKitchen(input, newId) {
  const cfg = { ...KITCHEN_DEFAULTS, ...(input.config || {}) };
  const brief = input.brief || {};
  const ceiling = input.ceilingFt || 10;
  let n = 0; const id = newId || (() => 'm' + (++n));
  const top = upperTop();
  const loftHeight = ceiling - top - cfg.loftH < 0.5 ? r2(ceiling - top) : cfg.loftH;     // never leave a thin slot above the loft
  const heightOf = { base: cfg.baseH, upper: cfg.upperH, loft: loftHeight };
  const mk = (kind, width, extra) => {
    const d = MODULE_DEFS[kind];
    return { id: id(), kind, width: r2(width), height: heightOf[d.row], depth: ROW_GEOMETRY[d.row].depth, minWidth: d.minW, maxWidth: d.maxW, ...(extra || {}) };
  };
  const runs = input.runs.map((r) => ({ ...r, rows: { base: [], upper: [], loft: [] }, left: r.netFt, corners: [] }));
  const warnings = [];
  const totalNet = r2(runs.reduce((a, r) => a + r.netFt, 0));

  runs.forEach((run) => {                                    // corner units belong to the MAIN run, at the end(s) that touch the corner
    if (run.role !== 'main' || !run.cornerEnd) return;
    const count = run.cornerEnd === 'both' ? 2 : 1;
    for (let i = 0; i < count; i++) { run.corners.push(mk('base-corner', cfg.cornerW)); run.left = r2(run.left - cfg.cornerW); }
    if (run.left < 0) warnings.push('Main run is too short for its corner unit(s)');
  });

  const drawers = brief.drawers !== undefined ? brief.drawers : Math.max(2, Math.round(totalNet / cfg.drawerEveryFt));
  const units = Math.ceil(drawers / 3); const per = units ? Math.floor(drawers / units) : 0; const extra = units ? drawers % units : 0;
  const required = [{ kind: 'base-sink' }, { kind: 'base-hob' }];
  for (let i = 0; i < units; i++) required.push({ kind: 'base-drawer', extra: { parts: { drawers: per + (i < extra ? 1 : 0), cutlery: i === 0 && brief.cutlery !== false } } });
  const baskets = brief.baskets !== undefined ? brief.baskets : 2;
  if (baskets > 0) required.push({ kind: 'base-basket', extra: { parts: { baskets } } });
  if (brief.fridge) required.push({ kind: 'base-fridge' });

  const placed = new Map(runs.map((r) => [r.id, []]));
  for (const req of required) {                              // first-fit, main run first
    const m = mk(req.kind, MODULE_DEFS[req.kind].w, req.extra);
    const run = runs.find((r) => r.left + 1e-9 >= m.width);
    if (!run) { warnings.push('Could not place ' + req.kind + ': runs are too short'); continue; }
    run.left = r2(run.left - m.width); placed.get(run.id).push(m);
  }
  const loftOn = brief.loft !== false && ceiling >= cfg.loftMinCeilingFt && loftHeight >= 1;
  runs.forEach((run, i) => {
    const rest = [...placed.get(run.id), ...fillRow(run.left, 'base-shutter', [2.5, 2, 1.5, 1], mk)];
    const c = run.corners;
    run.rows.base = !c.length ? rest : run.cornerEnd === 'start' ? [c[0], ...rest] : run.cornerEnd === 'end' ? [...rest, c[0]] : [c[0], ...rest, c[1]];   // only the MAIN run owns corner units
    if (run.role === 'island') { delete run.left; delete run.corners; return; }       // islands carry base units only
    const wantGlass = i === 0 && (brief.profileShutters === undefined ? 2 : brief.profileShutters) > 0;
    const glass = wantGlass ? [mk('upper-glass', 2, { parts: { doors: 2 } })] : [];
    run.rows.upper = [...glass, ...fillRow(r2(run.netFt - (glass.length ? 2 : 0)), 'upper-shutter', [2.5, 2, 1.5, 1], mk)];
    if (loftOn) run.rows.loft = fillRow(run.netFt, 'loft-shutter', [3, 2.5, 2, 1.5, 1], mk);
    delete run.left; delete run.corners;
  });
  return { runs, warnings, totalNet };
}

const sum = (a) => r2(a.reduce((x, y) => x + y, 0));
export function billKitchen(layoutResult, config) {
  const cfg = { ...KITCHEN_DEFAULTS, ...(config || {}) };
  const all = (row) => layoutResult.runs.flatMap((r) => r.rows[row] || []);
  const billedBase = all('base').filter((m) => !(MODULE_DEFS[m.kind] && MODULE_DEFS[m.kind].billed === false));
  const area = (mods) => sum(mods.map((m) => m.width * m.height));
  const expr = (mods) => {                                   // readable Excel-style expression: widths grouped by height
    const byH = new Map();
    mods.forEach((m) => byH.set(m.height, r2((byH.get(m.height) || 0) + m.width)));
    return [...byH.entries()].map(([h, w]) => w + '*' + h).join('+');
  };
  const shutter = area(billedBase); const topArea = area(all('upper')); const loft = area(all('loft'));
  const drawers = billedBase.reduce((a, m) => a + ((m.parts && m.parts.drawers) || 0), 0);
  return {
    shutter: { unit: 'sqft', qty: shutter, expr: expr(billedBase) },
    topCabinet: { unit: 'sqft', qty: topArea, expr: expr(all('upper')) },
    loft: { unit: 'sqft', qty: loft, expr: expr(all('loft')) },
    carcass: { unit: 'sqft', qty: Math.round((shutter + topArea) * cfg.carcassFactor) },
    matrixbox: { unit: 'nos', qty: drawers },
    matrixboxGallery: { unit: 'nos', qty: Math.round(drawers * cfg.gallerySetsPerDrawer) },
    cutleryTray: { unit: 'nos', qty: billedBase.filter((m) => m.parts && m.parts.cutlery).length },
    basket: { unit: 'nos', qty: billedBase.reduce((a, m) => a + ((m.parts && m.parts.baskets) || 0), 0) },
    profileShutter: { unit: 'nos', qty: all('upper').reduce((a, m) => a + (m.kind === 'upper-glass' ? (m.parts && m.parts.doors) || 0 : 0), 0) },
  };
}
