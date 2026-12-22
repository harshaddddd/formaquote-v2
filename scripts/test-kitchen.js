import { autoLayoutKitchen, billKitchen } from '../src/core/kitchen.js';
import { planRuns } from '../src/core/runs.js';
import { rowTotal } from '../src/core/rowOps.js';
import { computeTotals } from '../src/core/money.js';

let pass = 0; let fail = 0;
const eq = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); ok ? pass++ : fail++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '  got ' + JSON.stringify(got) + ' want ' + JSON.stringify(want))); };
const K = (room, brief, ceilingFt = 10) => { const plan = planRuns(room); return { plan, res: autoLayoutKitchen({ runs: plan.runs, ceilingFt, brief: brief || {} }) }; };

// GOLDEN: L-kitchen in an 11.5 x 6 ft room: wall N 11.5 ft (main), wall E 6 ft (4 ft net after the 2 ft corner), ceiling 10 ft
const { plan, res } = K({ widthFt: 11.5, lengthFt: 6, layout: 'L' }, { baskets: 2, profileShutters: 2 });
const seq = (row) => res.runs.map((r) => r.rows[row].map((m) => m.kind + ':' + m.width));
eq('plan: main N, return E', plan.runs.map((r) => [r.side, r.role, r.cornerEnd]), [['N', 'main', 'end'], ['E', 'return', 'start']]);
eq('net run lengths', res.runs.map((r) => r.netFt), [11.5, 4]);
eq('base row run N (corner sits at its END, next to wall E)', seq('base')[0], ['base-sink:3', 'base-hob:2.5', 'base-drawer:2', 'base-shutter:1', 'base-corner:3']);
eq('base row run E (starts after the corner)', seq('base')[1], ['base-drawer:2', 'base-basket:2']);
eq('every base row covers its run exactly', res.runs.map((r) => rowTotal(r.rows.base)), [11.5, 4]);
eq('every upper row covers its run exactly', res.runs.map((r) => rowTotal(r.rows.upper)), [11.5, 4]);
eq('every loft row covers its run exactly', res.runs.map((r) => rowTotal(r.rows.loft)), [11.5, 4]);
eq('loft depth equals upper depth (no stepped slabs)', [res.runs[0].rows.loft[0].depth, res.runs[0].rows.upper[0].depth], [1, 1]);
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

const RATE = { shutter: 850, topCabinet: 1415, loft: 960, carcass: 960, matrixbox: 7700, matrixboxGallery: 1355, cutleryTray: 1695, basket: 5100, profileShutter: 4745 };
const items = Object.keys(RATE).map((k) => ({ id: k, title: k, unit: b[k].unit, dims: b[k].unit === 'sqft' ? { length: b[k].qty, height: 1 } : {}, nos: b[k].unit === 'sqft' ? 1 : b[k].qty, rate: RATE[k] }));
items.push({ id: 'quartz', title: 'quartz', unit: 'lumpsum', nos: 1, rate: 37300 });
eq('GOLDEN kitchen total (whole-rupee lines)', computeTotals({ rooms: [{ id: 'k', name: 'Kitchen', items, discount: 0, lumpsumOverride: null, includeInTotal: true }], adjustments: {} }).grandTotal, 288294);

const straight = K({ widthFt: 10, lengthFt: 8, layout: 'straight' }).res;
eq('straight: no deduction, covered exactly', [straight.runs[0].netFt, rowTotal(straight.runs[0].rows.base)], [10, 10]);
const u = K({ widthFt: 8, lengthFt: 10, layout: 'U' }).res;
eq('U: nets 8/8/8 and every base row exact', [u.runs.map((r) => r.netFt), u.runs.map((r) => rowTotal(r.rows.base))], [[8, 8, 8], [8, 8, 8]]);
eq('U: two corner units, one at each end of the main run', [u.runs[0].rows.base[0].kind, u.runs[0].rows.base[u.runs[0].rows.base.length - 1].kind], ['base-corner', 'base-corner']);
const low = K({ widthFt: 10, lengthFt: 8, layout: 'straight' }, {}, 8.5).res;
eq('low ceiling: no loft', low.runs[0].rows.loft.length, 0);
const nine = K({ widthFt: 10, lengthFt: 8, layout: 'straight' }, {}, 9).res;
eq('9 ft ceiling: loft stretches to the ceiling (no slot)', nine.runs[0].rows.loft[0].height, 2);
const tall = K({ widthFt: 10, lengthFt: 8, layout: 'straight' }, {}, 9.3).res;
eq('9.3 ft ceiling: loft stretches 2.0 -> 2.3 instead of leaving a 0.3 ft slot', tall.runs[0].rows.loft[0].height, 2.3);
const tiny = K({ widthFt: 5, lengthFt: 4, layout: 'straight' }).res;
eq('too-short run warns instead of overflowing', [tiny.warnings.length > 0, rowTotal(tiny.runs[0].rows.base) <= 5], [true, true]);

console.log('\n' + (fail ? fail + ' FAILED' : 'ALL ' + pass + ' PASSED'));
process.exit(fail ? 1 : 0);
