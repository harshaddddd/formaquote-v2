// scripts/test-kitchen.js
import { autoLayoutKitchen, billKitchen } from '../src/core/kitchen.js';
import { rowTotal } from '../src/core/rowOps.js';
import { computeTotals } from '../src/core/money.js';

let pass = 0; let fail = 0;
const eq = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); ok ? pass++ : fail++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '  got ' + JSON.stringify(got) + ' want ' + JSON.stringify(want))); };

// GOLDEN: L-kitchen, wall A 11.5 ft, wall B 6 ft (4 ft net after the 2 ft corner), ceiling 10 ft
const res = autoLayoutKitchen({ layout: 'L', runLengths: [11.5, 6], ceilingFt: 10, brief: { baskets: 2, profileShutters: 2 } });
const seq = (row) => res.runs.map((r) => r.rows[row].map((m) => m.kind + ':' + m.width));
eq('net run lengths', res.runs.map((r) => r.netFt), [11.5, 4]);
eq('base row run A', seq('base')[0], ['base-corner:3', 'base-sink:3', 'base-hob:2.5', 'base-drawer:2', 'base-shutter:1']);
eq('base row run B', seq('base')[1], ['base-drawer:2', 'base-basket:2']);
eq('every base row covers its run exactly', res.runs.map((r) => rowTotal(r.rows.base)), [11.5, 4]);
eq('every upper row covers its run exactly', res.runs.map((r) => rowTotal(r.rows.upper)), [11.5, 4]);
eq('every loft row covers its run exactly', res.runs.map((r) => rowTotal(r.rows.loft)), [11.5, 4]);
eq('no warnings', res.warnings, []);
const b = billKitchen(res);
eq('shutter sqft + readable expression', [b.shutter.qty, b.shutter.expr], [38.75, '15.5*2.5']);
eq('top cabinet', [b.topCabinet.qty, b.topCabinet.expr], [38.75, '15.5*2.5']);
eq('loft', [b.loft.qty, b.loft.expr], [31, '15.5*2']);
eq('carcass', b.carcass.qty, 71);
eq('drawers (Matrixbox)', b.matrixbox.qty, 5);
eq('gallery sets', b.matrixboxGallery.qty, 4);
eq('cutlery tray', b.cutleryTray.qty, 1);
eq('baskets', b.basket.qty, 2);
eq('profile shutters', b.profileShutter.qty, 2);

// price the golden kitchen with Rate Card 2026 (premium tier, quartz installation ON, plumbing OFF, new flat)
const RATE = { shutter: 850, topCabinet: 1415, loft: 960, carcass: 960, matrixbox: 7700, matrixboxGallery: 1355, cutleryTray: 1695, basket: 5100, profileShutter: 4745 };
const items = Object.keys(RATE).map((k) => ({ id: k, title: k, unit: b[k].unit, dims: b[k].unit === 'sqft' ? { length: b[k].qty, height: 1 } : {}, nos: b[k].unit === 'sqft' ? 1 : b[k].qty, rate: RATE[k] }));
items.push({ id: 'quartz', title: 'quartz', unit: 'lumpsum', nos: 1, rate: 37300 });
const t = computeTotals({ rooms: [{ id: 'k', name: 'Kitchen', items, discount: 0, lumpsumOverride: null, includeInTotal: true }], adjustments: {} });
eq('GOLDEN kitchen total (whole-rupee lines)', t.grandTotal, 288294);

// other layouts
const straight = autoLayoutKitchen({ layout: 'straight', runLengths: [10], ceilingFt: 10, brief: {} });
eq('straight: no deduction, covered exactly', [straight.runs[0].netFt, rowTotal(straight.runs[0].rows.base)], [10, 10]);
const u = autoLayoutKitchen({ layout: 'U', runLengths: [11.5, 6, 6], ceilingFt: 10, brief: {} });
eq('U: nets 11.5/4/4 and all rows exact', [u.runs.map((r) => r.netFt), u.runs.map((r) => rowTotal(r.rows.base))], [[11.5, 4, 4], [11.5, 4, 4]]);
eq('U: two corner units', u.runs.flatMap((r) => r.rows.base).filter((m) => m.kind === 'base-corner').length, 2);
const low = autoLayoutKitchen({ layout: 'straight', runLengths: [10], ceilingFt: 8.5, brief: {} });
eq('low ceiling: no loft', low.runs[0].rows.loft.length, 0);
const tiny = autoLayoutKitchen({ layout: 'straight', runLengths: [5], ceilingFt: 10, brief: {} });
eq('too-short run warns instead of overflowing', [tiny.warnings.length > 0, rowTotal(tiny.runs[0].rows.base) <= 5], [true, true]);

console.log('\n' + (fail ? fail + ' FAILED' : 'ALL ' + pass + ' PASSED'));
process.exit(fail ? 1 : 0);
