// src/design/placeModule.js — the ONLY correct way to put a module into a three.js scene.
// Rule: group origin = the module's start corner on the wall plane at its elevation; group rotation = the wall's rotY.
// Parts are defined by their MIN corner (x along the wall, y up, z out of the wall); a mesh centre is min + size / 2.
// NEVER position a centred box on the wall plane: half of it would poke through the wall (the bug in the screenshots).
import * as THREE from 'three';
import { toWorld } from '../core/frames.js';
import { rowBox } from '../core/rows.js';

export function placeModuleGroup(frame, placedModule, rowName, parts, makeMaterial) {
  const rb = rowBox(rowName, placedModule);
  const group = new THREE.Group();
  const p = toWorld(frame, placedModule.u0, 0, rb.y0);
  group.position.set(p.x, p.y, p.z);
  group.rotation.y = frame.rotY;
  group.userData = { moduleId: placedModule.id, row: rowName };
  const list = parts && parts.length ? parts : [{ id: 'body', type: 'carcass', x: 0, y: 0, z: 0, w: placedModule.width, h: rb.height, d: rb.depth }];
  for (const part of list) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(part.w, part.h, part.d), makeMaterial ? makeMaterial(part) : undefined);
    mesh.position.set(part.x + part.w / 2, part.y + part.h / 2, part.z + part.d / 2);
    mesh.userData = { moduleId: placedModule.id, partId: part.id, type: part.type };
    group.add(mesh);
  }
  return group;
}
