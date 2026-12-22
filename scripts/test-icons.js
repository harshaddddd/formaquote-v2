// scripts/test-icons.js — Tests for auto-generated module palette icons (moduleIcon.js).
import { MODULE_CATALOG_LIST } from '../src/core/moduleCatalog.js';
import { moduleIconShapes, iconGlyphFor, shortLabelFor } from '../src/core/moduleIcon.js';

let pass = 0;
let fail = 0;
const eq = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  ok ? pass++ : fail++;
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '  got ' + JSON.stringify(got) + ' want ' + JSON.stringify(want)));
};

// 1. Every catalog kind returns non-empty shapes and a valid viewBox
const allValid = MODULE_CATALOG_LIST.every((def) => {
  const icon = moduleIconShapes(def.kind);
  const parts = String(icon.viewBox || '').split(' ').map(Number);
  return icon.shapes.length > 0 && parts.length === 4 && parts.every(Number.isFinite) && parts[2] > 0 && parts[3] > 0;
});
eq(`all ${MODULE_CATALOG_LIST.length} catalog kinds return valid icons & viewBox`, allValid, true);

// 2. Cabinet kinds show at least one visible front opening shape (no blank faces)
const cabKinds = [
  'base-corner', 'base-sink', 'base-hob', 'base-drawer', 'base-basket', 'base-shutter',
  'upper-shutter', 'upper-glass', 'loft-shutter', 'ward-hinged', 'ward-sliding', 'ward-drawer',
];
const noBlankCabs = cabKinds.every((k) =>
  moduleIconShapes(k).shapes.some((s) => ['door', 'drawer', 'glass', 'louver', 'basket', 'mirror'].includes(s.kind))
);
eq('all cabinet icons show doors/drawers/glass/baskets (no blank faces)', noBlankCabs, true);

// 3. Exact counts from moduleParts / U4 door rule
eq('base-drawer icon has 3 drawer fronts', moduleIconShapes('base-drawer').shapes.filter((s) => s.kind === 'drawer').length, 3);
eq('base-basket icon has 2 baskets', moduleIconShapes('base-basket').shapes.filter((s) => s.kind === 'basket').length, 2);
eq('upper-shutter (2 ft) has 2 doors', moduleIconShapes('upper-shutter').shapes.filter((s) => s.kind === 'door').length, 2);
eq('base-pullout (1 ft) has 1 door', moduleIconShapes('base-pullout').shapes.filter((s) => s.kind === 'door').length, 1);

// 4. Special kitchen visual cues
eq('base-sink contains sink shape', moduleIconShapes('base-sink').shapes.some((s) => s.kind === 'sink'), true);
eq('base-hob contains hob shape', moduleIconShapes('base-hob').shapes.some((s) => s.kind === 'hob'), true);
eq('upper-glass contains glass shape', moduleIconShapes('upper-glass').shapes.some((s) => s.kind === 'glass'), true);

// 5. Bed uses plan view with mattress + pillow
const bedIcon = moduleIconShapes('bed');
eq('bed uses top-down plan view', bedIcon.view, 'plan');
eq('bed has mattress and pillow', [bedIcon.shapes.some((s) => s.kind === 'mattress'), bedIcon.shapes.some((s) => s.kind === 'pillow')], [true, true]);

// 6. Placeholders are dashed
eq('base-fridge placeholder is dashed', moduleIconShapes('base-fridge').shapes.every((s) => s.dash === '3 2'), true);
eq('upper-chimney placeholder is dashed', moduleIconShapes('upper-chimney').shapes.every((s) => s.dash === '3 2'), true);

// 7. Every shape fits strictly inside its viewBox
const allInBox = MODULE_CATALOG_LIST.every((def) => {
  const icon = moduleIconShapes(def.kind);
  const [vx, vy, vw, vh] = icon.viewBox.split(' ').map(Number);
  return icon.shapes.every(
    (s) => s.x >= vx - 0.02 && s.y >= vy - 0.02 && s.x + s.w <= vx + vw + 0.02 && s.y + s.h <= vy + vh + 0.02
  );
});
eq('every icon shape stays inside its viewBox', allInBox, true);

// 8. Every kind has a shortLabel and glyph name
const allMeta = MODULE_CATALOG_LIST.every((def) => Boolean(shortLabelFor(def)) && Boolean(iconGlyphFor(def.kind)));
eq('every kind has a shortLabel and glyph name', allMeta, true);

// 9. Memoised cache returns identical reference
eq('moduleIconShapes is memoised', moduleIconShapes('base-sink') === moduleIconShapes('base-sink'), true);

console.log('\n' + (fail ? fail + ' FAILED' : 'ALL ' + pass + ' PASSED'));
process.exit(fail ? 1 : 0);
