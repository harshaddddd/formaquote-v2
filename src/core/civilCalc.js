// src/core/civilCalc.js — Whole-house Civil, False Ceiling, Light Points, and Painting calculations (§9.5). PURE.
import { r2 } from './measure.js';
import { DEFAULT_DESIGN_RULES } from '../data/seeds.js';
import { resolveCatalogForLogical } from './billingBridge.js';
import { createLine } from '../data/factories.js';

export function computeCivilMetrics(project, civilRoom = {}, config = {}) {
  const cfg = { ...DEFAULT_DESIGN_RULES, ...(config || {}) };
  const includeMap = civilRoom.options?.falseCeilingInclude || {};
  const realRooms = (project?.rooms || []).filter(
    (r) => r.type !== 'civil' && r.type !== 'gifts' && !r.isAlternative
  );

  const rows = realRooms.map((r) => {
    const w = Number(r.widthFt?.v ?? 0) || 0;
    const l = Number(r.lengthFt?.v ?? 0) || 0;
    const ceil = Number(r.ceilingFt?.v ?? 10) || 10;
    const area = r2(w * l);
    const perimeter = r2(2 * (w + l));
    const openingsArea = (r.walls || []).reduce(
      (sum, wall) =>
        sum +
        (wall.openings || []).reduce(
          (a, op) => a + (Number(op.widthFt?.v ?? 0) || 0) * (Number(op.heightFt?.v ?? 0) || 0),
          0
        ),
      0
    );
    const wallArea = r2(Math.max(0, perimeter * ceil - openingsArea));
    const defaultInc = r.type !== 'bathroom' && r.type !== 'balcony';
    const includeFalseCeiling =
      includeMap[r.id] !== undefined ? Boolean(includeMap[r.id]) : defaultInc;

    return {
      roomId: r.id,
      name: r.name,
      type: r.type,
      widthFt: w,
      lengthFt: l,
      area,
      perimeter,
      wallArea,
      includeFalseCeiling,
    };
  });

  const computedFalseCeiling = r2(
    rows.filter((r) => r.includeFalseCeiling).reduce((a, r) => a + r.area, 0)
  );
  const overrideFC = civilRoom.options?.falseCeilingOverride;
  const falseCeilingSqft =
    overrideFC !== null && overrideFC !== undefined && Number.isFinite(Number(overrideFC))
      ? r2(Math.max(0, Number(overrideFC)))
      : computedFalseCeiling;

  const computedLightPoints = Math.round(falseCeilingSqft * (cfg.lightPointsPerSqft ?? 0.105));
  const overrideLP = civilRoom.options?.lightPointsOverride;
  const lightPoints =
    overrideLP !== null && overrideLP !== undefined && Number.isFinite(Number(overrideLP))
      ? Math.max(0, Math.round(Number(overrideLP)))
      : computedLightPoints;

  const totalPaintSqft = r2(rows.reduce((a, r) => a + r.wallArea + r.area, 0));

  return {
    rows,
    computedFalseCeiling,
    falseCeilingSqft,
    computedLightPoints,
    lightPoints,
    totalPaintSqft,
  };
}

export function syncCivilDesignLines(project, civilRoom, catalog = [], opts = {}) {
  const metrics = computeCivilMetrics(project, civilRoom, opts.config);
  const scope = project?.brief?.scope || 'turnkey';
  const isTurnkey = scope === 'turnkey';
  const tier = opts.tier || 'premium';
  const catalogMapping = opts.catalogMapping || {};

  const existingByKey = new Map();
  const manualLines = [];
  for (const it of civilRoom.items || []) {
    if (it.source === 'design' && it.lineKey) existingByKey.set(it.lineKey, it);
    else manualLines.push(it);
  }

  const desired = [];
  if (metrics.falseCeilingSqft > 0) {
    desired.push({
      logical: 'falseCeiling',
      unit: 'sqft',
      qty: metrics.falseCeilingSqft,
      title: 'False ceiling, full home',
      isOptional: !isTurnkey,
      status: isTurnkey ? 'default' : 'optional',
    });
  }
  if (metrics.lightPoints > 0) {
    desired.push({
      logical: 'lightPoint',
      unit: 'nos',
      qty: metrics.lightPoints,
      title: 'Light point',
      isOptional: !isTurnkey,
      status: isTurnkey ? 'default' : 'optional',
    });
  }
  desired.push({
    logical: 'painting',
    unit: 'lumpsum',
    qty: 1,
    title: 'Full home painting',
    isOptional: !isTurnkey,
    status: isTurnkey ? 'default' : 'optional',
  });

  const nextDesign = desired.map((d) => {
    const lineKey = `design:${d.logical}`;
    const prev = existingByKey.get(lineKey);
    const cat = resolveCatalogForLogical(d.logical, catalog, tier, catalogMapping);
    const unit = cat?.unit || d.unit;
    const isArea = unit === 'sqft';
    const qtyVal = d.logical === 'painting' && isArea ? metrics.totalPaintSqft : d.qty;
    const dims = isArea ? { length: qtyVal, height: 1, depth: 0 } : { length: 0, height: 1, depth: 0 };
    const nos = isArea ? 1 : qtyVal;
    const baseRate = cat ? Number(cat.rate) || 0 : 0;

    if (prev) {
      return {
        ...prev,
        unit,
        dims,
        nos,
        sizeExpr: isArea ? String(qtyVal) : '',
        rate: prev.rateOverridden ? prev.rate : baseRate,
        baseRate,
      };
    }
    return createLine({
      lineKey,
      source: 'design',
      logical: d.logical,
      catalogId: cat ? cat.id : null,
      status: d.status,
      title: cat ? cat.title : d.title,
      description: cat?.description || '',
      unit,
      dims,
      sizeExpr: isArea ? String(qtyVal) : '',
      nos,
      rate: baseRate,
      baseRate,
      isOptional: d.isOptional,
    });
  });

  return [...nextDesign, ...manualLines];
}
