// src/core/moduleIcon.js — Pure 2D icon projection from moduleParts() for the Design Studio Add palette. PURE.
import { r2 } from './measure.js';
import { getModuleDef, createModuleFromKind } from './moduleCatalog.js';
import { moduleParts } from './moduleParts.js';

const PLAN_VIEW_KINDS = new Set(['bed', 'kids-bunk', 'sidetable']);
const PLACEHOLDER_KINDS = new Set(['base-fridge', 'upper-chimney', 'base-filler', 'gap']);

const DRAW_ORDER = {
  carcass: 10,
  plinth: 15,
  panel: 20,
  bench: 20,
  headboard: 20,
  mattress: 25,
  shelf: 28,
  door: 30,
  drawer: 30,
  basket: 32,
  louver: 32,
  glass: 34,
  mirror: 34,
  cushion: 35,
  throw: 36,
  counter: 40,
  sink: 44,
  hob: 44,
  fridge: 42,
  chimney: 42,
  tv: 45,
  pillow: 46,
  handle: 50,
};

function colorsForPart(part, def) {
  const isWallRow = def.row === 'upper' || def.row === 'loft' || def.row === 'wloft';
  const stroke = '#3A2A22';

  switch (part.type) {
    case 'carcass':
      return { fill: isWallRow ? '#FAF8F5' : '#E8DFD3', stroke, strokeWidth: 0.04, fillOpacity: 0.9 };
    case 'plinth':
      return { fill: '#5A544E', stroke, strokeWidth: 0.025, fillOpacity: 1 };
    case 'door':
      return {
        fill: def.row === 'base' ? '#B98B5E' : isWallRow ? '#EFEDE8' : '#C99F75',
        stroke,
        strokeWidth: 0.035,
        fillOpacity: 1,
      };
    case 'drawer':
      return {
        fill: def.row === 'base' ? '#B98B5E' : '#C99F75',
        stroke,
        strokeWidth: 0.035,
        fillOpacity: 1,
      };
    case 'louver':
      return { fill: '#C99F75', stroke, strokeWidth: 0.03, fillOpacity: 1 };
    case 'basket':
      return { fill: '#C49B66', stroke: '#6E4F28', strokeWidth: 0.03, fillOpacity: 1 };
    case 'glass':
    case 'mirror':
      return { fill: '#BFD9E6', stroke: '#4E7285', strokeWidth: 0.035, fillOpacity: 0.65 };
    case 'counter':
      return { fill: '#2E2E33', stroke: '#1F1A17', strokeWidth: 0.02, fillOpacity: 1 };
    case 'sink':
      return { fill: '#C4C7CC', stroke: '#4A5159', strokeWidth: 0.03, fillOpacity: 1 };
    case 'hob':
      return { fill: '#222429', stroke: '#111111', strokeWidth: 0.03, fillOpacity: 1 };
    case 'handle':
      return { fill: '#6B6F75', stroke: 'none', strokeWidth: 0, fillOpacity: 1 };
    case 'panel':
    case 'bench':
    case 'headboard':
      return { fill: '#C9A882', stroke, strokeWidth: 0.035, fillOpacity: 1 };
    case 'tv':
      return { fill: '#222429', stroke: '#111111', strokeWidth: 0.03, fillOpacity: 1 };
    case 'mattress':
      return { fill: '#EAE4DC', stroke: '#6E6359', strokeWidth: 0.04, fillOpacity: 1 };
    case 'pillow':
      return { fill: '#FFFFFF', stroke: '#6E6359', strokeWidth: 0.035, fillOpacity: 1 };
    case 'throw':
      return { fill: '#7E3B4E', stroke: 'none', strokeWidth: 0, fillOpacity: 0.9 };
    case 'cushion':
      return { fill: '#EAE4DC', stroke: '#6E6359', strokeWidth: 0.03, fillOpacity: 1 };
    case 'shelf':
      return { fill: '#B8A896', stroke, strokeWidth: 0.02, fillOpacity: 1 };
    case 'fridge':
    case 'chimney':
      return { fill: '#ECEFF2', stroke: '#6B7280', strokeWidth: 0.045, fillOpacity: 0.7 };
    default:
      return { fill: '#DED6CC', stroke, strokeWidth: 0.03, fillOpacity: 1 };
  }
}

const iconCache = new Map();

/**
 * Project a module's moduleParts() into a normalized 2D SVG shape list.
 * Memoised per `kind + view`.
 */
export function moduleIconShapes(kind, opts = {}) {
  const def = getModuleDef(kind);
  const view = opts.view || (PLAN_VIEW_KINDS.has(def.kind) ? 'plan' : 'front');
  const cacheKey = `${def.kind}:${view}`;
  if (iconCache.has(cacheKey)) return iconCache.get(cacheKey);

  const mod = createModuleFromKind(def.kind, {}, () => 'icon');
  const W = Math.max(0.1, Number(mod.width ?? def.w) || 2);
  const H = Math.max(0.1, Number(mod.height ?? def.h) || 2.5);
  const D = Math.max(0.05, Number(mod.depth ?? def.d) || 2);
  const boxH = view === 'plan' ? D : H;

  const isPlaceholder = PLACEHOLDER_KINDS.has(def.kind);
  const parts = moduleParts(mod);

  const projected = [];
  for (const p of parts) {
    const x = Math.max(0, Math.min(W, p.x));
    const pw = Math.max(0.01, Math.min(W - x, p.w));
    let y;
    let ph;
    if (view === 'plan') {
      y = Math.max(0, Math.min(D, p.z));
      ph = Math.max(0.01, Math.min(D - y, p.d));
    } else {
      const pyBottom = Math.max(0, Math.min(H, p.y));
      ph = Math.max(0.01, Math.min(H - pyBottom, p.h));
      y = Math.max(0, H - (pyBottom + ph));
    }

    const col = colorsForPart(p, def);
    projected.push({
      x: r2(x),
      y: r2(y),
      w: r2(pw),
      h: r2(ph),
      fill: col.fill,
      fillOpacity: col.fillOpacity,
      stroke: col.stroke,
      strokeWidth: col.strokeWidth,
      dash: isPlaceholder ? '3 2' : null,
      rx: p.type === 'pillow' ? 0.12 : p.type === 'handle' ? 0.01 : 0.02,
      kind: p.type,
      _order: DRAW_ORDER[p.type] ?? 25,
    });
  }

  // Fallback dashed outline for empty placeholder / gap
  if (projected.length === 0) {
    projected.push({
      x: 0,
      y: 0,
      w: r2(W),
      h: r2(boxH),
      fill: '#FAF8F5',
      fillOpacity: 0.7,
      stroke: '#6B7280',
      strokeWidth: 0.04,
      dash: '3 2',
      rx: 0.04,
      kind: 'placeholder',
      _order: 1,
    });
  }

  // If a sink or hob sits on the counter top edge, make it unmistakably visible on front view
  if (view === 'front' && def.kind === 'base-sink' && !projected.some((s) => s.kind === 'sink')) {
    projected.push({
      x: r2(W * 0.2),
      y: 0,
      w: r2(W * 0.6),
      h: r2(Math.min(0.18, boxH * 0.1)),
      fill: '#C4C7CC',
      fillOpacity: 1,
      stroke: '#4A5159',
      strokeWidth: 0.03,
      dash: null,
      rx: 0.02,
      kind: 'sink',
      _order: 44,
    });
  }
  if (view === 'front' && def.kind === 'base-hob' && !projected.some((s) => s.kind === 'hob')) {
    projected.push({
      x: r2(W * 0.15),
      y: 0,
      w: r2(W * 0.7),
      h: r2(Math.min(0.18, boxH * 0.1)),
      fill: '#222429',
      fillOpacity: 1,
      stroke: '#111111',
      strokeWidth: 0.03,
      dash: null,
      rx: 0.02,
      kind: 'hob',
      _order: 44,
    });
  }

  projected.sort((a, b) => a._order - b._order);
  const shapes = projected.map(({ _order, ...rest }) => rest);

  const pad = r2(Math.max(W, boxH) * 0.06);
  const result = {
    view,
    viewBox: `${r2(-pad)} ${r2(-pad)} ${r2(W + pad * 2)} ${r2(boxH + pad * 2)}`,
    width: r2(W),
    height: r2(boxH),
    shapes,
    placeholder: isPlaceholder,
  };

  iconCache.set(cacheKey, result);
  return result;
}

const GLYPH_MAP = {
  'base-corner': 'LayoutPanelTop',
  'base-sink': 'Droplets',
  'base-hob': 'Flame',
  'base-drawer': 'Rows3',
  'base-basket': 'ShoppingBasket',
  'base-shutter': 'Square',
  'base-pullout': 'Columns2',
  'base-fridge': 'Snowflake',
  'base-filler': 'Minus',
  'upper-shutter': 'PanelTop',
  'upper-glass': 'GlassWater',
  'upper-chimney': 'Wind',
  'loft-shutter': 'Layers',
  'tall-pantry': 'Archive',
  'tall-oven': 'CookingPot',
  'ward-hinged': 'DoorClosed',
  'ward-sliding': 'Columns2',
  'ward-drawer': 'Rows3',
  'ward-open': 'BookOpen',
  'ward-locker': 'Lock',
  'ward-corner': 'LayoutPanelTop',
  'wloft-shutter': 'Layers',
  bed: 'BedDouble',
  headboard: 'Square',
  sidetable: 'Square',
  dresser: 'Sparkles',
  'desk-study': 'Monitor',
  'bedroom-tv': 'Tv',
  'kids-bunk': 'BedDouble',
  'tv-panel': 'Tv',
  'tv-side-tall': 'Archive',
  'sofa-paneling': 'PanelTop',
  seating: 'Armchair',
  'shoe-cabinet': 'Footprints',
  'foyer-bench': 'Armchair',
  'foyer-mirror': 'Sparkles',
  'safety-door': 'DoorClosed',
  'hidden-door': 'DoorClosed',
  crockery: 'GlassWater',
  'breakfast-counter': 'Utensils',
  'puja-unit': 'Sparkles',
  'study-desk': 'Monitor',
  'study-shelf': 'BookOpen',
  vanity: 'Bath',
  'balcony-storage': 'Archive',
  'balcony-seat': 'Armchair',
};

export function iconGlyphFor(kind) {
  return GLYPH_MAP[kind] || 'Box';
}

const SHORT_LABEL_MAP = {
  'base-corner': 'Corner',
  'base-sink': 'Sink',
  'base-hob': 'Hob',
  'base-drawer': 'Drawer ×3',
  'base-basket': 'Basket ×2',
  'base-shutter': 'Shutter',
  'base-pullout': 'Pull-out',
  'base-fridge': 'Fridge',
  'base-filler': 'Filler',
  'upper-shutter': 'Wall cab',
  'upper-glass': 'Glass wall',
  'upper-chimney': 'Chimney',
  'loft-shutter': 'Loft',
  'tall-pantry': 'Pantry',
  'tall-oven': 'Oven tall',
  'ward-hinged': 'Hinged',
  'ward-sliding': 'Sliding',
  'ward-drawer': 'Drawer bank',
  'ward-open': 'Open shelf',
  'ward-locker': 'Locker',
  'ward-corner': 'Corner',
  'wloft-shutter': 'Ward loft',
  bed: 'Bed',
  headboard: 'Headboard',
  sidetable: 'Side table',
  dresser: 'Dresser',
  'desk-study': 'Study desk',
  'bedroom-tv': 'Bed TV',
  'kids-bunk': 'Bunk bed',
  'tv-panel': 'TV panel',
  'tv-side-tall': 'TV tall',
  'sofa-paneling': 'Sofa panel',
  seating: 'Window seat',
  'shoe-cabinet': 'Shoe rack',
  'foyer-bench': 'Bench',
  'foyer-mirror': 'Mirror',
  'safety-door': 'Safety door',
  'hidden-door': 'Hidden door',
  crockery: 'Crockery',
  'breakfast-counter': 'Breakfast',
  'puja-unit': 'Puja unit',
  'study-desk': 'Study desk',
  'study-shelf': 'Shelves',
  vanity: 'Vanity',
  'balcony-storage': 'Storage',
  'balcony-seat': 'Bench',
};

export function shortLabelFor(def) {
  if (!def) return 'Module';
  if (typeof def === 'string') {
    const resolved = getModuleDef(def);
    return SHORT_LABEL_MAP[resolved.kind] || resolved.name;
  }
  return SHORT_LABEL_MAP[def.kind] || def.name || def.kind;
}
