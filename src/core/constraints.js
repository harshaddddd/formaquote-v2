// src/core/constraints.js — Live design constraint evaluation & style presets (§6.4, §9.1). PURE.
import { r2, formatLength } from './measure.js';
import { offsets, rowTotal } from './rowOps.js';
import { getModuleDef, ROW_DEFAULTS } from './moduleCatalog.js';

export function getModuleElevation(mod, rowName, ceilingFt = 10) {
  if (Number.isFinite(mod.elevation)) return mod.elevation;
  if (rowName === 'loft') return r2(Math.max(0, ceilingFt - (mod.height || 2)));
  if (rowName === 'wloft') return 7.0;
  return ROW_DEFAULTS[rowName]?.elevation ?? getModuleDef(mod.kind)?.elevation ?? 0;
}

export function evaluateRunConstraints(run, room = {}, wall = null, mode = 'ftin') {
  const issues = [];
  const ceiling = Number(room.ceilingFt?.v ?? room.ceilingFt ?? 10) || 10;
  const netFt = Number(run.netFt) || 0;
  const openings = wall?.openings || [];

  for (const [rowName, mods] of Object.entries(run.rows || {})) {
    if (!Array.isArray(mods) || mods.length === 0) continue;
    const total = rowTotal(mods);
    const diff = r2(total - netFt);
    if (diff > 0.01) {
      issues.push({
        severity: 'decision',
        code: 'row_overflow',
        runId: run.id,
        rowName,
        overflowFt: diff,
        extendToFt: r2((run.lengthFt || netFt) + diff),
        message: `Row "${rowName}" is ${formatLength(diff, mode)} too long`,
      });
    } else if (diff < -0.01) {
      issues.push({
        severity: 'info',
        code: 'row_underflow',
        runId: run.id,
        rowName,
        freeFt: r2(-diff),
        message: `${formatLength(-diff, mode)} free space in "${rowName}"`,
      });
    }

    const posList = offsets(mods);
    mods.forEach((m, idx) => {
      if (m.kind === 'gap') return;
      const def = getModuleDef(m.kind);
      const minW = m.minWidth ?? def.minW ?? 0.5;
      const maxW = m.maxWidth ?? def.maxW ?? 30;
      if (m.width < minW - 1e-6) {
        issues.push({
          severity: 'warn',
          code: 'width_min',
          runId: run.id,
          rowName,
          moduleId: m.id,
          message: `Narrower than usual (min ${formatLength(minW, mode)})`,
        });
      } else if (m.width > maxW + 1e-6) {
        issues.push({
          severity: 'warn',
          code: 'width_max',
          runId: run.id,
          rowName,
          moduleId: m.id,
          message: `Wider than usual (max ${formatLength(maxW, mode)})`,
        });
      }

      const elev = getModuleElevation(m, rowName, ceiling);
      const top = r2(elev + (m.height || def.h || 2.5));
      if (top > ceiling + 0.01) {
        issues.push({
          severity: 'warn',
          code: 'ceiling_clash',
          runId: run.id,
          rowName,
          moduleId: m.id,
          suggestedHeight: r2(Math.max(0.5, ceiling - elev)),
          message: `Top (${formatLength(top, mode)}) exceeds ceiling (${formatLength(ceiling, mode)})`,
        });
      }

      // Check clash against wall openings (shifted by corner deduction on return runs)
      const modStart = r2(posList[idx].start + (run.deductFt || 0));
      const modEnd = r2(posList[idx].end + (run.deductFt || 0));
      for (const op of openings) {
        const opStart = Number(op.offsetFt?.v ?? op.offsetFt ?? 0);
        const opEnd = r2(opStart + (Number(op.widthFt?.v ?? op.widthFt ?? 3)));
        const opSill = Number(op.sillFt ?? (op.kind === 'window' ? 3 : 0));
        const opTop = r2(opSill + (Number(op.heightFt?.v ?? op.heightFt ?? (op.kind === 'window' ? 4 : 7))));
        const xOverlap = modStart < opEnd - 0.01 && modEnd > opStart + 0.01;
        const yOverlap = elev < opTop - 0.01 && top > opSill + 0.01;
        if (xOverlap && yOverlap) {
          issues.push({
            severity: 'warn',
            code: 'opening_clash',
            runId: run.id,
            rowName,
            moduleId: m.id,
            openingId: op.id,
            message: `Overlaps ${op.kind} on wall ${run.wall || ''}`,
          });
        }
      }
    });
  }

  return issues;
}

// Style presets (§9.1): Budget = 80% drawers, no glass, no baskets, Laminate;
// Balanced = defaults; Premium = 120% drawers, 2 profile shutters, 2 baskets, High Gloss/Acrylic.
export function buildKitchenBriefForStyle(style, totalNetFt, baseBrief = {}, drawerEveryFt = 3) {
  const defaultDrawers = Math.max(2, Math.round((totalNetFt || 12) / drawerEveryFt));
  if (style === 'budget') {
    return {
      ...baseBrief,
      drawers: Math.max(2, Math.round(defaultDrawers * 0.8)),
      profileShutters: 0,
      baskets: 0,
      suggestedShutter: 'Laminate',
    };
  }
  if (style === 'premium') {
    return {
      ...baseBrief,
      drawers: Math.max(3, Math.round(defaultDrawers * 1.2)),
      profileShutters: 2,
      baskets: 2,
      suggestedShutter: 'High Gloss Laminate',
    };
  }
  return {
    ...baseBrief,
    drawers: baseBrief.drawers ?? defaultDrawers,
    profileShutters: baseBrief.profileShutters ?? 2,
    baskets: baseBrief.baskets ?? 2,
    suggestedShutter: 'High Gloss Laminate',
  };
}
