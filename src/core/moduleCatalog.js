// src/core/moduleCatalog.js — Full §7 Module Catalogue for all room types. PURE.
import { r2 } from './measure.js';

export const ROW_DEFAULTS = {
  base: { elevation: 0, height: 2.5, depth: 2.0 },
  upper: { elevation: 4.5, height: 2.5, depth: 1.0 },
  loft: { elevation: 8.0, height: 2.0, depth: 2.0 },
  tall: { elevation: 0, height: 7.0, depth: 2.0 },
  wloft: { elevation: 7.0, height: 2.0, depth: 2.0 },
  floor: { elevation: 0, height: 1.5, depth: 2.0 },
  panel: { elevation: 2.5, height: 4.5, depth: 0.2 },
  desk: { elevation: 0, height: 2.5, depth: 2.0 },
};

const M = (kind, name, hinglish, row, rooms, w, h, d, minW, maxW, defaultParts, billing, extra = {}) => ({
  kind,
  name,
  hinglish,
  row,
  rooms,
  w,
  h,
  d,
  elevation: extra.elevation ?? ROW_DEFAULTS[row]?.elevation ?? 0,
  minW,
  maxW,
  defaultParts: defaultParts || {},
  billing: billing || { type: 'none' },
  standardWidths: extra.standardWidths || [1.25, 1.5, 2, 2.5, 3],
});

export const MODULE_CATALOG_LIST = [
  // §7.1 Kitchen & Utility
  M('base-corner', 'Corner unit', 'Corner cabinet', 'base', ['kitchen', 'utility'], 3.0, 2.5, 2.0, 2.5, 4.0, { doors: 2, carousel: false, handles: 'g-profile' }, { area: 'shutter' }, { standardWidths: [2.5, 3, 3.5, 4] }),
  M('base-sink', 'Sink unit', 'Sink wala cabinet', 'base', ['kitchen', 'utility'], 3.0, 2.5, 2.0, 2.5, 4.0, { doors: 2, handles: 'g-profile' }, { area: 'shutter' }, { standardWidths: [2.5, 3, 3.5] }),
  M('base-hob', 'Hob unit', 'Chulha wala cabinet', 'base', ['kitchen'], 2.5, 2.5, 2.0, 2.0, 3.0, { doors: 2, handles: 'g-profile' }, { area: 'shutter' }, { standardWidths: [2, 2.5, 3] }),
  M('base-drawer', 'Drawer unit', 'Drawer wala cabinet', 'base', ['kitchen', 'utility'], 2.0, 2.5, 2.0, 1.25, 3.0, { drawers: 3, drawerHeights: null, cutlery: false, handles: 'g-profile' }, { area: 'shutter', drawers: 'matrixbox', cutlery: 'cutleryTray' }),
  M('base-basket', 'Basket unit', 'Basket wala cabinet', 'base', ['kitchen'], 2.0, 2.5, 2.0, 1.5, 2.5, { baskets: 2, handles: 'g-profile' }, { area: 'shutter', baskets: 'basket' }, { standardWidths: [1.5, 2, 2.5] }),
  M('base-shutter', 'Shutter unit', 'Door wala cabinet', 'base', ['kitchen', 'utility'], 2.0, 2.5, 2.0, 1.0, 3.0, { doors: 2, shelves: 1, handles: 'g-profile' }, { area: 'shutter' }),
  M('base-pullout', 'Pull-out (bottle / spice)', 'Bottle pull-out', 'base', ['kitchen'], 1.0, 2.5, 2.0, 0.5, 1.5, { doors: 1, handles: 'g-profile' }, { area: 'shutter', count: 'pullout' }, { standardWidths: [0.5, 0.75, 1, 1.25, 1.5] }),
  M('base-fridge', 'Fridge space', 'Fridge ki jagah', 'base', ['kitchen'], 2.33, 2.5, 2.0, 2.0, 3.0, {}, { type: 'none' }, { standardWidths: [2, 2.33, 2.5, 3] }),
  M('base-filler', 'Filler panel', 'Gap band karne wali patti', 'base', ['kitchen', 'utility'], 0.5, 2.5, 2.0, 0.25, 1.0, {}, { area: 'shutter' }, { standardWidths: [0.25, 0.5, 0.75, 1] }),
  M('upper-shutter', 'Wall cabinet', 'Upar ka cabinet', 'upper', ['kitchen', 'utility'], 2.0, 2.5, 1.0, 1.0, 3.0, { doors: 2, shelves: 1, handles: 'g-profile' }, { area: 'topCabinet' }),
  M('upper-glass', 'Glass-profile wall cabinet', 'Glass wala darwaza cabinet', 'upper', ['kitchen'], 2.0, 2.5, 1.0, 1.5, 3.0, { doors: 2, shelves: 2, handles: 'none' }, { area: 'topCabinet', doors: 'profileShutter' }, { standardWidths: [1.5, 2, 2.5, 3] }),
  M('upper-chimney', 'Chimney space', 'Chimney ki jagah', 'upper', ['kitchen'], 3.0, 2.5, 1.5, 2.5, 3.5, {}, { type: 'none' }, { standardWidths: [2.5, 3, 3.5] }),
  M('loft-shutter', 'Loft cabinet', 'Upar ka loft storage', 'loft', ['kitchen'], 3.0, 2.0, 2.0, 1.0, 4.0, { doors: 2, handles: 'g-profile' }, { area: 'kitchenLoft' }, { standardWidths: [1.5, 2, 2.5, 3, 3.5, 4] }),
  M('tall-pantry', 'Pantry / tall unit', 'Lamba pantry storage', 'tall', ['kitchen'], 2.0, 7.0, 2.0, 1.5, 3.0, { doors: 2, shelves: 5, pullout: false, handles: 'g-profile' }, { area: 'pantry' }, { standardWidths: [1.5, 2, 2.5, 3] }),
  M('tall-oven', 'Oven / microwave housing', 'Oven tall unit', 'tall', ['kitchen'], 2.0, 7.0, 2.0, 2.0, 2.5, { doors: 2, drawers: 1, handles: 'g-profile' }, { area: 'pantry' }, { standardWidths: [2, 2.25, 2.5] }),

  // §7.2 Bedrooms
  M('ward-hinged', 'Hinged wardrobe section', 'Darwaza wardrobe', 'tall', ['master', 'bedroom', 'kids', 'guest'], 2.0, 7.0, 2.0, 1.0, 3.0, { doors: 2, shelves: 4, handles: 'g-profile', mirror: false }, { area: 'wardrobe' }),
  M('ward-sliding', 'Sliding wardrobe section', 'Sliding wardrobe', 'tall', ['master', 'bedroom', 'kids', 'guest'], 4.0, 7.0, 2.0, 3.0, 6.0, { doors: 2, shelves: 4, handles: 'g-profile', mirror: false }, { area: 'wardrobe' }, { standardWidths: [3, 4, 5, 6] }),
  M('ward-drawer', 'Drawer bank', 'Wardrobe drawer section', 'tall', ['master', 'bedroom', 'kids', 'guest'], 1.5, 7.0, 2.0, 1.0, 2.5, { doors: 1, drawers: 4, handles: 'g-profile' }, { area: 'wardrobe' }, { standardWidths: [1.25, 1.5, 2, 2.5] }),
  M('ward-open', 'Open shelf section', 'Khula shelf section', 'tall', ['master', 'bedroom', 'kids', 'guest'], 1.5, 7.0, 2.0, 1.0, 2.0, { shelves: 5 }, { area: 'wardrobe' }, { standardWidths: [1, 1.5, 2] }),
  M('ward-locker', 'Locker', 'Safe / locker unit', 'tall', ['master', 'bedroom', 'kids', 'guest'], 1.5, 1.5, 2.0, 1.0, 2.0, { doors: 1 }, { count: 'locker' }, { standardWidths: [1, 1.5, 2] }),
  M('ward-corner', 'Corner turn section', 'Corner wardrobe', 'tall', ['master', 'bedroom', 'kids', 'guest'], 2.0, 7.0, 2.0, 2.0, 3.0, { doors: 1, shelves: 4 }, { area: 'wardrobe' }, { standardWidths: [2, 2.5, 3] }),
  M('wloft-shutter', 'Wardrobe loft', 'Wardrobe ka loft', 'wloft', ['master', 'bedroom', 'kids', 'guest'], 3.0, 2.0, 2.0, 1.0, 4.0, { doors: 2, handles: 'g-profile' }, { area: 'wardrobeLoft' }, { standardWidths: [1.5, 2, 2.5, 3, 3.5, 4] }),
  M('bed', 'Bed', 'Palang / storage bed', 'floor', ['master', 'bedroom', 'kids', 'guest'], 6.0, 1.5, 6.5, 3.0, 7.0, { storage: 'hydraulic' }, { bedArea: 'bed' }, { standardWidths: [3, 5, 6] }),
  M('headboard', 'Headboard panel', 'Bed back panel', 'panel', ['master', 'bedroom', 'kids', 'guest'], 7.0, 4.0, 0.25, 3.0, 8.0, { cushion: true }, { area: 'headboard' }, { elevation: 1.5, standardWidths: [4, 6, 7, 8] }),
  M('sidetable', 'Bedside table', 'Side table', 'floor', ['master', 'bedroom', 'kids', 'guest'], 1.5, 1.75, 1.5, 1.0, 2.0, { drawers: 2, handles: 'g-profile' }, { count: 'sideTable' }, { standardWidths: [1.25, 1.5, 1.75, 2] }),
  M('dresser', 'Dresser unit', 'Dressing table', 'desk', ['master', 'bedroom', 'guest'], 3.0, 2.5, 1.5, 2.0, 5.0, { drawers: 2, mirror: true, handles: 'g-profile' }, { area: 'dresser' }, { standardWidths: [2, 2.5, 3, 4] }),
  M('desk-study', 'Study table', 'Study desk', 'desk', ['master', 'bedroom', 'kids', 'guest', 'study'], 5.5, 2.5, 2.0, 3.0, 8.0, { drawers: 2, shelves: 1, handles: 'g-profile' }, { area: 'studyTable' }, { standardWidths: [3, 4, 5, 5.5, 6] }),
  M('bedroom-tv', 'Bedroom TV panel', 'Bedroom TV unit', 'panel', ['master', 'bedroom', 'guest'], 5.0, 7.0, 0.25, 3.0, 8.0, { drawers: 2, style: 'flat' }, { area: 'tvUnit' }, { elevation: 0, standardWidths: [4, 5, 6, 7] }),
  M('kids-bunk', 'Kids bunk bed', 'Bunk bed', 'floor', ['kids'], 3.0, 5.5, 6.5, 3.0, 4.0, { ladder: 'right' }, { bedArea: 'bed' }, { standardWidths: [3, 3.5, 4] }),

  // §7.3 Living, Foyer, Dining, Study, Puja
  M('tv-panel', 'TV back panel with down box', 'Living TV unit', 'panel', ['living'], 9.0, 7.0, 0.25, 4.0, 14.0, { style: 'fluted', drawers: 2 }, { area: 'tvUnit' }, { elevation: 0, standardWidths: [6, 7, 8, 9, 10, 12] }),
  M('tv-side-tall', 'Side tall storage', 'TV side cabinet', 'tall', ['living'], 1.5, 7.0, 1.5, 1.0, 2.5, { doors: 1, shelves: 4 }, { area: 'paneling' }, { standardWidths: [1, 1.5, 2] }),
  M('sofa-paneling', 'Sofa back wall paneling', 'Sofa wall paneling', 'panel', ['living'], 8.0, 4.5, 0.1, 3.0, 14.0, { style: 'fluted' }, { area: 'paneling' }, { elevation: 2.5, standardWidths: [6, 8, 10, 12] }),
  M('seating', 'Window seating', 'Baithak / window seat', 'floor', ['living', 'foyer'], 4.0, 1.5, 1.5, 2.0, 8.0, { storage: 'drawer', cushion: true }, { area: 'seating' }, { standardWidths: [3, 4, 5, 6] }),
  M('shoe-cabinet', 'Tall louvered shoe cabinet', 'Shoe rack', 'tall', ['foyer', 'living'], 2.5, 7.0, 1.35, 1.5, 4.0, { doors: 2, drawers: 1, handles: 'g-profile' }, { area: 'shoeRack' }, { standardWidths: [2, 2.5, 3, 4] }),
  M('foyer-bench', 'Cushioned bench', 'Foyer bench', 'floor', ['foyer'], 1.5, 1.5, 1.45, 1.0, 3.0, { cushion: true }, { area: 'shoeRack', billingHeight: 7.0 }, { standardWidths: [1.5, 2, 2.5] }),
  M('foyer-mirror', 'Framed foyer mirror', 'Foyer mirror', 'panel', ['foyer'], 1.5, 4.5, 0.1, 1.0, 3.0, { mirror: true }, { type: 'none' }, { elevation: 2.5, standardWidths: [1.5, 2, 2.5] }),
  M('safety-door', 'Main safety door', 'Safety door', 'tall', ['foyer', 'living'], 3.5, 7.0, 0.25, 3.0, 4.0, { doors: 1 }, { count: 'safetyDoor' }, { standardWidths: [3, 3.5, 4] }),
  M('hidden-door', 'Hidden sliding door', 'Flush hidden door', 'tall', ['foyer', 'living'], 3.0, 7.0, 0.25, 2.5, 4.0, { doors: 1 }, { count: 'hiddenDoor' }, { standardWidths: [3, 3.5] }),
  M('crockery', 'Crockery unit', 'Crockery cabinet', 'tall', ['dining', 'kitchen'], 2.5, 7.0, 1.5, 2.0, 5.0, { doors: 2, glassDoors: 1, light: true }, { area: 'crockery', glassDoors: 'crockeryGlassDoor' }, { standardWidths: [2, 2.5, 3, 4] }),
  M('breakfast-counter', 'Breakfast counter', 'Breakfast table', 'desk', ['dining', 'kitchen'], 4.0, 2.0, 1.5, 3.0, 8.0, {}, { area: 'breakfastCounter' }, { standardWidths: [3, 4, 5, 6] }),
  M('puja-unit', 'Puja unit', 'Mandir unit', 'tall', ['puja'], 2.5, 4.0, 1.25, 2.0, 4.0, { doors: 2, drawers: 1, light: true }, { area: 'puja' }, { elevation: 2.5, standardWidths: [2, 2.5, 3, 4] }),
  M('study-desk', 'Study desk', 'Study table', 'desk', ['study'], 5.5, 2.5, 2.0, 3.0, 8.0, { drawers: 2, handles: 'g-profile' }, { area: 'studyTable' }, { standardWidths: [3.5, 4.5, 5.5, 6] }),
  M('study-shelf', 'Shelves', 'Bookshelf', 'panel', ['study', 'master', 'bedroom', 'kids'], 4.0, 5.0, 1.0, 2.0, 8.0, { shelves: 4 }, { count: 'shelves' }, { elevation: 2.5, standardWidths: [3, 4, 5, 6] }),

  // §7.4 Bath & Outdoor
  M('vanity', 'Vanity unit', 'Basin cabinet', 'desk', ['bathroom'], 3.0, 2.5, 1.5, 2.0, 4.0, { doors: 2, mirror: true }, { area: 'vanity' }, { standardWidths: [2, 2.5, 3, 3.5, 4] }),
  M('balcony-storage', 'Balcony storage', 'Balcony cabinet', 'tall', ['balcony'], 3.0, 3.0, 1.5, 2.0, 6.0, { doors: 2, shelves: 2 }, { area: 'balconyStorage' }, { standardWidths: [2, 3, 4] }),
  M('balcony-seat', 'Balcony seating bench', 'Balcony bench', 'floor', ['balcony'], 4.0, 1.5, 1.5, 2.0, 8.0, { cushion: true }, { area: 'balconySeat' }, { standardWidths: [3, 4, 5, 6] }),
];

export const MODULE_CATALOG = Object.fromEntries(MODULE_CATALOG_LIST.map((m) => [m.kind, m]));

export function getModuleDef(kind) {
  if (kind === 'gap') {
    return {
      kind: 'gap',
      name: 'Free space',
      hinglish: 'Khali jagah',
      row: 'base',
      w: 1,
      h: 2.5,
      d: 2.0,
      elevation: 0,
      minW: 0.25,
      maxW: 30,
      defaultParts: {},
      billing: { type: 'none' },
      standardWidths: [1, 1.5, 2, 2.5, 3],
    };
  }
  return MODULE_CATALOG[kind] || MODULE_CATALOG['base-shutter'];
}

export function getPaletteForRoom(roomType) {
  const list = MODULE_CATALOG_LIST.filter((m) => m.rooms.includes(roomType));
  const grouped = new Map();
  for (const m of list) {
    if (!grouped.has(m.row)) grouped.set(m.row, []);
    grouped.get(m.row).push(m);
  }
  return [...grouped.entries()].map(([row, items]) => ({ row, items }));
}

export function createModuleFromKind(kind, overrides = {}, newId = () => 'm_' + Math.random().toString(36).slice(2, 8)) {
  const def = getModuleDef(kind);
  return {
    id: overrides.id || newId(),
    kind: def.kind,
    width: r2(overrides.width ?? def.w),
    height: r2(overrides.height ?? def.h),
    depth: r2(overrides.depth ?? def.d),
    elevation: r2(overrides.elevation ?? def.elevation),
    parts: { ...(def.defaultParts || {}), ...(overrides.parts || {}) },
    finish: overrides.finish || '',
    minWidth: overrides.minWidth ?? def.minW,
    maxWidth: overrides.maxWidth ?? def.maxW,
    locked: Boolean(overrides.locked),
    flex: Boolean(overrides.flex),
    note: overrides.note || '',
  };
}
