// src/data/factories.js — Data model factories (§5.2). Call uid() in handlers only, never in render.
import { getRoomType, isWoodworkRoom } from '../core/roomTypes.js';

let uidSeq = 0;

export function uid(prefix = 'id') {
  uidSeq += 1;
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${uidSeq.toString(36)}_${rand}`;
}

/**
 * @param {number} v Length in decimal feet
 * @param {'printed'|'estimated'|'measured'|'typed'} [src]
 * @param {boolean} [verified]
 */
export function makeDim(v, src = 'typed', verified = true) {
  const num = Number.isFinite(Number(v)) ? Number(v) : 0;
  return { v: Math.max(0, num), src, verified: Boolean(verified) };
}

export function createDefaultWalls(widthFt = 10, lengthFt = 12, src = 'typed', verified = true) {
  return [
    { side: 'N', lengthFt: makeDim(widthFt, src, verified), openings: [] },
    { side: 'E', lengthFt: makeDim(lengthFt, src, verified), openings: [] },
    { side: 'S', lengthFt: makeDim(widthFt, src, verified), openings: [] },
    { side: 'W', lengthFt: makeDim(lengthFt, src, verified), openings: [] },
  ];
}

export function createModule(kind, overrides = {}) {
  return {
    id: overrides.id || uid('mod'),
    kind,
    width: overrides.width ?? 2,
    height: overrides.height ?? 2.5,
    depth: overrides.depth ?? 2,
    elevation: overrides.elevation ?? 0,
    parts: overrides.parts ? { ...overrides.parts } : {},
    finish: overrides.finish || '',
    minWidth: overrides.minWidth ?? 1,
    maxWidth: overrides.maxWidth ?? 4,
    locked: Boolean(overrides.locked),
    flex: Boolean(overrides.flex),
    note: overrides.note || '',
  };
}

export function createLine(overrides = {}) {
  return {
    id: overrides.id || uid('ln'),
    lineKey: overrides.lineKey || null,
    source: overrides.source || 'manual',
    logical: overrides.logical || null,
    catalogId: overrides.catalogId || null,
    status: overrides.status || 'client',
    contrib: Array.isArray(overrides.contrib) ? [...overrides.contrib] : [],
    title: overrides.title || '',
    description: overrides.description || '',
    unit: overrides.unit || 'sqft',
    dims: {
      length: overrides.dims?.length ?? 0,
      height: overrides.dims?.height ?? 1,
      depth: overrides.dims?.depth ?? 0,
    },
    sizeExpr: overrides.sizeExpr || '',
    nos: overrides.nos ?? 1,
    rate: overrides.rate ?? 0,
    baseRate: overrides.baseRate ?? overrides.rate ?? 0,
    rateOverridden: Boolean(overrides.rateOverridden),
    specAdjustPct: overrides.specAdjustPct ?? 0,
    costRate: overrides.costRate ?? 0,
    discount: overrides.discount ?? 0,
    isOptional: Boolean(overrides.isOptional),
    isFreeGift: Boolean(overrides.isFreeGift),
    includeInTotal: overrides.includeInTotal !== false,
    needsVerify: Boolean(overrides.needsVerify),
    clientRemark: overrides.clientRemark || '',
    internalNote: overrides.internalNote || '',
  };
}

export const DEFAULT_WOODWORK_SPEC = {
  carcass: 'BWP Ply 18mm',
  shutter: 'High Gloss Laminate',
  handles: 'G-Profile',
  hardware: 'Hafele Soft-Close',
};

export function createRoom(type = 'kitchen', overrides = {}) {
  const rt = getRoomType(type);
  const woodwork = isWoodworkRoom(rt.id);
  const width = overrides.widthFt?.v ?? overrides.width ?? rt.defaultWidthFt;
  const length = overrides.lengthFt?.v ?? overrides.length ?? rt.defaultLengthFt;
  const ceiling = overrides.ceilingFt?.v ?? overrides.ceiling ?? 10;

  const isFreeGift = Boolean(
    overrides.flags?.isFreeGift ?? overrides.isFreeGift ?? rt.id === 'gifts'
  );
  const isAlternative = Boolean(overrides.flags?.isAlternative ?? overrides.isAlternative ?? false);
  const includeInTotal =
    overrides.flags?.includeInTotal ?? overrides.includeInTotal ?? !isAlternative;
  const hideInPdf = Boolean(overrides.flags?.hideInPdf ?? false);

  return {
    id: overrides.id || uid('rm'),
    type: rt.id,
    name: overrides.name || rt.label,
    ceilingFt: overrides.ceilingFt || makeDim(ceiling),
    widthFt: overrides.widthFt || makeDim(width),
    lengthFt: overrides.lengthFt || makeDim(length),
    walls:
      overrides.walls ||
      (rt.id === 'civil' || rt.id === 'gifts' ? [] : createDefaultWalls(width, length)),
    layout: overrides.layout || rt.defaultLayout,
    runs: Array.isArray(overrides.runs) ? overrides.runs : [],
    spec: woodwork ? { ...DEFAULT_WOODWORK_SPEC, ...(overrides.spec || {}) } : {},
    style: overrides.style || 'balanced',
    options: overrides.options ? { ...overrides.options } : {},
    items: Array.isArray(overrides.items) ? overrides.items : [],
    flags: {
      isAlternative,
      isFreeGift,
      includeInTotal,
      hideInPdf,
    },
    // Top-level aliases kept in sync for verbatim Appendix A money.js
    isAlternative,
    isFreeGift,
    includeInTotal,
    discount: overrides.discount ?? 0,
    lumpsumOverride:
      overrides.lumpsumOverride === undefined ? null : overrides.lumpsumOverride,
  };
}

export function createProject({
  client = {},
  quoteNo = 'FQ-2026-0001',
  settings = null,
  rooms = null,
  overrides = {},
} = {}) {
  const now = new Date().toISOString();
  const defaults = settings?.defaults || {};
  const defaultSchedule =
    Array.isArray(defaults.paymentSchedule) && defaults.paymentSchedule.length
      ? defaults.paymentSchedule.map((m) => ({ ...m }))
      : [
          { label: 'Booking & design confirmation', percent: 10 },
          { label: 'Material procurement & factory production', percent: 40 },
          { label: 'Delivery & site installation start', percent: 40 },
          { label: 'Final handover & completion', percent: 10 },
        ];

  return {
    schemaVersion: 2,
    id: overrides.id || uid('prj'),
    quoteNo,
    version: overrides.version ?? 1,
    parentId: overrides.parentId ?? null,
    revision: overrides.revision ?? 1,
    status: overrides.status || 'draft',
    createdAt: overrides.createdAt || now,
    updatedAt: overrides.updatedAt || now,
    sentAt: overrides.sentAt ?? null,
    client: {
      name: client.name || 'Untitled Client',
      phone: client.phone || '',
      email: client.email || '',
      address: client.address || '',
      propertyType: client.propertyType || 'Apartment',
      bhk: client.bhk || '3BHK',
      carpetAreaSqft: Number(client.carpetAreaSqft) || 0,
      propertyStatus: client.propertyStatus || 'new',
    },
    brief: {
      pricingBasis: 'rc26-hafele',
      propertyStatus: client.propertyStatus || 'new',
      bhk: client.bhk || '3BHK',
      tier: 'premium',
      hardware: 'Hafele',
      scope: 'turnkey',
      ceilingFt: 10,
      selectedRooms: ['kitchen', 'master', 'living'],
      roomOptions: {},
      notes: '',
      ...(overrides.brief || {}),
    },
    plan: {
      files: [],
      aiReading: null,
      aiOriginal: null,
      verifiedRooms: [],
      ...(overrides.plan || {}),
    },
    rooms: Array.isArray(rooms) ? rooms : [createRoom('kitchen')],
    adjustments: {
      discountType: 'percent',
      discountValue: 0,
      gstEnabled: Boolean(defaults.gstEnabled ?? false),
      gstPercent: Number(defaults.gstPercent ?? 18),
      extraCharges: [],
      ...(overrides.adjustments || {}),
    },
    paymentSchedule: overrides.paymentSchedule || defaultSchedule,
    terms: overrides.terms || defaults.terms || [],
    inclusions: overrides.inclusions || defaults.inclusions || [],
    exclusions: overrides.exclusions || defaults.exclusions || [],
    internalNotes: overrides.internalNotes || '',
    visualBoards: overrides.visualBoards || [],
  };
}
