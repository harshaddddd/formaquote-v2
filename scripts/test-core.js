// scripts/test-core.js
import { parseLength, parseSize, formatLength } from '../src/core/measure.js';
import { resizeBoundary, resizeModule, splitModule, mergeModules, removeToGap, fitRowToLength, rowTotal } from '../src/core/rowOps.js';
import { applyCornerDeduction } from '../src/core/geometry.js';

let pass = 0; let fail = 0;
const eq = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  ok ? pass++ : fail++;
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '  got ' + JSON.stringify(got) + ' want ' + JSON.stringify(want)));
};
const ft = (s) => parseLength(s).ft;

[["10'6\"", 10.5], ["10'-6\"", 10.5], ["10'6", 10.5], ['10 ft 6 in', 10.5], ['10ft', 10], ['10.5', 10.5], ['12', 12], ['3.2m', 10.5],
 ['3200mm', 10.5], ['320cm', 10.5], ['126in', 10.5], ["5'6 1/2\"", 5.54], ["10'6 + 8' - 2'", 16.5], ["12'6\" - 2'", 10.5], ['2\' + 3\'', 5]]
  .forEach(([i, w]) => eq('parse ' + i, ft(i), w));
eq('parse abc is error', parseLength('abc').ok, false);
eq('parse empty is error', parseLength('').ok, false);
eq('parse negative is error', parseLength("2' - 5'").ok, false);
eq("size 10'6 x 7", parseSize("10'6 x 7"), [10.5, 7]);
eq('size 8 x 7 x 2', parseSize('8 x 7 x 2'), [8, 7, 2]);
eq('size 3200 x 2100mm', parseSize('3200 x 2100mm'), [10.5, 6.89]);
eq('size nonsense', parseSize('nonsense'), null);
[[10.5, "10'-6\""], [10, "10'"], [0.5, '6"'], [2.3333, "2'-4\""], [5.54, "5'-6 1/2\""], [0, '0"'], [9.0833, "9'-1\""]]
  .forEach(([v, w]) => eq('format ' + v, formatLength(v), w));
eq('format dec', formatLength(10.5, 'dec'), '10.5 ft');
eq('format mm', formatLength(10.5, 'mm'), '3200 mm');

const W = (arr) => arr.map((m) => m.width);
const row = [{ id: 'a', kind: 'base', width: 3, minWidth: 1 }, { id: 'b', kind: 'base', width: 2, minWidth: 1 }, { id: 'c', kind: 'base', width: 2.5, minWidth: 1 }];
eq('resizeBoundary +0.5', W(resizeBoundary(row, 0, 0.5)), [3.5, 1.5, 2.5]);
eq('resizeBoundary clamps at neighbour min', W(resizeBoundary(row, 0, 5)), [4, 1, 2.5]);
eq('resizeBoundary keeps total', rowTotal(resizeBoundary(row, 0, 0.5)), 7.5);
eq('resizeBoundary snaps to 3in', W(resizeBoundary(row, 0, 0.3)), [3.25, 1.75, 2.5]);
eq('resizeModule neighbour', W(resizeModule(row, 1, 3)), [3, 3, 1.5]);
eq('resizeModule last uses previous', W(resizeModule(row, 2, 3)), [3, 1.5, 3]);
eq('resizeModule free changes total', rowTotal(resizeModule(row, 1, 3, 'free')), 8.5);
eq('locked module cannot resize', W(resizeBoundary([{ ...row[0], locked: true }, row[1]], 0, 0.5)), [3, 2]);
eq('split', W(splitModule(row, 0, 'n1')), [1.5, 1.5, 2, 2.5]);
eq('split refuses tiny result', W(splitModule([{ id: 'x', kind: 'base', width: 1.5, minWidth: 1 }], 0, 'n2')), [1.5]);
eq('merge', W(mergeModules(row, 0)), [5, 2.5]);
const g = removeToGap(removeToGap(row, 0, 'g1'), 1, 'g2');
eq('removeToGap coalesces neighbouring gaps', g.map((m) => m.kind + ':' + m.width), ['gap:5', 'base:2.5']);
eq('fit grow adds gap', fitRowToLength(row, 8, 'g').row.map((m) => m.kind + ':' + m.width), ['base:3', 'base:2', 'base:2.5', 'gap:0.5']);
eq('fit shrink takes from last unlocked', W(fitRowToLength(row, 6, 'g').row), [3, 2, 1]);
eq('fit shrink reports overflow', fitRowToLength(row, 2, 'g').overflow, 1);

const L = applyCornerDeduction('L', [{ lengthFt: 11.5 }, { lengthFt: 6 }]);
eq('L corner deduction', L.map((r) => r.netFt), [11.5, 4]);
eq('L old-spec example 9x5', applyCornerDeduction('L', [{ lengthFt: 9 }, { lengthFt: 5 }]).map((r) => r.netFt), [9, 3]);
eq('U corner deduction', applyCornerDeduction('U', [{ lengthFt: 11.5 }, { lengthFt: 6 }, { lengthFt: 6 }]).map((r) => r.netFt), [11.5, 4, 4]);
eq('Parallel no deduction', applyCornerDeduction('parallel', [{ lengthFt: 10 }, { lengthFt: 10 }]).map((r) => r.netFt), [10, 10]);
eq('Straight no deduction', applyCornerDeduction('straight', [{ lengthFt: 10 }]).map((r) => r.netFt), [10]);

console.log('\n' + (fail ? fail + ' FAILED' : 'ALL ' + pass + ' PASSED'));
process.exit(fail ? 1 : 0);
