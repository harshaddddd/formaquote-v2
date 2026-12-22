// Headless 3D placement test: builds the three.js scene graph (no WebGL needed) and compares every module's real bounding box
// with the pure-math boxes from validate.js. If these ever differ, modules will poke out of walls or float.
import * as THREE from 'three';
import { planRuns, frameForRun } from '../src/core/runs.js';
import { autoLayoutKitchen } from '../src/core/kitchen.js';
import { worldBoxes, placeRows } from '../src/core/validate.js';
import { placeModuleGroup } from '../src/design/placeModule.js';
import { chooseWall } from '../src/core/walls.js';

let pass = 0; let fail = 0;
const eq = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); ok ? pass++ : fail++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '  got ' + JSON.stringify(got) + ' want ' + JSON.stringify(want))); };

function parity(dims, layout) {
  const plan = planRuns({ ...dims, layout });
  const res = autoLayoutKitchen({ runs: plan.runs, ceilingFt: 10, brief: {} });
  const room = { ...dims, ceilingFt: 10, runs: res.runs, walls: {} };
  const boxes = worldBoxes(room); const byId = new Map(boxes.map((b) => [b.moduleId, b]));
  const root = new THREE.Group(); let checked = 0; let worst = 0;
  for (const run of room.runs) {
    const frame = frameForRun(run, dims.widthFt, dims.lengthFt);
    for (const [rowName, mods] of Object.entries(placeRows(run))) for (const m of mods) {
      if (m.kind === 'gap') continue;
      root.add(placeModuleGroup(frame, m, rowName));
    }
  }
  root.updateMatrixWorld(true);
  for (const g of root.children) {
    const b = new THREE.Box3().setFromObject(g); const w = byId.get(g.userData.moduleId);
    const d = Math.max(Math.abs(b.min.x - w.min.x), Math.abs(b.max.x - w.max.x), Math.abs(b.min.y - w.min.y), Math.abs(b.max.y - w.max.y), Math.abs(b.min.z - w.min.z), Math.abs(b.max.z - w.max.z));
    worst = Math.max(worst, d); checked++;
  }
  return { checked, worst, expected: boxes.length };
}
[['parallel 8 x 10.33', { widthFt: 8, lengthFt: 10.33 }, 'parallel'], ['L 8 x 10.33', { widthFt: 8, lengthFt: 10.33 }, 'L'], ['U 8 x 10.33', { widthFt: 8, lengthFt: 10.33 }, 'U'],
 ['straight 10 x 8', { widthFt: 10, lengthFt: 8 }, 'straight'], ['island 12 x 14', { widthFt: 12, lengthFt: 14 }, 'island']].forEach(([name, dims, layout]) => {
  const r = parity(dims, layout);
  eq('3D scene matches the math: ' + name + ' (' + r.checked + ' modules)', [r.checked === r.expected, r.worst < 0.02], [true, true]);
});

// the WRONG way (centred box on the wall plane) is detectably wrong, proving the test has teeth
const wrong = new THREE.Mesh(new THREE.BoxGeometry(2, 2.5, 2)); wrong.position.set(1, 1.25, 0); wrong.updateMatrixWorld(true);
eq('a centred box on the wall plane pokes 1 ft outside the room', new THREE.Box3().setFromObject(wrong).min.z, -1);

// ---- wall chooser for the other rooms ----
const living = chooseWall({ widthFt: 14, lengthFt: 12, walls: { S: { openings: [{ kind: 'door', offsetFt: 1, widthFt: 3.5 }] }, E: { openings: [{ kind: 'window', offsetFt: 3, widthFt: 5 }] } }, needFt: 9, avoid: ['door', 'window'], prefer: ['opposite-door'] });
eq('living: TV wall = door-free, window-free, opposite the entrance (N)', living.side, 'N');
const foyer = chooseWall({ widthFt: 6, lengthFt: 8, walls: { S: { openings: [{ kind: 'door', offsetFt: 1.5, widthFt: 3.5 }] } }, needFt: 2.5, avoid: ['door'], prefer: ['adjacent-door'] });
eq('foyer: shoe rack goes on a wall NEXT to the entrance door (E or W), never the door wall', ['E', 'W'].includes(foyer.side), true);
eq('no wall long enough returns null', chooseWall({ widthFt: 5, lengthFt: 5, needFt: 9 }), null);
eq('excluded walls are skipped', chooseWall({ widthFt: 14, lengthFt: 12, needFt: 6, exclude: ['N', 'S', 'W'] }).side, 'E');

console.log('\n' + (fail ? fail + ' FAILED' : 'ALL ' + pass + ' PASSED'));
process.exit(fail ? 1 : 0);
