// src/design/designActions.js — Room design mutations that keep runs, walls, and billing lines strictly in sync (§8, §9).
import { r2 } from '../core/measure.js';
import {
  resizeBoundary,
  resizeModule,
  splitModule,
  mergeModules,
  removeToGap,
  fitRowToLength,
  moveModule,
  insertModule,
  rowTotal,
} from '../core/rowOps.js';
import { planRuns, resolveLayout } from '../core/runs.js';
import { ROW_GEOMETRY, upperTop } from '../core/rows.js';
import { validateRoom } from '../core/validate.js';
import { autoLayoutKitchen } from '../core/kitchen.js';
import { autoLayoutGenericRoom } from '../core/roomEngines.js';
import { syncCivilDesignLines } from '../core/civilCalc.js';
import { getModuleDef, createModuleFromKind, ROW_DEFAULTS } from '../core/moduleCatalog.js';
import { buildKitchenBriefForStyle } from '../core/constraints.js';
import { syncDesignLines } from '../core/billingBridge.js';
import { uid, makeDim, createDefaultWalls } from '../data/factories.js';
import { toPlainRoom, formatKitchenToast } from './geometryAdapter.js';

function syncRoom(room, env = {}) {
  const nextItems = syncDesignLines(room, env.catalog || [], {
    tier: env.tier || 'premium',
    specOptions: env.specOptions || {},
    catalogMapping: env.catalogMapping || {},
    config: env.designRules || {},
    propertyStatus: env.propertyStatus || 'new',
  });
  return { ...room, items: nextItems };
}

export function defaultRunLengthsForLayout(layout, room) {
  const plain = toPlainRoom(room);
  const plan = planRuns({
    widthFt: plain.widthFt,
    lengthFt: plain.lengthFt,
    layout: layout || 'L',
    walls: plain.walls,
  });
  return plan.runs.map((r) => r.lengthFt);
}

export function generateKitchenForRoom(room, env = {}, overrides = {}) {
  const plain = toPlainRoom(room);
  const style = overrides.style || room.style || 'balanced';
  const ceilingFt = plain.ceilingFt;
  const userLayout = overrides.layout !== undefined ? overrides.layout : room.layout;
  const resolved = resolveLayout({
    userLayout: overrides.layoutSource === 'plan' || overrides.layoutSource === 'auto' ? undefined : userLayout,
    aiGuess: overrides.aiGuess || room.layoutSuggested,
    aiConfidence: overrides.aiConfidence || room.layoutSuggestedConfidence,
    widthFt: plain.widthFt,
    lengthFt: plain.lengthFt,
  });

  const allowed = overrides.allowedWalls !== undefined ? overrides.allowedWalls : room.allowedWalls;
  const preferredMain = overrides.preferredMain !== undefined ? overrides.preferredMain : room.preferredMain;
  const depth = ROW_GEOMETRY.base.depth;

  const plan = planRuns({
    widthFt: plain.widthFt,
    lengthFt: plain.lengthFt,
    layout: resolved.layout,
    walls: plain.walls,
    allowed: Array.isArray(allowed) && allowed.length ? allowed : undefined,
    preferredMain: preferredMain || undefined,
    depth,
  });

  const totalNet = r2(plan.runs.reduce((a, r) => a + r.netFt, 0));
  const styledBrief = buildKitchenBriefForStyle(
    style,
    totalNet,
    { ...(room.options || {}), ...(overrides.brief || {}) },
    env.designRules?.drawerEveryFt ?? 3
  );

  const res = autoLayoutKitchen(
    {
      runs: plan.runs,
      ceilingFt,
      brief: styledBrief,
      config: env.designRules || {},
    },
    () => uid('mod')
  );

  const loftElev = upperTop();
  const runs = res.runs.map((r) => {
    const enrichRow = (rowName, mods) =>
      (mods || []).map((m) => {
        const def = getModuleDef(m.kind);
        const elevation =
          rowName === 'loft'
            ? loftElev
            : ROW_DEFAULTS[rowName]?.elevation ?? def.elevation ?? 0;
        const rowGeom = ROW_GEOMETRY[rowName] || { depth: def.d };
        return {
          ...m,
          depth: m.depth ?? rowGeom.depth ?? def.d,
          elevation,
          parts: { ...(def.defaultParts || {}), ...(m.parts || {}) },
        };
      });
    return {
      ...r,
      wall: r.side, // keep legacy alias in sync for 2D views until U3/U5
      rows: {
        base: enrichRow('base', r.rows.base),
        upper: enrichRow('upper', r.rows.upper),
        loft: enrichRow('loft', r.rows.loft),
      },
    };
  });

  const candidatePlain = { ...plain, runs };
  const validation = validateRoom(candidatePlain, [], { minAisle: 3.5 });
  const planErrors = (plan.issues || []).filter((i) => i.severity === 'error');
  const planWarnings = (plan.issues || []).filter((i) => i.severity === 'warn');
  const allErrors = [...planErrors, ...validation.errors];
  const allWarnings = [
    ...planWarnings,
    ...validation.warnings,
    ...(res.warnings || []).map((msg) => ({ severity: 'warn', code: 'LAYOUT_WARN', message: msg })),
  ];
  const allIssues = [...allErrors, ...allWarnings];

  if (allErrors.length > 0 && !overrides.allowInvalid) {
    return {
      ok: false,
      room,
      errors: allErrors,
      warnings: allWarnings.map((w) => w.message),
      issues: allIssues,
      validation: { ok: false, errors: allErrors, warnings: allWarnings, issues: allIssues },
      toastText: '',
    };
  }

  const nextSpec =
    style === 'budget' && room.spec?.shutter
      ? { ...room.spec, shutter: 'Laminate' }
      : style === 'premium' && room.spec?.shutter === 'Laminate'
      ? { ...room.spec, shutter: 'High Gloss Laminate' }
      : room.spec;

  const updated = {
    ...room,
    layout: plan.layout,
    layoutSource: overrides.layoutSource || resolved.source,
    style,
    spec: nextSpec,
    runs,
    aisleFt: plan.aisle ?? null,
    allowedWalls: allowed ?? room.allowedWalls ?? null,
    preferredMain: preferredMain ?? room.preferredMain ?? null,
    needsRegenerate: false,
    options: { ...(room.options || {}), hasManualEdits: false },
  };

  return {
    ok: true,
    room: syncRoom(updated, env),
    errors: [],
    warnings: allWarnings.map((w) => w.message),
    issues: allIssues,
    validation: { ok: true, errors: [], warnings: allWarnings, issues: allIssues },
    toastText: formatKitchenToast(plan.layout, runs, plan.aisle ?? null, env.displayUnit || 'ftin'),
  };
}

export function generateDesignForRoom(room, env = {}, overrides = {}, project = null) {
  if (!room) return { room, warnings: [] };
  if (room.type === 'kitchen') {
    return generateKitchenForRoom(room, env, overrides);
  }
  if (room.type === 'civil') {
    const nextRoom = {
      ...room,
      options: { ...(room.options || {}), ...(overrides.options || {}) },
    };
    const items = syncCivilDesignLines(project || { rooms: [nextRoom] }, nextRoom, env.catalog || [], {
      tier: env.tier || 'premium',
      catalogMapping: env.catalogMapping || {},
      config: env.designRules || {},
    });
    return { room: { ...nextRoom, items }, warnings: [] };
  }
  if (room.type === 'gifts') {
    const freeCatalog = (env.catalog || []).filter((c) => c.rate === 0 && (c.rooms || []).includes('gifts'));
    const existingIds = new Set((room.items || []).map((i) => i.catalogId));
    const additions = freeCatalog
      .filter((c) => !existingIds.has(c.id))
      .map((c) => ({
        id: uid('ln'),
        lineKey: `design:${c.groupKey || c.id}`,
        source: 'manual',
        catalogId: c.id,
        title: c.title,
        description: c.description || '',
        unit: c.unit || 'lumpsum',
        dims: { length: 0, height: 1, depth: 0 },
        nos: 1,
        rate: 0,
        baseRate: 0,
        costRate: 0,
        discount: 0,
        isOptional: false,
        isFreeGift: true,
        includeInTotal: true,
      }));
    return { room: { ...room, items: [...(room.items || []), ...additions] }, warnings: [] };
  }

  const layout = overrides.layout || room.layout || 'straight';
  const style = overrides.style || room.style || 'balanced';
  const mergedOptions = { ...(room.options || {}), ...(overrides.options || {}) };
  const targetRoom = { ...room, layout, style, options: mergedOptions };
  const res = autoLayoutGenericRoom(targetRoom, { layout, options: mergedOptions, config: env.designRules || {} }, () => uid('mod'));
  const plainCandidate = toPlainRoom({ ...targetRoom, runs: res.runs });
  const validation = validateRoom(plainCandidate, res.fixtures || []);
  const updated = {
    ...targetRoom,
    runs: res.runs,
    wallSummary: res.wallSummary || '',
    fixtures: res.fixtures || [],
    needsRegenerate: false,
    options: { ...mergedOptions, hasManualEdits: false },
  };
  return {
    ok: validation.ok,
    room: syncRoom(updated, env),
    errors: validation.errors,
    warnings: [...(res.warnings || []), ...validation.warnings.map((w) => w.message)],
    validation,
    toastText: res.wallSummary || '',
  };
}

function mapRunRow(room, runId, rowName, rowFn, env) {
  const runs = (room.runs || []).map((r) => {
    if (r.id !== runId) return r;
    const curRow = r.rows?.[rowName] || [];
    const nextRow = rowFn(curRow, r);
    return { ...r, rows: { ...r.rows, [rowName]: nextRow } };
  });
  return syncRoom(
    { ...room, runs, options: { ...(room.options || {}), hasManualEdits: true } },
    env
  );
}

export function updateRoomModule(room, runId, rowName, moduleId, patch, env) {
  return mapRunRow(
    room,
    runId,
    rowName,
    (row) => {
      const idx = row.findIndex((m) => m.id === moduleId);
      if (idx === -1) return row;
      const cur = row[idx];
      const next = typeof patch === 'function' ? patch(cur) : { ...cur, ...patch };
      return row.map((m, i) => (i === idx ? next : m));
    },
    env
  );
}

export function resizeRoomBoundary(room, runId, rowName, boundaryIdx, deltaFt, env) {
  return mapRunRow(
    room,
    runId,
    rowName,
    (row) => resizeBoundary(row, boundaryIdx, deltaFt, 0.25),
    env
  );
}

export function splitRoomModule(room, runId, rowName, moduleId, env) {
  const newId = uid('mod');
  const next = mapRunRow(
    room,
    runId,
    rowName,
    (row) => {
      const idx = row.findIndex((m) => m.id === moduleId);
      if (idx === -1) return row;
      return splitModule(row, idx, newId, 0.5, 0.25);
    },
    env
  );
  return { room: next, newId };
}

export function mergeRoomModuleNext(room, runId, rowName, moduleId, env) {
  return mapRunRow(
    room,
    runId,
    rowName,
    (row) => {
      const idx = row.findIndex((m) => m.id === moduleId);
      if (idx === -1 || idx >= row.length - 1) return row;
      return mergeModules(row, idx);
    },
    env
  );
}

export function clearRoomModuleToGap(room, runId, rowName, moduleId, env) {
  return mapRunRow(
    room,
    runId,
    rowName,
    (row) => {
      const idx = row.findIndex((m) => m.id === moduleId);
      if (idx === -1) return row;
      return removeToGap(row, idx, uid('gap'));
    },
    env
  );
}

export function duplicateRoomModule(room, runId, rowName, moduleId, env) {
  const newId = uid('mod');
  const next = mapRunRow(
    room,
    runId,
    rowName,
    (row) => {
      const idx = row.findIndex((m) => m.id === moduleId);
      if (idx === -1) return row;
      const copy = { ...structuredClone(row[idx]), id: newId, locked: false };
      return insertModule(row, copy, idx + 1, uid('gap'));
    },
    env
  );
  return { room: next, newId };
}

export function deleteRoomModule(room, runId, rowName, moduleId, env) {
  return clearRoomModuleToGap(room, runId, rowName, moduleId, env);
}

export function applySizeToSimilar(room, sourceMod, env) {
  const runs = (room.runs || []).map((r) => {
    const nextRows = {};
    for (const [rName, mods] of Object.entries(r.rows || {})) {
      nextRows[rName] = (mods || []).map((m) =>
        m.kind === sourceMod.kind && !m.locked
          ? { ...m, width: sourceMod.width, height: sourceMod.height, depth: sourceMod.depth }
          : m
      );
    }
    return { ...r, rows: nextRows };
  });
  return syncRoom(
    { ...room, runs, options: { ...(room.options || {}), hasManualEdits: true } },
    env
  );
}

export function resetModuleToDefault(room, runId, rowName, moduleId, env) {
  return updateRoomModule(
    room,
    runId,
    rowName,
    moduleId,
    (m) => {
      const def = getModuleDef(m.kind);
      return { ...m, width: def.w, height: def.h, depth: def.d };
    },
    env
  );
}

export function addPaletteModuleToRun(room, runId, kind, { atIndex, replaceGapId } = {}, env) {
  const def = getModuleDef(kind);
  const rowName = def.row || 'base';
  const ceiling = Number(room.ceilingFt?.v ?? 10) || 10;
  const mod = createModuleFromKind(
    kind,
    {
      elevation:
        rowName === 'loft'
          ? r2(Math.max(0, ceiling - def.h))
          : ROW_DEFAULTS[rowName]?.elevation ?? def.elevation ?? 0,
    },
    () => uid('mod')
  );
  const next = mapRunRow(
    room,
    runId,
    rowName,
    (row) => {
      let targetIdx = atIndex;
      if (replaceGapId) {
        const gIdx = row.findIndex((m) => m.id === replaceGapId && m.kind === 'gap');
        if (gIdx !== -1) targetIdx = gIdx;
      }
      return insertModule(row, mod, targetIdx === undefined ? row.length : targetIdx, uid('gap'));
    },
    env
  );
  return { room: next, module: mod, rowName };
}

export function fillGapWithWidth(room, runId, rowName, gapId, kind, widthFt, env) {
  const def = getModuleDef(kind);
  const mod = createModuleFromKind(kind, { width: widthFt }, () => uid('mod'));
  const next = mapRunRow(
    room,
    runId,
    rowName,
    (row) => {
      const gIdx = row.findIndex((m) => m.id === gapId);
      if (gIdx === -1) return row;
      return insertModule(row, mod, gIdx, uid('gap'));
    },
    env
  );
  return { room: next, module: mod };
}

export function moveRoomModule(room, runId, rowName, fromIdx, toIdx, env) {
  return mapRunRow(room, runId, rowName, (row) => moveModule(row, fromIdx, toIdx), env);
}

export function updateRunLength(room, runId, newLengthFt, env) {
  const nextLen = Math.max(1, r2(newLengthFt));
  const runs = (room.runs || []).map((r) => {
    if (r.id !== runId) return r;
    const deductFt = Number(r.deductFt) || 0;
    const u0 = Number.isFinite(Number(r.u0)) ? Number(r.u0) : deductFt;
    const netFt = Math.max(1, r2(nextLen - deductFt));
    const u1 = r2(u0 + netFt);
    const nextRows = {};
    for (const [rowName, mods] of Object.entries(r.rows || {})) {
      if (!mods.length) {
        nextRows[rowName] = mods;
      } else {
        const { row } = fitRowToLength(mods, netFt, uid('gap'), 0.25);
        nextRows[rowName] = row;
      }
    }
    return { ...r, lengthFt: nextLen, netFt, u0, u1, rows: nextRows };
  });
  return syncRoom({ ...room, runs }, env);
}

export function fixDesignIssue(room, issue, fixAction, env = {}) {
  if (!room || !issue) return { ok: false, room };
  if (fixAction === 'use-straight') {
    return generateDesignForRoom(room, env, { layout: 'straight', layoutSource: 'user' });
  }
  if (fixAction === 'use-L') {
    return generateDesignForRoom(room, env, { layout: 'L', layoutSource: 'user' });
  }
  if (fixAction === 'fit-row' && issue.runId) {
    const run = (room.runs || []).find((r) => r.id === issue.runId);
    if (!run) return { ok: false, room };
    const nextRows = {};
    for (const [rowName, mods] of Object.entries(run.rows || {})) {
      if (!mods.length) nextRows[rowName] = mods;
      else nextRows[rowName] = fitRowToLength(mods, run.netFt, uid('gap'), 0.01).row;
    }
    const nextRuns = room.runs.map((r) => (r.id === run.id ? { ...r, rows: nextRows } : r));
    return { ok: true, room: syncRoom({ ...room, runs: nextRuns }, env), warnings: [] };
  }
  // Default: regenerate
  return generateDesignForRoom(room, env, {});
}

export function resolveRunRowOverflow(room, runId, rowName, action, env) {
  const run = (room.runs || []).find((r) => r.id === runId);
  if (!run) return room;
  const mods = run.rows?.[rowName] || [];
  const excess = r2(rowTotal(mods) - run.netFt);
  if (excess <= 0) return room;

  if (action === 'shrink') {
    return mapRunRow(
      room,
      runId,
      rowName,
      (row) => fitRowToLength(row, run.netFt, uid('gap'), 0.01).row,
      env
    );
  }
  if (action === 'extend') {
    return updateRunLength(room, runId, r2(run.lengthFt + excess), env);
  }
  return room;
}

export function updateRoomWall(room, side, updater, env) {
  const walls = (room.walls?.length ? room.walls : createDefaultWalls(room.widthFt?.v || 10, room.lengthFt?.v || 12)).map(
    (w) => (w.side === side ? (typeof updater === 'function' ? updater(w) : { ...w, ...updater }) : w)
  );
  return syncRoom({ ...room, walls }, env);
}

export function rescaleRectangularRoom(room, { widthFt, lengthFt, ceilingFt }, env) {
  const nextW = widthFt !== undefined ? makeDim(widthFt, 'typed', true) : room.widthFt;
  const nextL = lengthFt !== undefined ? makeDim(lengthFt, 'typed', true) : room.lengthFt;
  const nextC = ceilingFt !== undefined ? makeDim(ceilingFt, 'typed', true) : room.ceilingFt;
  const existingWalls = room.walls?.length
    ? room.walls
    : createDefaultWalls(nextW.v, nextL.v);
  const walls = existingWalls.map((w) => {
    if (w.side === 'N' || w.side === 'S') return { ...w, lengthFt: nextW };
    return { ...w, lengthFt: nextL };
  });
  return syncRoom({ ...room, widthFt: nextW, lengthFt: nextL, ceilingFt: nextC, walls }, env);
}

export function nudgeModuleWidth(room, runId, rowName, moduleId, deltaFt, env) {
  return mapRunRow(
    room,
    runId,
    rowName,
    (row) => {
      const idx = row.findIndex((m) => m.id === moduleId);
      if (idx === -1) return row;
      return resizeModule(row, idx, r2(row[idx].width + deltaFt), 'neighbor', 0.25);
    },
    env
  );
}
