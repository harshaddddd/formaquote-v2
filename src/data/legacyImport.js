// src/data/legacyImport.js — Maps old FormaQuote v1 JSON backups safely into FormaQuote v2 schema (Stage S9). PURE.
import { ROOM_GROUPS, ROOM_TYPE_MAP } from '../core/roomTypes.js';
import { createProject, createRoom, createLine, uid } from './factories.js';

const LEGACY_ROOM_TYPE_MAP = {
  kitchen: 'kitchen',
  modular_kitchen: 'kitchen',
  'modular kitchen': 'kitchen',
  kitchen_extras: 'dining',
  dining: 'dining',
  crockery: 'dining',
  utility: 'utility',
  wash_area: 'utility',
  dry_balcony: 'utility',
  master: 'master',
  master_bedroom: 'master',
  'm. bedroom': 'master',
  bedroom: 'bedroom',
  bedroom_2: 'bedroom',
  bedroom_3: 'bedroom',
  kids: 'kids',
  kids_room: 'kids',
  kids_bedroom: 'kids',
  guest: 'guest',
  guest_room: 'guest',
  guest_bedroom: 'guest',
  living: 'living',
  living_room: 'living',
  hall: 'living',
  lobby: 'living',
  tv_unit: 'living',
  foyer: 'foyer',
  entry: 'foyer',
  puja: 'puja',
  pooja: 'puja',
  mandir: 'puja',
  study: 'study',
  study_room: 'study',
  office: 'study',
  bathroom: 'bathroom',
  washroom: 'bathroom',
  toilet: 'bathroom',
  vanity: 'bathroom',
  balcony: 'balcony',
  terrace: 'balcony',
  civil: 'civil',
  civil_work: 'civil',
  painting: 'civil',
  false_ceiling: 'civil',
  ceiling: 'civil',
  electrical: 'civil',
  gifts: 'gifts',
  free_gifts: 'gifts',
  free_upgrade: 'gifts',
  complimentary: 'gifts',
};

function mapLegacyRoomType(rawType, rawName = '') {
  const key1 = String(rawType || '').toLowerCase().trim();
  if (ROOM_TYPE_MAP[key1]) return key1;
  if (LEGACY_ROOM_TYPE_MAP[key1]) return LEGACY_ROOM_TYPE_MAP[key1];

  const name = String(rawName || '').toLowerCase();
  if (name.includes('kitchen')) return 'kitchen';
  if (name.includes('master') || name.includes('m. bed')) return 'master';
  if (name.includes('kid')) return 'kids';
  if (name.includes('guest')) return 'guest';
  if (name.includes('bed')) return 'bedroom';
  if (name.includes('living') || name.includes('lobby') || name.includes('tv')) return 'living';
  if (name.includes('foyer') || name.includes('entry') || name.includes('shoe')) return 'foyer';
  if (name.includes('dining') || name.includes('crockery')) return 'dining';
  if (name.includes('puja') || name.includes('pooja') || name.includes('mandir')) return 'puja';
  if (name.includes('study')) return 'study';
  if (name.includes('bath') || name.includes('vanity')) return 'bathroom';
  if (name.includes('balcony')) return 'balcony';
  if (name.includes('utility') || name.includes('wash')) return 'utility';
  if (name.includes('gift') || name.includes('free') || name.includes('upgrade')) return 'gifts';
  if (name.includes('civil') || name.includes('paint') || name.includes('ceiling')) return 'civil';
  return 'bedroom';
}

function mapLegacySectionToGroup(rawSection = '') {
  const s = String(rawSection || '').toLowerCase();
  if (ROOM_GROUPS.some((g) => g.toLowerCase() === s)) {
    return ROOM_GROUPS.find((g) => g.toLowerCase() === s);
  }
  if (s.includes('kitchen') || s.includes('dining') || s.includes('crockery') || s.includes('utility')) {
    return 'Kitchen and Dining';
  }
  if (s.includes('bed') || s.includes('wardrobe') || s.includes('master') || s.includes('kid')) {
    return 'Bedrooms';
  }
  if (s.includes('living') || s.includes('foyer') || s.includes('tv') || s.includes('puja') || s.includes('study')) {
    return 'Living and Entry';
  }
  if (s.includes('bath') || s.includes('balcony') || s.includes('vanity')) {
    return 'Bath and Outdoor';
  }
  return 'Whole House';
}

export function convertLegacyBackup(raw) {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid legacy backup JSON');
  }

  // Explicitly ignore old planStudies per Stage S9 spec
  const oldQuotes = Array.isArray(raw.quotations)
    ? raw.quotations
    : Array.isArray(raw.quotes)
    ? raw.quotes
    : Array.isArray(raw.projects)
    ? raw.projects
    : [];

  const projects = oldQuotes.map((q, idx) => {
    const rooms = (Array.isArray(q.rooms) ? q.rooms : []).map((r) => {
      const mappedType = mapLegacyRoomType(r.type || r.roomType, r.name);
      const isFreeGift = Boolean(r.isFreeGift || mappedType === 'gifts');
      const isAlternative = Boolean(r.isAlternative || r.includeInTotal === false);
      const items = (Array.isArray(r.items) ? r.items : []).map((it) =>
        createLine({
          source: 'manual', // all legacy items map cleanly to manual lines (S9)
          title: String(it.title || it.name || 'Item'),
          description: String(it.description || ''),
          unit: it.unit || 'sqft',
          dims: {
            length: Number(it.dims?.length ?? it.length ?? it.qty ?? 0) || 0,
            height: Number(it.dims?.height ?? it.height ?? 1) || 1,
            depth: Number(it.dims?.depth ?? it.depth ?? 0) || 0,
          },
          nos: Number(it.nos ?? it.quantity ?? 1) || 1,
          rate: Number(it.rate) || 0,
          baseRate: Number(it.rate) || 0,
          costRate: Number(it.costRate) || 0,
          discount: Number(it.discount) || 0,
          isOptional: Boolean(it.isOptional),
          isFreeGift: Boolean(it.isFreeGift || isFreeGift),
          includeInTotal: it.includeInTotal !== false,
          clientRemark: String(it.clientRemark || it.remarks || ''),
          internalNote: String(it.internalNote || ''),
        })
      );

      return createRoom(mappedType, {
        name: String(r.name || 'Room'),
        items,
        isFreeGift,
        isAlternative,
        includeInTotal: !isAlternative,
        discount: Number(r.discount) || 0,
        lumpsumOverride:
          r.lumpsumOverride === null || r.lumpsumOverride === undefined
            ? null
            : Number(r.lumpsumOverride),
        spec: r.spec && typeof r.spec === 'object' ? r.spec : undefined,
      });
    });

    return createProject({
      quoteNo: String(q.quoteNo || q.quoteNumber || `FQ-LEGACY-${String(idx + 1).padStart(4, '0')}`),
      client: {
        name: String(q.client?.name || q.clientName || 'Imported Client'),
        phone: String(q.client?.phone || q.phone || ''),
        email: String(q.client?.email || ''),
        address: String(q.client?.address || q.siteAddress || ''),
        propertyType: q.client?.propertyType || 'Apartment',
        bhk: q.client?.bhk || '3BHK',
        carpetAreaSqft: Number(q.client?.carpetAreaSqft || q.carpetArea || 0) || 0,
      },
      rooms: rooms.length ? rooms : [createRoom('kitchen')],
      overrides: {
        status: ['draft', 'sent', 'negotiation', 'won', 'lost'].includes(q.status)
          ? q.status
          : 'draft',
        version: Number(q.version) || 1,
        adjustments: {
          discountType: q.adjustments?.discountType === 'fixed' ? 'fixed' : 'percent',
          discountValue: Number(q.adjustments?.discountValue) || 0,
          gstEnabled: Boolean(q.adjustments?.gstEnabled),
          gstPercent: Number(q.adjustments?.gstPercent) || 18,
          extraCharges: Array.isArray(q.adjustments?.extraCharges)
            ? q.adjustments.extraCharges.map((c) => ({
                label: String(c.label || 'Extra charge'),
                amount: Number(c.amount) || 0,
              }))
            : [],
        },
        paymentSchedule:
          Array.isArray(q.paymentSchedule) && q.paymentSchedule.length
            ? q.paymentSchedule.map((m) => ({
                label: String(m.label || 'Stage'),
                percent: Number(m.percent) || 0,
              }))
            : undefined,
        terms: Array.isArray(q.terms) ? q.terms.map(String) : undefined,
        inclusions: Array.isArray(q.inclusions) ? q.inclusions.map(String) : undefined,
        exclusions: Array.isArray(q.exclusions) ? q.exclusions.map(String) : undefined,
      },
    });
  });

  const oldCatalog = Array.isArray(raw.catalog) ? raw.catalog : [];
  const catalog = oldCatalog.map((c) => ({
    id: String(c.id || uid('cat')),
    title: String(c.title || c.name || 'Item'),
    group: mapLegacySectionToGroup(c.group || c.section || c.category),
    tier: ['all', 'basic', 'standard', 'premium'].includes(c.tier) ? c.tier : 'all',
    groupKey: String(c.groupKey || ''),
    unit: ['sqft', 'sqm', 'rft', 'nos', 'set', 'lumpsum'].includes(c.unit) ? c.unit : 'sqft',
    rate: Math.round(Number(c.rate) || 0),
    costRate: Math.round(Number(c.costRate) || 0),
    rooms: Array.isArray(c.rooms) ? c.rooms.map((r) => mapLegacyRoomType(r)) : [],
    description: String(c.description || ''),
    optionalByDefault: Boolean(c.optionalByDefault),
  }));

  const ignoredPlanStudies = Array.isArray(raw.planStudies) ? raw.planStudies.length : 0;

  return {
    projects,
    catalog,
    ignoredPlanStudies,
  };
}
