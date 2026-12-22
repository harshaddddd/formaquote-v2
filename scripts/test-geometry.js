import { SIDES, wallFrame, toWorld, boxOnFrame, oppositeSide, nextSide, prevSide } from '../src/core/frames.js';
import { planRuns, resolveLayout, frameForRun, freeSegments } from '../src/core/runs.js';
import { autoLayoutKitchen } from '../src/core/kitchen.js';
import { validateRoom, worldBoxes } from '../src/core/validate.js';
import { planBedroom } from '../src/core/bedroom.js';

let pass = 0; let fail = 0;
const eq = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); ok ? pass++ : fail++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '  got ' + JSON.stringify(got) + ' want ' + JSON.stringify(want))); };
const codes = (v) => v.issues.map((i) => i.code).sort();

// ---------- frames: the single source of truth for wall orientation ----------
const W = 8; const L = 10.33;
const start = { N: { x: 0, z: 0 }, E: { x: W, z: 0 }, S: { x: W, z: L }, W: { x: 0, z: L } };
const endc = { N: { x: W, z: 0 }, E: { x: W, z: L }, S: { x: 0, z: L }, W: { x: 0, z: 0 } };
SIDES.forEach((s) => {
  const f = wallFrame(s, W, L);
  eq('frame ' + s + ' starts at its start corner', { x: toWorld(f, 0).x, z: toWorld(f, 0).z }, start[s]);
  eq('frame ' + s + ' ends at the next wall\'s start corner', { x: toWorld(f, f.length).x, z: toWorld(f, f.length).z }, endc[s]);
  eq('frame ' + s + ' end corner = next wall start corner', endc[s], start[nextSide(s)]);
  const inward = toWorld(f, 0, 1);
  eq('frame ' + s + ' normal points INTO the room', inward.x >= 0 && inward.x <= W && inward.z >= 0 && inward.z <= L, true);
  // three.js group rotation consistency:  x' = x cos + z sin ;  z' = -x sin + z cos
  const g = toWorld(f, 3, 0); const c = Math.cos(f.rotY); const sn = Math.sin(f.rotY);
  const ok = [[0, 0], [2, 0], [0, 1.5], [2, 1.5]].every(([x, z]) => {
    const wx = g.x + (x * c + z * sn); const wz = g.z + (-x * sn + z * c); const t = toWorld(f, 3 + x, z);
    return Math.abs(wx - t.x) < 0.01 && Math.abs(wz - t.z) < 0.01;
  });
  eq('frame ' + s + ' rotY matches three.js group rotation', ok, true);
  const b = boxOnFrame(f, 1, 2, 2, 0, 2.5);
  eq('box on wall ' + s + ' stays inside the room', b.min.x >= 0 && b.max.x <= W && b.min.z >= 0 && b.max.z <= L, true);
});

// ---------- THE SCREENSHOT: room 8 x 10'4", PARALLEL was chosen ----------
const par = planRuns({ widthFt: 8, lengthFt: 10.33, layout: 'parallel' });
eq('PARALLEL gives two runs on OPPOSITE walls (not an L)', par.runs.map((r) => r.side).sort(), ['E', 'W']);
eq('parallel: full wall length, no corner deduction', par.runs.map((r) => [r.netFt, r.cornerEnd]), [[10.33, null], [10.33, null]]);
eq('parallel: aisle 4 ft, no issues', [par.aisle, par.issues.length], [4, 0]);
const L1 = planRuns({ widthFt: 8, lengthFt: 10.33, layout: 'L' });
eq('L: main is the longer wall E, return is N, corner at main START', L1.runs.map((r) => [r.side, r.role, r.cornerEnd, r.netFt]), [['E', 'main', 'start', 10.33], ['N', 'return', 'end', 6]]);
const U1 = planRuns({ widthFt: 8, lengthFt: 10.33, layout: 'U' });
eq('U: back wall N, returns E (starts after corner) and W (ends before corner)', U1.runs.map((r) => [r.side, r.role, r.u0, r.netFt, r.cornerEnd]), [['N', 'main', 0, 8, 'both'], ['E', 'return', 2, 8.33, 'start'], ['W', 'return', 0, 8.33, 'end']]);
eq('straight picks the longest wall', planRuns({ widthFt: 8, lengthFt: 10.33, layout: 'straight' }).runs.map((r) => r.side), ['E']);
eq('preferredMain overrides', planRuns({ widthFt: 8, lengthFt: 10.33, layout: 'straight', preferredMain: 'N' }).runs.map((r) => r.side), ['N']);
eq('too narrow parallel is reported', codes(planRuns({ widthFt: 6, lengthFt: 6, layout: 'parallel' })), ['AISLE_TOO_NARROW']);
const u6 = planRuns({ widthFt: 6, lengthFt: 6, layout: 'U' });
eq('U in a tiny room falls back to L with a reason', [u6.layout, codes(u6).includes('U_NEEDS_WIDER_ROOM')], ['L', true]);
eq('island in a small room falls back to straight', [planRuns({ widthFt: 8, lengthFt: 9, layout: 'island' }).layout, codes(planRuns({ widthFt: 8, lengthFt: 9, layout: 'island' }))], ['straight', ['ISLAND_NO_SPACE']]);
eq('allowed sides are respected', planRuns({ widthFt: 8, lengthFt: 10.33, layout: 'straight', allowed: ['N', 'S'] }).runs.map((r) => r.side), ['N']);

// ---------- one layout field: precedence ----------
eq('user choice beats the AI', resolveLayout({ userLayout: 'parallel', aiGuess: 'L', aiConfidence: 'high', widthFt: 8, lengthFt: 10 }), { layout: 'parallel', source: 'user' });
eq('AI guess used only when not low confidence', resolveLayout({ aiGuess: 'U', aiConfidence: 'medium', widthFt: 8, lengthFt: 10 }), { layout: 'U', source: 'plan' });
eq('low-confidence AI guess is ignored', resolveLayout({ aiGuess: 'U', aiConfidence: 'low', widthFt: 8, lengthFt: 10 }).source, 'auto');
eq('auto: small room is straight, bigger room is L', [resolveLayout({ widthFt: 5, lengthFt: 12 }).layout, resolveLayout({ widthFt: 8, lengthFt: 10 }).layout], ['straight', 'L']);
eq('"auto" typed by the user means auto', resolveLayout({ userLayout: 'auto', widthFt: 8, lengthFt: 10 }).source, 'auto');

// ---------- every layout must produce a VALID design (nothing outside the room, no collisions) ----------
const roomOf = (dims, layout, extra) => {
  const plan = planRuns({ ...dims, layout, ...(extra || {}) });
  const res = autoLayoutKitchen({ runs: plan.runs, ceilingFt: 10, brief: {} });
  return { room: { ...dims, ceilingFt: 10, walls: (extra && extra.walls) || {}, runs: res.runs }, plan };
};
[['8 x 10.33 parallel', { widthFt: 8, lengthFt: 10.33 }, 'parallel'], ['8 x 10.33 L', { widthFt: 8, lengthFt: 10.33 }, 'L'], ['8 x 10.33 U', { widthFt: 8, lengthFt: 10.33 }, 'U'],
 ['8 x 10.33 straight', { widthFt: 8, lengthFt: 10.33 }, 'straight'], ['11.5 x 6 L (golden)', { widthFt: 11.5, lengthFt: 6 }, 'L'], ['12 x 14 island', { widthFt: 12, lengthFt: 14 }, 'island'],
 ['10 x 12 L', { widthFt: 10, lengthFt: 12 }, 'L'], ['9 x 9 straight', { widthFt: 9, lengthFt: 9 }, 'straight']].forEach(([name, dims, layout]) => {
  const { room } = roomOf(dims, layout);
  const v = validateRoom(room);
  eq('VALID: ' + name, [v.ok, v.errors.map((e) => e.code)], [true, []]);
});
eq('island runs: island frame faces the main run', (() => {
  const { room } = roomOf({ widthFt: 12, lengthFt: 14 }, 'island');
  const main = worldBoxes(room).filter((b) => b.runId === room.runs[0].id && b.row === 'base');
  const isl = worldBoxes(room).filter((b) => b.runId === 'run-ISLAND');
  const mainFront = room.runs[0].side === 'E' ? Math.min(...main.map((b) => b.min.x)) : null;
  const islBack = room.runs[0].side === 'E' ? Math.max(...isl.map((b) => b.max.x)) : null;
  return mainFront !== null && islBack < mainFront - 3.9 && isl.length > 0;
})(), true);

// ---------- the validator catches the bugs seen in the screenshots ----------
const base = roomOf({ widthFt: 11.5, lengthFt: 6 }, 'L').room;
const shifted = { ...base, runs: base.runs.map((r, i) => (i === 1 ? { ...r, u0: r.u0 + 3, u1: r.u1 + 3 } : r)) };
eq('module sticking out of the room is an ERROR', validateRoom(shifted).errors.map((e) => e.code).includes('OUT_OF_ROOM'), true);
const noDeduct = { ...base, runs: base.runs.map((r, i) => (i === 1 ? { ...r, u0: 0, u1: 6, rows: { base: [{ id: 'x', kind: 'base-shutter', width: 6, height: 2.5 }], upper: [], loft: [] } } : r)) };
eq('two runs overlapping at the corner is a COLLISION', validateRoom(noDeduct).errors.map((e) => e.code).includes('COLLISION'), true);
const shortRow = { ...base, runs: base.runs.map((r, i) => (i === 0 ? { ...r, rows: { ...r.rows, base: r.rows.base.slice(1) } } : r)) };
eq('a row shorter than its run is ROW_LENGTH', validateRoom(shortRow).errors.map((e) => e.code).includes('ROW_LENGTH'), true);
const narrow = roomOf({ widthFt: 7, lengthFt: 10 }, 'parallel', { allowed: ['E', 'W'] }).room;
eq('narrow aisle warns', validateRoom(narrow).warnings.map((w) => w.code), ['AISLE_NARROW']);
const blocked = roomOf({ widthFt: 6.2, lengthFt: 10 }, 'parallel', { allowed: ['E', 'W'] }).room;
eq('blocked aisle is an error', validateRoom(blocked).errors.map((w) => w.code), ['AISLE_BLOCKED']);
const withDoor = { ...roomOf({ widthFt: 8, lengthFt: 10.33 }, 'parallel').room, walls: { E: { openings: [{ kind: 'door', offsetFt: 4, widthFt: 3 }] }, W: { openings: [{ kind: 'window', offsetFt: 3, widthFt: 4, sillFt: 3.5 }] } } };
const vd = validateRoom(withDoor).warnings.map((w) => w.code);
eq('base units in front of a door warn', vd.includes('BLOCKS_DOOR'), true);
eq('wall cabinets over a window warn', vd.includes('COVERS_WINDOW'), true);
eq('free segments split around openings', freeSegments(14, [{ kind: 'window', offsetFt: 5, widthFt: 4 }]), [{ u0: 0, u1: 5 }, { u0: 9, u1: 14 }]);

// ---------- bedroom: bed wall and wardrobe wall never fight ----------
const bedWalls = { S: { openings: [{ kind: 'door', offsetFt: 1, widthFt: 3 }] }, N: { openings: [{ kind: 'window', offsetFt: 5, widthFt: 4, sillFt: 3 }] } };
const bp = planBedroom({ widthFt: 14, lengthFt: 12, walls: bedWalls, bedSize: 'king' });
eq('bedroom: bed on a door-free, window-free wall (E)', bp.bedWall, 'E');
eq('bedroom: wardrobe on the wall opposite the bed (W), 9 ft wide', [bp.wardrobe.run.side, bp.wardrobe.run.netFt], ['W', 9]);
const tallRow = [0, 1, 2].map((i) => ({ id: 'w' + i, kind: 'ward-hinged', width: 3 }));
const bedRoom = { widthFt: 14, lengthFt: 12, ceilingFt: 10, walls: bedWalls, runs: [{ ...bp.wardrobe.run, rows: { tall: tallRow } }] };
const vb = validateRoom(bedRoom, bp.fixtures);
eq('bedroom design is valid (nothing outside, nothing overlapping)', [vb.ok, vb.errors.length], [true, 0]);
eq('bed and side tables are inside the room', bp.fixtures.every((b) => b.min.x >= 0 && b.max.x <= 14 && b.min.z >= 0 && b.max.z <= 12), true);
eq('king bed keeps its 2 side tables', bp.sideTables.length, 2);
eq('small room: queen bed, door on W, bed goes opposite the door', planBedroom({ widthFt: 10, lengthFt: 10, walls: { W: { openings: [{ kind: 'door', offsetFt: 1, widthFt: 3 }] } }, bedSize: 'queen' }).bedWall, 'E');

console.log('\n' + (fail ? fail + ' FAILED' : 'ALL ' + pass + ' PASSED'));
process.exit(fail ? 1 : 0);
