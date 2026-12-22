// src/design/GeometryDebug3D.jsx — Geometry Debug Overlay (U3 §5.3).
// Green wireframe = interior box, Blue = worldBoxes, Red = validateRoom error boxes, axes + N/E/S/W + corner spheres.
import React, { useMemo } from 'react';
import { Html } from '@react-three/drei';
import { worldBoxes } from '../core/validate.js';
import { toPlainRoom } from './geometryAdapter.js';

export function GeometryDebug3D({ room, validation }) {
  const plain = useMemo(() => toPlainRoom(room), [room]);
  const boxes = useMemo(() => worldBoxes(plain), [plain]);
  const errorModuleIds = useMemo(() => {
    const s = new Set();
    for (const e of validation?.errors || []) {
      if (e.moduleId) s.add(e.moduleId);
    }
    return s;
  }, [validation]);

  const W = plain.widthFt;
  const L = plain.lengthFt;
  const H = plain.ceilingFt;

  const corners = [
    [0, 0, 0],
    [W, 0, 0],
    [W, 0, L],
    [0, 0, L],
    [0, H, 0],
    [W, H, 0],
    [W, H, L],
    [0, H, L],
  ];

  const letters = [
    { side: 'N', pos: [W / 2, H + 0.35, -0.5] },
    { side: 'E', pos: [W + 0.5, H + 0.35, L / 2] },
    { side: 'S', pos: [W / 2, H + 0.35, L + 0.5] },
    { side: 'W', pos: [-0.5, H + 0.35, L / 2] },
  ];

  return (
    <group name="geometry-debug">
      {/* Green wireframe interior box */}
      <mesh position={[W / 2, H / 2, L / 2]} raycast={() => null}>
        <boxGeometry args={[W, H, L]} />
        <meshBasicMaterial color="#16A34A" wireframe />
      </mesh>

      {/* Module world boxes: blue (valid) / red (error) */}
      {boxes.map((b) => {
        const isErr = errorModuleIds.has(b.moduleId);
        const bw = Math.max(0.05, b.max.x - b.min.x);
        const bh = Math.max(0.05, b.max.y - b.min.y);
        const bd = Math.max(0.05, b.max.z - b.min.z);
        return (
          <mesh
            key={`dbg-${b.moduleId}`}
            position={[(b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2]}
            raycast={() => null}
          >
            <boxGeometry args={[bw + 0.03, bh + 0.03, bd + 0.03]} />
            <meshBasicMaterial color={isErr ? '#DC2626' : '#2563EB'} wireframe />
          </mesh>
        );
      })}

      {/* Origin axes helper (X=red, Y=green, Z=blue) */}
      <axesHelper args={[3]} />

      {/* Corner spheres */}
      {corners.map((pos, i) => (
        <mesh key={i} position={pos} raycast={() => null}>
          <sphereGeometry args={[0.14, 12, 12]} />
          <meshBasicMaterial color={i < 4 ? '#16A34A' : '#15803D'} />
        </mesh>
      ))}

      {/* Wall center compass letters */}
      {letters.map(({ side, pos }) => (
        <Html key={side} position={pos} center>
          <div className="w-6 h-6 rounded-full bg-[#1F1A17] text-white text-[11px] font-bold flex items-center justify-center pointer-events-none shadow">
            {side}
          </div>
        </Html>
      ))}
    </group>
  );
}

export default GeometryDebug3D;
