// src/core/validate.js — turns a design into world boxes and CHECKS IT. PURE. Never show a design that has errors.
import { r2 } from './measure.js';
import { boxOnFrame, oppositeSide } from './frames.js';
import { frameForRun } from './runs.js';
import { rowBox, ROW_GEOMETRY } from './rows.js';

const EPS = 0.02;

// Rows are stored in PHYSICAL order along the wall (start -> end of the wall's u axis). No mirroring anywhere.
export function placeRows(run) {
  const out = {};
  for (const [rowName, row] of Object.entries(run.rows || {})) {
    let u = run.u0;
    out[rowName] = row.map((m) => { const p = { ...m, u0: r2(u), u1: r2(u + m.width) }; u = r2(u + m.width); return p; });
  }
  return out;
}

// room: { widthFt, lengthFt, ceilingFt, walls:{N:{openings:[{kind,offsetFt,widthFt,sillFt}]}}, runs:[{id,side,u0,u1,rows}] } (plain numbers, not Dim objects)
export function worldBoxes(room, geom = ROW_GEOMETRY) {
  const out = [];
  for (const run of room.runs || []) {
    const frame = frameForRun(run, room.widthFt, room.lengthFt);
    for (const [rowName, mods] of Object.entries(placeRows(run))) {
      for (const m of mods) {
        if (m.kind === 'gap') continue;
        const rb = rowBox(rowName, m, geom);
        out.push({ moduleId: m.id, runId: run.id, side: run.side, row: rowName, kind: m.kind, u0: m.u0, u1: m.u1, depth: rb.depth, ...boxOnFrame(frame, m.u0, m.width, rb.depth, rb.y0, rb.height) });
      }
    }
  }
  return out;
}

const overlap = (a, b, ax) => Math.min(a.max[ax], b.max[ax]) - Math.max(a.min[ax], b.min[ax]);

// Returns { ok, errors[], warnings[] }. Each issue: { severity, code, message, runId?, moduleId? }.
export function validateRoom(room, fixtures = [], opts = {}) {
  const issues = [];
  const add = (severity, code, message, extra) => issues.push({ severity, code, message, ...(extra || {}) });
  const W = room.widthFt; const L = room.lengthFt; const H = room.ceilingFt || 10;
  const minAisle = opts.minAisle === undefined ? 3.5 : opts.minAisle;
  const boxes = worldBoxes(room);

  for (const run of room.runs || []) {
    for (const [rowName, mods] of Object.entries(placeRows(run))) {
      if (!mods.length) continue;
      const end = mods[mods.length - 1].u1;
      if (Math.abs(end - run.u1) > EPS) add('error', 'ROW_LENGTH', rowName + ' row covers up to ' + end + ' ft but the run ends at ' + run.u1 + ' ft', { runId: run.id });
    }
  }
  for (const b of boxes) {
    if (b.min.x < -EPS || b.max.x > W + EPS || b.min.z < -EPS || b.max.z > L + EPS) add('error', 'OUT_OF_ROOM', b.kind + ' on wall ' + b.side + ' sticks out of the room', { moduleId: b.moduleId, runId: b.runId });
    if (b.max.y > H + EPS) add('warn', 'TOO_TALL', b.kind + ' is taller than the ceiling', { moduleId: b.moduleId, runId: b.runId });
  }
  const all = [...boxes, ...fixtures.map((f, i) => ({ moduleId: f.id || 'fixture' + i, runId: 'fixture', kind: f.kind || 'fixture', ...f }))];
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i]; const b = all[j];
    if (overlap(a, b, 'x') > EPS && overlap(a, b, 'y') > EPS && overlap(a, b, 'z') > EPS) add('error', 'COLLISION', a.kind + ' and ' + b.kind + ' overlap', { moduleId: a.moduleId });
  }
  const sides = new Map((room.runs || []).map((r) => [r.side, r]));
  for (const run of room.runs || []) {
    const other = sides.get(oppositeSide(run.side));
    if (!other || run.side > other.side) continue;
    const baseDepth = (r) => Math.max(0, ...boxes.filter((b) => b.runId === r.id && b.row === 'base').map((b) => b.depth));
    const aisle = r2((run.side === 'N' || run.side === 'S' ? L : W) - baseDepth(run) - baseDepth(other));
    if (aisle < 2.5) add('error', 'AISLE_BLOCKED', 'Only ' + aisle + ' ft between the two counters', { runId: run.id });
    else if (aisle < minAisle) add('warn', 'AISLE_NARROW', 'Aisle is ' + aisle + ' ft (comfortable is ' + minAisle + ' ft or more)', { runId: run.id });
  }
  for (const b of boxes) {
    const ops = (room.walls && room.walls[b.side] && room.walls[b.side].openings) || [];
    for (const o of ops) {
      const o0 = o.offsetFt; const o1 = o.offsetFt + o.widthFt;
      const hit = Math.min(b.u1, o1) - Math.max(b.u0, o0) > EPS;
      if (!hit) continue;
      if (['door', 'arch', 'balcony-door'].includes(o.kind) && b.row !== 'loft' && b.row !== 'wloft' && b.min.y < 6.5) add('warn', 'BLOCKS_DOOR', b.kind + ' stands in front of a door', { moduleId: b.moduleId });
      if (o.kind === 'window' && (b.row === 'upper' || b.row === 'loft') && b.max.y > (o.sillFt || 3)) add('warn', 'COVERS_WINDOW', b.kind + ' covers a window', { moduleId: b.moduleId });
    }
  }
  const errors = issues.filter((i) => i.severity === 'error');
  return { ok: errors.length === 0, errors, warnings: issues.filter((i) => i.severity === 'warn'), issues };
}
