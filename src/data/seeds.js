// src/data/seeds.js — Appendix B (Rate Card 2026 + Sleek Standard + Spec Options + Mapping) & Appendix C (Glossary).

// Appendix B.1 rounding rule:
// < 100 -> nearest 1; 100..4,999 -> nearest 5; >= 5,000 -> nearest 50; ties round up; 0 stays 0.
export function roundCatalogRate(raw) {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return 0;
  if (n < 100) return Math.floor(n + 0.5);
  if (n < 5000) return Math.floor(n / 5 + 0.5) * 5;
  return Math.floor(n / 50 + 0.5) * 50;
}

export function applyBulkAdjust(rate, percent) {
  const base = Number(rate);
  if (!Number.isFinite(base) || base <= 0) return 0;
  const pct = Number(percent) || 0;
  return roundCatalogRate(base * (1 + pct / 100));
}

function mkItem(id, group, tier, groupKey, unit, rate, title, rooms, description = '', optionalByDefault = false) {
  return {
    id,
    group,
    tier,
    groupKey,
    unit,
    rate,
    costRate: 0,
    title,
    rooms,
    description,
    optionalByDefault,
  };
}

// Appendix B.2 — Exact 35 Rate Card 2026 items (31 priced items sum to ₹2,81,654)
export const RATE_CARD_2026_ITEMS = [
  mkItem('rc26-living-safety-door', 'Living and Entry', 'all', 'living-safety-door', 'nos', 42950, 'Safety door (in laminate)', ['living', 'foyer'], 'Main safety door with {shutter} finish and heavy-duty hardware'),
  mkItem('rc26-living-paneling', 'Living and Entry', 'all', 'living-paneling', 'sqft', 850, 'Paneling', ['living', 'foyer', 'master', 'bedroom'], 'Wall paneling in {carcass} with {shutter} finish'),
  mkItem('rc26-living-shoerack-drawers', 'Living and Entry', 'all', 'living-shoerack', 'sqft', 1415, 'Shoe rack with drawers', ['foyer', 'living'], 'Shoe rack in {carcass}, {shutter} front, {handles} handles'),
  mkItem('rc26-living-seating', 'Living and Entry', 'all', 'living-seating', 'sqft', 1415, 'Seating', ['living', 'foyer', 'balcony'], 'Storage seating bench in {carcass} with {shutter} finish'),
  mkItem('rc26-living-tv-paneling-downbox', 'Living and Entry', 'all', 'living-tv-unit', 'sqft', 1300, 'TV unit paneling with down box', ['living', 'master', 'bedroom'], 'TV back panel with floating console in {carcass} and {shutter}'),
  mkItem('rc26-living-hidden-door-sliding', 'Living and Entry', 'all', 'living-hidden-door', 'nos', 40700, 'Hidden door (sliding)', ['living', 'foyer'], 'Flush sliding hidden door with {hardware} track'),

  mkItem('rc26-kitchen-matrixbox-softclose', 'Kitchen and Dining', 'premium', 'kitchen-matrixbox', 'nos', 7700, 'Matrixbox Premium, Soft Close, Metallic Anthracite, 35Kg, Nominal Length 550MM (Hafele)', ['kitchen', 'utility'], 'Hafele Matrixbox Premium soft-close tandem drawer'),
  mkItem('rc26-kitchen-matrixbox-gallery', 'Kitchen and Dining', 'premium', 'kitchen-matrixbox-gallery', 'nos', 1355, 'Matrixbox Premium, Rectangular Gallery Set, Metallic Anthracite, Nominal Length 550MM (Hafele)', ['kitchen'], 'Hafele rectangular gallery railing set'),
  mkItem('rc26-kitchen-cutlery-tray', 'Kitchen and Dining', 'all', 'kitchen-cutlery-tray', 'nos', 1695, 'Cutlery tray drawer, silver grey (PVC)', ['kitchen'], 'Silver grey PVC cutlery organiser tray'),
  mkItem('rc26-kitchen-carcass', 'Kitchen and Dining', 'premium', 'kitchen-carcass', 'sqft', 960, 'Tandem Box Base Back And Kitchen Vertical Ply Frame 710 Marrin Ply With Both Side Laminate', ['kitchen', 'utility'], '710 Marine Ply ({carcass}) carcass with both side laminate'),
  mkItem('rc26-kitchen-front-shutter-hg', 'Kitchen and Dining', 'premium', 'kitchen-shutter', 'sqft', 850, 'Front shutter, high gloss laminate', ['kitchen', 'utility'], '{shutter} front shutter with {handles} handles and {hardware}'),
  mkItem('rc26-kitchen-top-cabinet', 'Kitchen and Dining', 'premium', 'kitchen-top-cabinet', 'sqft', 1415, 'Kitchen top cabinet', ['kitchen', 'utility'], 'Overhead wall cabinet in {carcass} with {shutter} shutters'),
  mkItem('rc26-kitchen-loft-frame', 'Kitchen and Dining', 'premium', 'kitchen-loft', 'sqft', 960, 'Kitchen loft cabinet frame (loft)', ['kitchen'], 'Loft frame & shutters in {carcass} with {shutter} finish'),
  mkItem('rc26-kitchen-profile-shutter', 'Kitchen and Dining', 'premium', 'kitchen-profile-door', 'nos', 4745, 'Profile shutter', ['kitchen'], 'Aluminium profile glass shutter with {hardware} hinges'),
  mkItem('rc26-kitchen-wicker-basket', 'Kitchen and Dining', 'all', 'kitchen-basket', 'nos', 5100, 'Wicker basket', ['kitchen'], 'Pull-out wicker vegetable basket on soft-close channels'),
  mkItem('rc26-civil-quartz-install', 'Whole House', 'all', 'kitchen-platform-quartz', 'lumpsum', 37300, 'Quartz stone installation (quartz stone material not included)', ['kitchen', 'civil'], 'Quartz countertop fabrication & installation (stone material excluded)'),
  mkItem('rc26-civil-old-platform-demolition', 'Whole House', 'all', 'kitchen-platform-demolition', 'lumpsum', 10150, 'Old platform demolition', ['kitchen', 'civil'], 'Demolition & debris removal of existing kitchen platform'),
  mkItem('rc26-civil-kitchen-plumbing', 'Whole House', 'all', 'kitchen-plumbing', 'lumpsum', 5100, 'Plumbing (optional, not a default)', ['kitchen', 'civil'], 'Kitchen sink & inlet/outlet plumbing work', true),
  mkItem('rc26-kitchen-crockery-unit', 'Kitchen and Dining', 'all', 'kitchen-crockery', 'sqft', 1415, 'Crockery unit', ['dining', 'kitchen'], 'Crockery display & storage unit in {carcass} and {shutter}'),
  mkItem('rc26-kitchen-crockery-glass-door', 'Kitchen and Dining', 'all', 'kitchen-crockery-glass-door', 'nos', 7900, 'Glass door for crockery unit', ['dining', 'kitchen'], 'Aluminium profile tinted glass door for crockery unit'),
  mkItem('rc26-kitchen-breakfast-counter', 'Kitchen and Dining', 'all', 'kitchen-breakfast-counter', 'sqft', 1525, 'Breakfast counter', ['dining', 'kitchen'], 'Breakfast counter base & fascia in {carcass} and {shutter}'),

  mkItem('rc26-bedroom-wardrobe', 'Bedrooms', 'all', 'bedroom-wardrobe', 'sqft', 1750, 'Wardrobe', ['master', 'bedroom', 'kids', 'guest'], 'Full-height wardrobe in {carcass}, {shutter} shutters, {handles}, {hardware}'),
  mkItem('rc26-bedroom-wardrobe-loft', 'Bedrooms', 'all', 'bedroom-wardrobe-loft', 'sqft', 850, 'Wardrobe loft', ['master', 'bedroom', 'kids', 'guest'], 'Overhead wardrobe loft with {shutter} shutters'),
  mkItem('rc26-bedroom-bed', 'Bedrooms', 'all', 'bedroom-bed', 'sqft', 1185, 'Bed', ['master', 'bedroom', 'kids', 'guest'], 'Storage bed in {carcass} with {shutter} finish'),
  mkItem('rc26-bedroom-headboard', 'Bedrooms', 'all', 'bedroom-headboard', 'sqft', 1175, 'Headboard', ['master', 'bedroom', 'kids', 'guest'], 'Back-panel / cushioned headboard'),
  mkItem('rc26-bedroom-side-table', 'Bedrooms', 'all', 'bedroom-side-table', 'nos', 7700, 'Side table', ['master', 'bedroom', 'kids', 'guest'], 'Bedside table with soft-close drawers in {shutter}'),
  mkItem('rc26-bedroom-study-table', 'Bedrooms', 'all', 'bedroom-study-table', 'sqft', 1415, 'Study table', ['master', 'bedroom', 'kids', 'guest', 'study'], 'Study desk with drawers in {carcass} and {shutter}'),
  mkItem('rc26-bedroom-shelves', 'Bedrooms', 'all', 'bedroom-shelves', 'lumpsum', 5100, 'Shelves', ['master', 'bedroom', 'kids', 'guest', 'study'], 'Wall-mounted overhead open bookshelves'),

  mkItem('rc26-civil-painting-3bhk', 'Whole House', 'all', 'civil-painting-3bhk', 'lumpsum', 84750, 'Full home painting (ceiling: tractor emulsion, walls: royal luxury emulsion), 3BHK', ['civil'], 'Ceiling tractor emulsion, walls royal luxury emulsion (3BHK)'),
  mkItem('rc26-civil-false-ceiling', 'Whole House', 'all', 'civil-false-ceiling', 'sqft', 79, 'False ceiling, full home', ['civil'], 'Gypsum false ceiling with GI channels'),
  mkItem('rc26-civil-light-point', 'Whole House', 'all', 'civil-light-point', 'nos', 850, 'Light point', ['civil'], 'LED spotlight / profile electrical point wiring'),

  mkItem('rc26-free-fabric-laminate', 'Whole House', 'all', 'free-fabric-laminate', 'lumpsum', 0, 'All furniture inside laminate is fabric laminate 1mm at no extra cost', ['gifts'], 'Complimentary 1mm fabric laminate inside all cabinets'),
  mkItem('rc26-free-flooring-covering', 'Whole House', 'all', 'free-flooring-covering', 'lumpsum', 0, 'Flooring covering', ['gifts'], 'Protective floor covering during site work'),
  mkItem('rc26-free-deep-cleaning', 'Whole House', 'all', 'free-deep-cleaning', 'lumpsum', 0, 'Deep cleaning', ['gifts'], 'Post-handover deep cleaning'),
  mkItem('rc26-free-3d-design', 'Whole House', 'all', 'free-3d-design', 'lumpsum', 0, '3D design', ['gifts'], 'Complimentary 3D interior design views'),
];

// Sleek Standard comparison alternatives (§B.2)
export const SLEEK_STANDARD_ITEMS = [
  mkItem('sleek-kitchen-carcass', 'Kitchen and Dining', 'standard', 'kitchen-carcass', 'sqft', 326, 'Tandem carcass (Sleek Standard)', ['kitchen', 'utility'], 'Sleek standard carcass'),
  mkItem('sleek-kitchen-shutter', 'Kitchen and Dining', 'standard', 'kitchen-shutter', 'sqft', 1020, 'Laminate front shutter (Sleek Standard)', ['kitchen', 'utility'], 'Sleek standard laminate shutter'),
  mkItem('sleek-kitchen-top-cabinet', 'Kitchen and Dining', 'standard', 'kitchen-top-cabinet', 'sqft', 1450, 'Kitchen top cabinet (Sleek Standard)', ['kitchen', 'utility'], 'Sleek standard overhead cabinet'),
  mkItem('sleek-kitchen-loft', 'Kitchen and Dining', 'standard', 'kitchen-loft', 'sqft', 1150, 'Kitchen loft frame (Sleek Standard)', ['kitchen'], 'Sleek standard loft frame'),
  mkItem('sleek-kitchen-profile-door', 'Kitchen and Dining', 'standard', 'kitchen-profile-door', 'nos', 3500, 'Profile shutter (Sleek Standard)', ['kitchen'], 'Sleek aluminium profile glass shutter'),
  mkItem('sleek-kitchen-matrixbox', 'Kitchen and Dining', 'standard', 'kitchen-matrixbox', 'nos', 6240, 'Matrixbox drawer (Sleek Standard)', ['kitchen'], 'Sleek soft-close tandem drawer'),
];

export function buildSeedCatalog() {
  return [...RATE_CARD_2026_ITEMS, ...SLEEK_STANDARD_ITEMS].map((it) => ({
    ...it,
    rooms: [...it.rooms],
  }));
}

// Appendix B.2 starter spec options (0% placeholder rate adjustments)
export const STARTER_SPEC_OPTIONS = {
  carcass: [
    { label: 'BWP Ply 18mm', adjustPct: 0 },
    { label: 'BWR Ply 18mm', adjustPct: 0 },
    { label: 'HDHMR', adjustPct: 0 },
  ],
  shutter: [
    { label: 'Laminate', adjustPct: 0 },
    { label: 'High Gloss Laminate', adjustPct: 0 },
    { label: 'Acrylic', adjustPct: 0 },
    { label: 'PU', adjustPct: 0 },
  ],
  handles: [
    { label: 'G-Profile', adjustPct: 0 },
    { label: 'Knob', adjustPct: 0 },
    { label: 'Handleless', adjustPct: 0 },
  ],
  hardware: [
    { label: 'Hafele Soft-Close', adjustPct: 0 },
    { label: 'Hettich', adjustPct: 0 },
    { label: 'Sleek', adjustPct: 0 },
    { label: 'Ebco', adjustPct: 0 },
  ],
  countertop: [
    { label: 'Quartz', adjustPct: 0 },
    { label: 'Granite', adjustPct: 0 },
  ],
  backsplash: [
    { label: 'Tiles', adjustPct: 0 },
    { label: 'Glass', adjustPct: 0 },
  ],
  lighting: [
    { label: 'Under-cabinet LED', adjustPct: 0 },
    { label: 'Profile light', adjustPct: 0 },
  ],
};

// Appendix B.3 Logical item -> Catalog groupKey
export const LOGICAL_TO_GROUPKEY = {
  matrixbox: 'kitchen-matrixbox',
  matrixboxGallery: 'kitchen-matrixbox-gallery',
  cutleryTray: 'kitchen-cutlery-tray',
  carcass: 'kitchen-carcass',
  shutter: 'kitchen-shutter',
  topCabinet: 'kitchen-top-cabinet',
  kitchenLoft: 'kitchen-loft',
  profileShutter: 'kitchen-profile-door',
  basket: 'kitchen-basket',
  stoneInstallQuartz: 'kitchen-platform-quartz',
  platformDemolition: 'kitchen-platform-demolition',
  plumbing: 'kitchen-plumbing',
  crockery: 'kitchen-crockery',
  crockeryGlassDoor: 'kitchen-crockery-glass-door',
  breakfastCounter: 'kitchen-breakfast-counter',
  wardrobe: 'bedroom-wardrobe',
  wardrobeLoft: 'bedroom-wardrobe-loft',
  bed: 'bedroom-bed',
  headboard: 'bedroom-headboard',
  sideTable: 'bedroom-side-table',
  studyTable: 'bedroom-study-table',
  shelves: 'bedroom-shelves',
  tvUnit: 'living-tv-unit',
  paneling: 'living-paneling',
  seating: 'living-seating',
  shoeRack: 'living-shoerack',
  safetyDoor: 'living-safety-door',
  hiddenDoor: 'living-hidden-door',
  falseCeiling: 'civil-false-ceiling',
  lightPoint: 'civil-light-point',
  painting: 'civil-painting-3bhk',
};

// Appendix C.1 Glossary (English + Hinglish)
export const GLOSSARY = [
  { term: 'Carcass', en: 'The box frame of a cabinet', hi: 'Cabinet ka dhancha' },
  { term: 'Shutter', en: 'The door or front panel', hi: 'Darwaza' },
  { term: 'Base unit', en: 'Floor cabinet under the counter', hi: 'Neeche ka cabinet' },
  { term: 'Wall unit / Top cabinet', en: 'Hanging overhead cabinet', hi: 'Upar ka cabinet' },
  { term: 'Loft', en: 'Storage above wall units or wardrobes', hi: 'Upar ka loft storage' },
  { term: 'Tall / pantry unit', en: 'Full-height storage cabinet', hi: 'Lamba storage' },
  { term: 'Drawer unit / Matrixbox / Tandem', en: 'Pull-out drawers on soft-close runners', hi: 'Drawer wala cabinet' },
  { term: 'Gallery set', en: 'Rails that turn a deep drawer into a high-side shelf', hi: 'Drawer ke upar rail' },
  { term: 'Hob', en: 'The built-in cooktop', hi: 'Chulha' },
  { term: 'Chimney', en: 'Kitchen exhaust hood', hi: 'Chimney' },
  { term: 'Corner unit / Magic corner', en: 'Cabinet that uses the corner turn', hi: 'Corner cabinet' },
  { term: 'Profile shutter', en: 'Aluminium-frame glass door', hi: 'Glass wala darwaza' },
  { term: 'Filler panel', en: 'Closes a small edge gap cleanly', hi: 'Gap band karne wali patti' },
  { term: 'Run', en: 'One straight stretch of cabinets along a wall', hi: 'Ek taraf ki line' },
  { term: 'Modular vs Basic', en: 'Factory-made precision units vs carpenter-made on site', hi: 'Factory modular vs site carpenter' },
];

export const DEFAULT_DESIGN_RULES = {
  baseH: 2.5,
  baseD: 2.0,
  upperH: 2.5,
  upperD: 1.0,
  upperElevation: 4.5,
  loftH: 2.0,
  loftD: 2.0,
  loftMinCeilingFt: 9.0,
  tallH: 7.0,
  tallD: 2.0,
  cornerDepth: 2.0,
  drawerEveryFt: 3.0,
  gallerySetsPerDrawer: 0.8,
  carcassFactor: 0.92,
  hingeSqftPerUnit: 3.2,
  lightPointsPerSqft: 0.105,
  enableStoneDefault: true,
  enableDemolitionDefault: true,
  enablePlumbingOptional: true,
};

export const DEFAULT_SETTINGS = {
  company: {
    name: 'Mak Tech Kitchen',
    tagline: 'Modular Kitchens & Custom Home Interiors',
    phone: '',
    email: '',
    gstin: '',
    address: 'Dhanori, Pune, Maharashtra',
    logoDataUrl: '',
    brandColor: '#6B2D3F',
  },
  defaults: {
    gstEnabled: false,
    gstPercent: 18,
    validityDays: 15,
    displayUnit: 'ftin',
    paymentSchedule: [
      { label: 'Booking & design confirmation', percent: 10 },
      { label: 'Material procurement & production', percent: 40 },
      { label: 'Delivery & site installation', percent: 40 },
      { label: 'Final handover & completion', percent: 10 },
    ],
    terms: [
      'Prices are valid for 15 days from the estimate date.',
      'Final billing will be based on actual site measurements verified before production.',
      'Delivery timeline is 35–45 working days from final design sign-off and production advance.',
      'Any electrical, civil or plumbing alterations outside this scope will be billed separately.',
    ],
    inclusions: [
      'Factory-finished modular woodwork as per selected material specifications',
      'Soft-close hardware and installation at site',
      '1mm fabric laminate on all interior surfaces',
      'Floor protection and post-work deep cleaning',
    ],
    exclusions: [
      'Quartz / granite stone slab material cost',
      'Kitchen appliances (hob, chimney, oven, fridge, sink & tap)',
      'Loose furniture, curtains, soft furnishings and light fixtures',
      'Government taxes / GST unless enabled in estimate summary',
    ],
  },
  designRules: { ...DEFAULT_DESIGN_RULES },
  ai: {
    geminiApiKey: '',
    fastModel: 'gemini-3.5-flash-lite',
    accurateModel: 'gemini-3.8-flash',
  },
  catalogMapping: {},
  seeded: false,
  lastBackupAt: null,
};
