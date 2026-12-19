// src/core/billingBridge.js — Design-to-Billing bridge (billRoom, syncDesignLines, computeModulePriceImpact) (§8.5). PURE.
import { r2 } from './measure.js';
import { roundRupee, computeItemAmount } from './money.js';
import { getModuleDef } from './moduleCatalog.js';
import { LOGICAL_TO_GROUPKEY, DEFAULT_DESIGN_RULES } from '../data/seeds.js';
import { createLine } from '../data/factories.js';

const LOGICAL_TITLES = {
  shutter: 'Front shutter',
  topCabinet: 'Kitchen top cabinet',
  kitchenLoft: 'Kitchen loft cabinet',
  carcass: 'Kitchen carcass frame',
  matrixbox: 'Matrixbox soft-close drawer',
  matrixboxGallery: 'Matrixbox gallery set',
  cutleryTray: 'Cutlery tray drawer',
  basket: 'Wicker basket',
  profileShutter: 'Profile glass shutter',
  pullout: 'Pull-out bottle / spice unit',
  pantry: 'Tall pantry / oven unit',
  hinge: 'Soft-close hinges',
  stoneInstallQuartz: 'Quartz stone installation (stone excluded)',
  stoneInstallGranite: 'Granite stone installation (stone excluded)',
  platformDemolition: 'Old platform demolition',
  plumbing: 'Kitchen plumbing',
  wardrobe: 'Wardrobe',
  wardrobeLoft: 'Wardrobe loft',
  bed: 'Bed',
  headboard: 'Headboard',
  sideTable: 'Side table',
  dresser: 'Dresser unit',
  studyTable: 'Study table',
  shelves: 'Shelves',
  locker: 'Wardrobe locker',
  tvUnit: 'TV unit paneling with down box',
  paneling: 'Wall paneling',
  seating: 'Window seating',
  shoeRack: 'Shoe rack with drawers',
  safetyDoor: 'Safety door',
  hiddenDoor: 'Hidden sliding door',
  crockery: 'Crockery unit',
  crockeryGlassDoor: 'Glass door for crockery unit',
  breakfastCounter: 'Breakfast counter',
  puja: 'Puja unit',
  vanity: 'Bathroom vanity unit',
  balconyStorage: 'Balcony storage',
  balconySeat: 'Balcony seating bench',
};

function buildAreaExpr(entries) {
  const byH = new Map();
  for (const { w, h } of entries) {
    byH.set(h, r2((byH.get(h) || 0) + w));
  }
  return [...byH.entries()].map(([h, w]) => `${w}*${h}`).join('+');
}

function addEntry(map, logical, unit, qty, modId, areaPair = null, meta = {}) {
  if (qty <= 0) return;
  if (!map.has(logical)) {
    map.set(logical, {
      logical,
      unit,
      qty: 0,
      pairs: [],
      contrib: new Set(),
      defaultTitle: LOGICAL_TITLES[logical] || logical,
      status: meta.status || 'client',
      isOptional: Boolean(meta.isOptional),
    });
  }
  const bucket = map.get(logical);
  bucket.qty = r2(bucket.qty + qty);
  if (areaPair) bucket.pairs.push(areaPair);
  if (modId) bucket.contrib.add(modId);
}

export function billRoom(room, opts = {}) {
  const cfg = { ...DEFAULT_DESIGN_RULES, ...(opts.config || {}) };
  const tier = opts.tier || 'premium';
  const propertyStatus = opts.propertyStatus || room.options?.propertyStatus || 'new';
  const stoneChoice = room.options?.countertopStone || (tier === 'premium' ? 'quartz' : 'granite');

  const buckets = new Map();
  const runs = room.runs || [];
  let hasKitchenBase = false;

  for (const run of runs) {
    for (const mods of Object.values(run.rows || {})) {
      for (const m of mods || []) {
        if (!m || m.kind === 'gap') continue;
        const def = getModuleDef(m.kind);
        const bill = def.billing || {};
        const W = Number(m.width) || 0;
        const H = Number(m.height ?? def.h) || 0;
        const D = Number(m.depth ?? def.d) || 0;
        const parts = m.parts || {};

        if (m.kind.startsWith('base-') && m.kind !== 'base-fridge') {
          hasKitchenBase = true;
        }

        if (bill.area) {
          const billH = bill.billingHeight || H;
          addEntry(buckets, bill.area, 'sqft', r2(W * billH), m.id, { w: W, h: billH });
        }
        if (bill.bedArea) {
          addEntry(buckets, bill.bedArea, 'sqft', r2(W * D), m.id, { w: W, h: D });
        }
        if (bill.count) {
          addEntry(buckets, bill.count, bill.count === 'shelves' ? 'lumpsum' : 'nos', 1, m.id);
        }
        if (bill.drawers && Number(parts.drawers) > 0) {
          addEntry(buckets, bill.drawers, 'nos', Number(parts.drawers), m.id);
        }
        if (bill.cutlery && parts.cutlery) {
          addEntry(buckets, bill.cutlery, 'nos', 1, m.id);
        }
        if (bill.baskets && Number(parts.baskets) > 0) {
          addEntry(buckets, bill.baskets, 'nos', Number(parts.baskets), m.id);
        }
        if (bill.doors && Number(parts.doors) > 0) {
          addEntry(buckets, bill.doors, 'nos', Number(parts.doors), m.id);
        }
        if (bill.glassDoors && Number(parts.glassDoors) > 0) {
          addEntry(buckets, bill.glassDoors, 'nos', Number(parts.glassDoors), m.id);
        }
      }
    }
  }

  // Kitchen derived items (§8.5 rule 3)
  if (room.type === 'kitchen' || room.type === 'utility') {
    const shutterBucket = buckets.get('shutter');
    const topBucket = buckets.get('topCabinet');
    const loftBucket = buckets.get('kitchenLoft');
    const mbBucket = buckets.get('matrixbox');

    const shutterQty = shutterBucket ? shutterBucket.qty : 0;
    const topQty = topBucket ? topBucket.qty : 0;
    const loftQty = loftBucket ? loftBucket.qty : 0;

    if (shutterQty + topQty > 0) {
      const carcassQty = Math.round((shutterQty + topQty) * cfg.carcassFactor);
      const contribIds = [
        ...(shutterBucket ? shutterBucket.contrib : []),
        ...(topBucket ? topBucket.contrib : []),
      ];
      addEntry(buckets, 'carcass', 'sqft', carcassQty, null);
      const cb = buckets.get('carcass');
      if (cb) contribIds.forEach((id) => cb.contrib.add(id));
    }

    if (mbBucket && mbBucket.qty > 0) {
      const galleryQty = Math.round(mbBucket.qty * cfg.gallerySetsPerDrawer);
      if (galleryQty > 0) {
        addEntry(buckets, 'matrixboxGallery', 'nos', galleryQty, null);
        const gb = buckets.get('matrixboxGallery');
        if (gb) mbBucket.contrib.forEach((id) => gb.contrib.add(id));
      }
    }

    if (tier !== 'premium' && shutterQty + topQty + loftQty > 0) {
      const hingeQty = Math.ceil((shutterQty + topQty + loftQty) / cfg.hingeSqftPerUnit);
      addEntry(buckets, 'hinge', 'nos', hingeQty, null);
    }

    // Mandatory kitchen default items (§8.4)
    if (room.type === 'kitchen' && hasKitchenBase) {
      const dismissed = new Set(room.options?.dismissedDefaults || []);
      if (cfg.enableStoneDefault && stoneChoice !== 'client' && !dismissed.has('stoneInstall')) {
        const stoneLogical = stoneChoice === 'granite' ? 'stoneInstallGranite' : 'stoneInstallQuartz';
        addEntry(buckets, stoneLogical, 'lumpsum', 1, null, null, { status: 'default' });
      }
      if (
        cfg.enableDemolitionDefault &&
        propertyStatus !== 'new' &&
        !dismissed.has('platformDemolition')
      ) {
        addEntry(buckets, 'platformDemolition', 'lumpsum', 1, null, null, { status: 'default' });
      }
    }
  }

  return [...buckets.values()].map((b) => ({
    logical: b.logical,
    unit: b.unit,
    qty: b.qty,
    expr: b.pairs.length ? buildAreaExpr(b.pairs) : '',
    contrib: [...b.contrib],
    defaultTitle: b.defaultTitle,
    status: b.status,
    isOptional: b.isOptional,
  }));
}

export function resolveCatalogForLogical(logical, catalog = [], tier = 'premium', catalogMapping = {}) {
  const overrideId = catalogMapping?.[`${tier}:${logical}`];
  if (overrideId) {
    const found = catalog.find((c) => c.id === overrideId);
    if (found) return found;
  }
  const groupKey = LOGICAL_TO_GROUPKEY[logical];
  if (!groupKey) return null;
  return (
    catalog.find((c) => c.groupKey === groupKey && c.tier === tier) ||
    catalog.find((c) => c.groupKey === groupKey && c.tier === 'all') ||
    catalog.find((c) => c.groupKey === groupKey) ||
    null
  );
}

function renderSpec(tpl, spec = {}) {
  if (!tpl) return '';
  return String(tpl).replace(/\{(\w+)\}/g, (_, k) => spec[k] || k);
}

function specPct(spec = {}, specOptions = {}) {
  let total = 0;
  for (const [k, label] of Object.entries(spec || {})) {
    const opt = (specOptions?.[k] || []).find((o) => o.label === label);
    if (opt && Number.isFinite(Number(opt.adjustPct))) total += Number(opt.adjustPct);
  }
  return r2(total);
}

export function syncDesignLines(room, catalog = [], opts = {}) {
  const tier = opts.tier || 'premium';
  const specOptions = opts.specOptions || {};
  const catalogMapping = opts.catalogMapping || {};
  const logicalLines = billRoom(room, opts);
  const existingByKey = new Map();
  const manualLines = [];

  for (const item of room.items || []) {
    if (item.source === 'design' && item.lineKey) {
      existingByKey.set(item.lineKey, item);
    } else {
      manualLines.push(item);
    }
  }

  const adjPct = specPct(room.spec, specOptions);
  const nextDesignLines = [];

  for (const entry of logicalLines) {
    if (entry.qty <= 0) continue;
    const lineKey = `design:${entry.logical}`;
    const prev = existingByKey.get(lineKey);
    const cat = resolveCatalogForLogical(entry.logical, catalog, tier, catalogMapping);
    const baseRate = cat ? Number(cat.rate) || 0 : 0;
    const resolvedRate = baseRate > 0 ? roundRupee(baseRate * (1 + adjPct / 100)) : 0;

    const unit = cat?.unit || entry.unit;
    const dims = unit === 'sqft' || unit === 'rft' ? { length: entry.qty, height: 1, depth: 0 } : { length: 0, height: 1, depth: 0 };
    const nos = unit === 'sqft' || unit === 'rft' ? 1 : entry.qty;

    if (prev) {
      nextDesignLines.push({
        ...prev,
        logical: entry.logical,
        catalogId: cat ? cat.id : prev.catalogId,
        contrib: entry.contrib,
        unit,
        dims,
        nos,
        sizeExpr: entry.expr || (unit === 'sqft' ? String(entry.qty) : ''),
        baseRate,
        specAdjustPct: adjPct,
        rate: prev.rateOverridden ? prev.rate : resolvedRate,
        description: prev.descriptionEdited
          ? prev.description
          : cat?.description
          ? renderSpec(cat.description, room.spec)
          : prev.description,
      });
    } else {
      nextDesignLines.push(
        createLine({
          lineKey,
          source: 'design',
          logical: entry.logical,
          catalogId: cat ? cat.id : null,
          status: entry.status || 'client',
          contrib: entry.contrib,
          title: cat ? cat.title : entry.defaultTitle,
          description: cat?.description ? renderSpec(cat.description, room.spec) : '',
          unit,
          dims,
          sizeExpr: entry.expr || (unit === 'sqft' ? String(entry.qty) : ''),
          nos,
          rate: resolvedRate,
          baseRate,
          specAdjustPct: adjPct,
          costRate: cat ? Number(cat.costRate) || 0 : 0,
          isOptional: entry.isOptional,
        })
      );
    }
  }

  return [...nextDesignLines, ...manualLines];
}

// Per-module Price Impact breakdown for the Measure Card (§6.3)
export function computeModulePriceImpact(room, mod, catalog = [], opts = {}) {
  if (!room || !mod || mod.kind === 'gap') return [];
  const def = getModuleDef(mod.kind);
  const bill = def.billing || {};
  const W = Number(mod.width) || 0;
  const H = Number(mod.height ?? def.h) || 0;
  const D = Number(mod.depth ?? def.d) || 0;
  const parts = mod.parts || {};
  const tier = opts.tier || 'premium';
  const catalogMapping = opts.catalogMapping || {};
  const existingLines = room.items || [];

  const rows = [];
  const push = (logical, unit, qty) => {
    if (qty <= 0) return;
    const line = existingLines.find((l) => l.lineKey === `design:${logical}`);
    const cat = resolveCatalogForLogical(logical, catalog, tier, catalogMapping);
    const rate = line ? Number(line.rate) || 0 : cat ? Number(cat.rate) || 0 : 0;
    const amount = computeItemAmount({
      unit,
      dims: unit === 'sqft' ? { length: qty, height: 1 } : {},
      nos: unit === 'sqft' ? 1 : qty,
      rate,
      discount: 0,
    });
    rows.push({
      logical,
      lineId: line?.id || null,
      title: line?.title || cat?.title || LOGICAL_TITLES[logical] || logical,
      unit,
      qty: r2(qty),
      rate,
      amount,
      unpriced: rate <= 0,
    });
  };

  if (bill.area) push(bill.area, 'sqft', r2(W * (bill.billingHeight || H)));
  if (bill.bedArea) push(bill.bedArea, 'sqft', r2(W * D));
  if (bill.count) push(bill.count, bill.count === 'shelves' ? 'lumpsum' : 'nos', 1);
  if (bill.drawers && Number(parts.drawers) > 0) push(bill.drawers, 'nos', Number(parts.drawers));
  if (bill.cutlery && parts.cutlery) push(bill.cutlery, 'nos', 1);
  if (bill.baskets && Number(parts.baskets) > 0) push(bill.baskets, 'nos', Number(parts.baskets));
  if (bill.doors && Number(parts.doors) > 0) push(bill.doors, 'nos', Number(parts.doors));
  if (bill.glassDoors && Number(parts.glassDoors) > 0) push(bill.glassDoors, 'nos', Number(parts.glassDoors));

  return rows;
}
