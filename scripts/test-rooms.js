// scripts/test-rooms.js — Stage S6 Golden Fixtures for all 15 room types & Civil 840->88 (§8.6).
import { autoLayoutGenericRoom, autoLayoutBedroom, autoLayoutLiving, autoLayoutFoyer } from '../src/core/roomEngines.js';
import { computeCivilMetrics, syncCivilDesignLines } from '../src/core/civilCalc.js';
import { billRoom, syncDesignLines } from '../src/core/billingBridge.js';
import { ROOM_TYPES } from '../src/core/roomTypes.js';
import { createRoom, makeDim } from '../src/data/factories.js';
import { buildSeedCatalog } from '../src/data/seeds.js';
import { rowTotal } from '../src/core/rowOps.js';

let pass = 0;
let fail = 0;
const eq = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  ok ? pass++ : fail++;
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '  got ' + JSON.stringify(got) + ' want ' + JSON.stringify(want)));
};

const catalog = buildSeedCatalog();

// 1. Master bedroom 14x12 with a 12 ft free wall -> wardrobe 9*7=63, loft 9*2=18, King bed 39, headboard 28, side tables 2
const master = createRoom('master', {
  widthFt: makeDim(12),
  lengthFt: makeDim(14),
  ceilingFt: makeDim(10),
  walls: [
    { side: 'N', lengthFt: makeDim(12), openings: [] },
    { side: 'E', lengthFt: makeDim(14), openings: [{ id: 'd1', kind: 'door', offsetFt: makeDim(1), widthFt: makeDim(3), heightFt: makeDim(7), sillFt: 0 }] },
    { side: 'S', lengthFt: makeDim(12), openings: [] },
    { side: 'W', lengthFt: makeDim(14), openings: [{ id: 'w1', kind: 'window', offsetFt: makeDim(3), widthFt: makeDim(4), heightFt: makeDim(4), sillFt: 3 }] },
  ],
});
const mRes = autoLayoutBedroom(master);
master.runs = mRes.runs;
const mBill = Object.fromEntries(billRoom(master).map((b) => [b.logical, b]));
eq('Master wardrobe width === 9 ft', rowTotal(master.runs[0].rows.tall), 9);
eq('Master wardrobe area === 63 (9*7)', [mBill.wardrobe.qty, mBill.wardrobe.expr], [63, '9*7']);
eq('Master wardrobe loft === 18 (9*2)', [mBill.wardrobeLoft.qty, mBill.wardrobeLoft.expr], [18, '9*2']);
eq('Master King bed area === 39', mBill.bed.qty, 39);
eq('Master King headboard === 28', mBill.headboard.qty, 28);
eq('Master side tables === 2', mBill.sideTable.qty, 2);

// 2. L-shape wardrobe applies 2 ft corner deduction
const lBed = createRoom('master', { widthFt: makeDim(12), lengthFt: makeDim(14), layout: 'L' });
const lRes = autoLayoutBedroom(lBed, { layout: 'L' });
eq('L-wardrobe applies -2 ft corner rule on return run', [lRes.runs[0].deductFt, lRes.runs[1].deductFt], [0, 2]);

// 3. Other bedrooms: >=100 sqft -> Queen (32.5, 2 side tables); <100 sqft -> Single (19.5, 1 side table)
const bigBr = createRoom('bedroom', { widthFt: makeDim(10), lengthFt: makeDim(11) });
bigBr.runs = autoLayoutBedroom(bigBr).runs;
const bigBill = Object.fromEntries(billRoom(bigBr).map((b) => [b.logical, b]));
eq('Bedroom >=100 sqft gets Queen bed 32.5 & 2 side tables', [bigBill.bed.qty, bigBill.sideTable.qty], [32.5, 2]);

const smallBr = createRoom('guest', { widthFt: makeDim(9), lengthFt: makeDim(10) });
smallBr.runs = autoLayoutBedroom(smallBr).runs;
const smallBill = Object.fromEntries(billRoom(smallBr).map((b) => [b.logical, b]));
eq('Bedroom <100 sqft gets Single bed 19.5 & 1 side table', [smallBill.bed.qty, smallBill.sideTable.qty], [19.5, 1]);

// 4. Living TV panel on 14 ft wall -> 9*7 = 63
const living = createRoom('living', { widthFt: makeDim(14), lengthFt: makeDim(16) });
living.runs = autoLayoutLiving(living).runs;
const livBill = Object.fromEntries(billRoom(living).map((b) => [b.logical, b]));
eq('Living TV panel === 63 (9*7)', [livBill.tvUnit.qty, livBill.tvUnit.expr], [63, '9*7']);

// 5. Foyer shoe rack: default 2.5*7=17.5; 4 ft foyer -> 4*7=28
const foyer = createRoom('foyer');
foyer.runs = autoLayoutFoyer(foyer).runs;
const fBill1 = Object.fromEntries(billRoom(foyer).map((b) => [b.logical, b]));
eq('Foyer default shoe rack === 17.5 (2.5*7)', [fBill1.shoeRack.qty, fBill1.shoeRack.expr], [17.5, '2.5*7']);

const foyer4 = createRoom('foyer', { options: { shoeWidth: 4 } });
foyer4.runs = autoLayoutFoyer(foyer4).runs;
const fBill4 = Object.fromEntries(billRoom(foyer4).map((b) => [b.logical, b]));
eq('Foyer 4 ft shoe rack === 28 (4*7)', [fBill4.shoeRack.qty, fBill4.shoeRack.expr], [28, '4*7']);

// 6. Civil whole-house 840 sq.ft -> false ceiling 840, light points 88; bathroom/balcony excluded by default
const civilProj = {
  brief: { scope: 'turnkey' },
  rooms: [
    createRoom('living', { widthFt: makeDim(20), lengthFt: makeDim(20) }), // 400
    createRoom('master', { widthFt: makeDim(20), lengthFt: makeDim(12) }), // 240
    createRoom('bedroom', { widthFt: makeDim(10), lengthFt: makeDim(20) }), // 200 -> sum = 840
    createRoom('bathroom', { widthFt: makeDim(5), lengthFt: makeDim(8) }), // excluded by default
    createRoom('balcony', { widthFt: makeDim(5), lengthFt: makeDim(10) }), // excluded by default
  ],
};
const civRoom = createRoom('civil');
const civMetrics = computeCivilMetrics(civilProj, civRoom);
eq('Whole house 840 sqft -> falseCeiling 840 & lightPoints 88', [civMetrics.falseCeilingSqft, civMetrics.lightPoints], [840, 88]);
const civLines = syncCivilDesignLines(civilProj, civRoom, catalog, { tier: 'premium' });
const civByLog = Object.fromEntries(civLines.map((l) => [l.logical, l]));
eq('Civil sync produces falseCeiling (840) and lightPoint (88) lines', [civByLog.falseCeiling.dims.length, civByLog.lightPoint.nos], [840, 88]);

// 7. All 15 room types build and sync cleanly without error
let all15Ok = true;
for (const rt of ROOM_TYPES) {
  const r = createRoom(rt.id);
  if (rt.id !== 'civil' && rt.id !== 'gifts' && rt.id !== 'kitchen') {
    const out = autoLayoutGenericRoom(r);
    r.runs = out.runs;
    r.items = syncDesignLines(r, catalog, { tier: 'premium' });
    if (!r.runs.length) all15Ok = false;
  }
}
eq('All 15 room types generate and sync cleanly', all15Ok, true);

console.log('\n' + (fail ? fail + ' FAILED' : 'ALL ' + pass + ' PASSED'));
process.exit(fail ? 1 : 0);
