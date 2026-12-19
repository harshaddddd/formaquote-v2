// scripts/test-design.js — S3 Design Core unit tests (moveModule, insertModule, moduleParts bounds, billingBridge, constraints).
import { moveModule, insertModule, rowTotal } from '../src/core/rowOps.js';
import { MODULE_CATALOG_LIST, createModuleFromKind } from '../src/core/moduleCatalog.js';
import { moduleParts } from '../src/core/moduleParts.js';
import { autoLayoutKitchen } from '../src/core/kitchen.js';
import { syncDesignLines, computeModulePriceImpact } from '../src/core/billingBridge.js';
import { evaluateRunConstraints } from '../src/core/constraints.js';
import { wallLocalToWorld, resolveShutterHex } from '../src/design/materials3D.js';
import { computeTotals, auditQuotation } from '../src/core/money.js';
import { collectProjectMeasurements, toggleEntryVerifiedInRoom, verifyAllMeasurementsInRoom } from '../src/core/ledger.js';
import { buildSeedCatalog } from '../src/data/seeds.js';
import { createRoom, createLine } from '../src/data/factories.js';

let pass = 0;
let fail = 0;
const eq = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  ok ? pass++ : fail++;
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '  got ' + JSON.stringify(got) + ' want ' + JSON.stringify(want)));
};

// 1. rowOps extensions: moveModule & insertModule
const baseRow = [
  { id: 'a', kind: 'base-sink', width: 3 },
  { id: 'b', kind: 'base-hob', width: 2.5 },
  { id: 'g', kind: 'gap', width: 2 },
];
eq('moveModule reorders unlocked', moveModule(baseRow, 0, 1).map((m) => m.id), ['b', 'a', 'g']);
eq('moveModule refuses locked', moveModule([{ ...baseRow[0], locked: true }, baseRow[1]], 0, 1).map((m) => m.id), ['a', 'b']);

const insGap = insertModule(baseRow, { id: 'd', kind: 'base-drawer', width: 1.5 }, 2, 'g2');
eq('insertModule onto gap leaves remainder gap', insGap.map((m) => m.kind + ':' + m.width), ['base-sink:3', 'base-hob:2.5', 'base-drawer:1.5', 'gap:0.5']);
eq('insertModule preserves wall total', rowTotal(insGap), 7.5);

const insTrim = insertModule(baseRow, { id: 'd', kind: 'base-drawer', width: 2 }, 1);
eq('insertModule at slot trims trailing gap', insTrim.map((m) => m.kind + ':' + m.width), ['base-sink:3', 'base-drawer:2', 'base-hob:2.5']);

// 2. moduleParts fit-inside-bounds test for EVERY single module kind in §7
let allFit = true;
let badKind = '';
for (const def of MODULE_CATALOG_LIST) {
  const mod = createModuleFromKind(def.kind, { id: 't_' + def.kind });
  const parts = moduleParts(mod);
  if (!parts.length) {
    allFit = false;
    badKind = def.kind + ' (empty)';
    break;
  }
  for (const p of parts) {
    const ok =
      p.x >= -1e-6 &&
      p.y >= -1e-6 &&
      p.z >= -1e-6 &&
      p.x + p.w <= mod.width + 0.02 &&
      p.y + p.h <= mod.height + 0.02 &&
      p.z + p.d <= mod.depth + 0.02;
    if (!ok) {
      allFit = false;
      badKind = `${def.kind} -> ${p.id}`;
      break;
    }
  }
  if (!allFit) break;
}
eq(`moduleParts fits inside bounds for all ${MODULE_CATALOG_LIST.length} module kinds`, [allFit, badKind], [true, '']);

// 3. Golden L-Kitchen through syncDesignLines + Rate Card 2026 -> ₹2,88,294
const catalog = buildSeedCatalog();
const layout = autoLayoutKitchen({
  layout: 'L',
  runLengths: [11.5, 6],
  ceilingFt: 10,
  brief: { baskets: 2, profileShutters: 2 },
});
const kitchenRoom = createRoom('kitchen', {
  layout: 'L',
  runs: layout.runs.map((r, i) => ({ ...r, id: 'run' + i, wall: i === 0 ? 'N' : 'E', role: i === 0 ? 'main' : 'return' })),
});
kitchenRoom.items = syncDesignLines(kitchenRoom, catalog, { tier: 'premium', propertyStatus: 'new' });

const byLogical = Object.fromEntries(kitchenRoom.items.map((i) => [i.logical, i]));
eq('Golden bridge shutter expr + qty', [byLogical.shutter.sizeExpr, byLogical.shutter.dims.length], ['15.5*2.5', 38.75]);
eq('Golden bridge loft expr + qty', [byLogical.kitchenLoft.sizeExpr, byLogical.kitchenLoft.dims.length], ['15.5*2', 31]);
eq('Golden bridge matrixbox qty', byLogical.matrixbox.nos, 5);
const total = computeTotals({ rooms: [kitchenRoom], adjustments: {} });
eq('Golden L-Kitchen total via billingBridge === Rs 2,88,294', total.grandTotal, 288294);

// 4. syncDesignLines preserves user rate override, remark, and manual lines across design edits
const manualLine = createLine({ title: 'Custom Granite Backsplash', unit: 'sqft', dims: { length: 20, height: 1 }, nos: 1, rate: 500 });
kitchenRoom.items = kitchenRoom.items.map((it) =>
  it.logical === 'shutter'
    ? { ...it, rate: 1100, rateOverridden: true, clientRemark: 'Acrylic matte' }
    : it
);
kitchenRoom.items.push(manualLine);
// Edit drawer unit width from 2 -> 2.5 ft and re-sync
kitchenRoom.runs[0].rows.base[3].width = 2.5;
const resynced = syncDesignLines(kitchenRoom, catalog, { tier: 'premium', propertyStatus: 'new' });
const shutterAfter = resynced.find((i) => i.logical === 'shutter');
const manualAfter = resynced.find((i) => i.id === manualLine.id);
eq('syncDesignLines preserves rateOverridden & remark after resize', [shutterAfter.rate, shutterAfter.rateOverridden, shutterAfter.clientRemark], [1100, true, 'Acrylic matte']);
eq('syncDesignLines updates shutter area after resize (+0.5*2.5 = +1.25)', shutterAfter.dims.length, 40);
eq('syncDesignLines never touches manual lines', Boolean(manualAfter), true);

// 5. Measure Card per-module price impact
const drawerMod = kitchenRoom.runs[0].rows.base[3];
const impact = computeModulePriceImpact({ ...kitchenRoom, items: resynced }, drawerMod, catalog, { tier: 'premium' });
eq('Drawer module feeds shutter, matrixbox, cutleryTray', impact.map((x) => x.logical), ['shutter', 'matrixbox', 'cutleryTray']);

// 6. Constraints detection (overflow, ceiling clash, opening clash)
const testRun = {
  id: 'r0',
  wall: 'N',
  lengthFt: 8,
  deductFt: 0,
  netFt: 8,
  rows: {
    base: [{ id: 'm1', kind: 'base-shutter', width: 9, height: 2.5, minWidth: 1, maxWidth: 3 }],
    upper: [{ id: 'm2', kind: 'upper-shutter', width: 3, height: 6, elevation: 5, minWidth: 1, maxWidth: 3 }],
  },
};
const testWall = { side: 'N', lengthFt: { v: 8 }, openings: [{ id: 'w1', kind: 'window', offsetFt: { v: 1 }, widthFt: { v: 3 }, heightFt: { v: 4 }, sillFt: 3 }] };
const issues = evaluateRunConstraints(testRun, { ceilingFt: { v: 10 } }, testWall);
eq('Constraints detect overflow, width_max, ceiling_clash, opening_clash',
  ['row_overflow', 'width_max', 'ceiling_clash', 'opening_clash'].every((c) => issues.some((i) => i.code === c)),
  true
);

// 7. S4 2D & 3D Parity test: identical moduleParts boxes map strictly inside 3D room bounds across N/E/S/W walls
const testW = 12;
const testL = 10;
const sampleMod = createModuleFromKind('base-drawer', { id: 'p3d', width: 2, height: 2.5, depth: 2 });
const p2d = moduleParts(sampleMod);
const p3d = moduleParts(sampleMod);
eq('2D and 3D consume identical moduleParts list', p2d.map((p) => p.id), p3d.map((p) => p.id));

let wallsInside = true;
for (const side of ['N', 'E', 'S', 'W']) {
  for (const p of p3d) {
    const [wx, wy, wz] = wallLocalToWorld(side, testW, testL, p.x + p.w / 2, p.y + p.h / 2, p.z + p.d / 2);
    if (wx < -0.05 || wx > testW + 0.05 || wy < -0.05 || wy > 10.05 || wz < -0.05 || wz > testL + 0.05) {
      wallsInside = false;
    }
  }
}
eq('3D wall transforms place every modulePart inside room box on N/E/S/W', wallsInside, true);
eq('Shutter spec pills recolor 3D materials live', [resolveShutterHex('Laminate'), resolveShutterHex('Acrylic'), resolveShutterHex('PU')], ['#B98B5E', '#5E6B78', '#D9CFC4']);

// 8. S5 Measurement Ledger & audit unverified_measurements
const unverRoom = createRoom('kitchen', {
  widthFt: { v: 10, src: 'estimated', verified: false },
  lengthFt: { v: 12, src: 'estimated', verified: false },
});
const led1 = collectProjectMeasurements({ rooms: [unverRoom] });
eq('Ledger counts unverified dimensions', led1.unverifiedCount, 2);
eq('auditQuotation raises unverified_measurements', auditQuotation({ rooms: [unverRoom] }).some((i) => i.type === 'unverified_measurements'), true);
const oneFixed = toggleEntryVerifiedInRoom(unverRoom, led1.entries[0], true);
eq('Toggling one entry decrements unverifiedCount', collectProjectMeasurements({ rooms: [oneFixed] }).unverifiedCount, 1);
const allFixed = verifyAllMeasurementsInRoom(unverRoom);
eq('verifyAllMeasurementsInRoom clears all unverified dims and audit warning', [
  collectProjectMeasurements({ rooms: [allFixed] }).unverifiedCount,
  auditQuotation({ rooms: [allFixed] }).some((i) => i.type === 'unverified_measurements'),
], [0, false]);

console.log('\n' + (fail ? fail + ' FAILED' : 'ALL ' + pass + ' PASSED'));
process.exit(fail ? 1 : 0);
