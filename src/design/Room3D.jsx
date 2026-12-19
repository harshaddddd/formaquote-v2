// src/design/Room3D.jsx — Floor tile grid, 4 cutaway walls, skirting, openings, ceiling toggle, dimension lines (§9.4).
import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { PALETTE_3D, wallTransform } from './materials3D.js';
import { formatLength } from '../core/measure.js';

const WALL_T = 0.32;
const NOOP_RAYCAST = () => null;
const DEFAULT_RAYCAST = THREE.Mesh.prototype.raycast;

function FloorGrid({ W, L }) {
  const geom = useMemo(() => {
    const pts = [];
    for (let x = 0; x <= W + 0.001; x += 2) {
      pts.push(x, 0.005, 0, x, 0.005, L);
    }
    for (let z = 0; z <= L + 0.001; z += 2) {
      pts.push(0, 0.005, z, W, 0.005, z);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    return g;
  }, [W, L]);

  useEffect(() => () => geom.dispose(), [geom]);

  return (
    <group>
      <mesh position={[W / 2, -0.05, L / 2]} receiveShadow>
        <boxGeometry args={[W + WALL_T * 2, 0.1, L + WALL_T * 2]} />
        <meshStandardMaterial color={PALETTE_3D.floor} roughness={0.85} />
      </mesh>
      <lineSegments geometry={geom}>
        <lineBasicMaterial color="#BFB7AC" transparent opacity={0.65} />
      </lineSegments>
    </group>
  );
}

function OpeningFrame({ opening }) {
  const off = opening.offsetFt?.v ?? 1;
  const ow = opening.widthFt?.v ?? 3;
  const oh = opening.heightFt?.v ?? (opening.kind === 'window' ? 4 : 7);
  const sill = opening.sillFt ?? (opening.kind === 'window' ? 3 : 0);
  const frameT = 0.14;
  const isWin = opening.kind === 'window';

  return (
    <group position={[off + ow / 2, sill + oh / 2, 0.03]}>
      {/* Frame surround */}
      <mesh position={[0, oh / 2 - frameT / 2, 0]}>
        <boxGeometry args={[ow, frameT, 0.1]} />
        <meshStandardMaterial color="#8A6B52" roughness={0.6} />
      </mesh>
      <mesh position={[0, -oh / 2 + frameT / 2, 0]}>
        <boxGeometry args={[ow, frameT, 0.1]} />
        <meshStandardMaterial color="#8A6B52" roughness={0.6} />
      </mesh>
      <mesh position={[-ow / 2 + frameT / 2, 0, 0]}>
        <boxGeometry args={[frameT, oh, 0.1]} />
        <meshStandardMaterial color="#8A6B52" roughness={0.6} />
      </mesh>
      <mesh position={[ow / 2 - frameT / 2, 0, 0]}>
        <boxGeometry args={[frameT, oh, 0.1]} />
        <meshStandardMaterial color="#8A6B52" roughness={0.6} />
      </mesh>
      {/* Pane / panel */}
      <mesh position={[0, 0, -0.01]}>
        <boxGeometry args={[Math.max(0.2, ow - frameT * 2), Math.max(0.2, oh - frameT * 2), 0.04]} />
        <meshStandardMaterial
          color={isWin ? PALETTE_3D.glass : '#D8C8B8'}
          transparent={isWin}
          opacity={isWin ? 0.35 : 0.9}
          roughness={isWin ? 0.15 : 0.65}
        />
      </mesh>
    </group>
  );
}

function CutawayWall({ side, W, L, ceiling, openings = [], onClickWall }) {
  const tf = useMemo(() => wallTransform(side, W, L), [side, W, L]);
  const wallRef = useRef(null);
  const matRef = useRef(null);
  const skirtRef = useRef(null);
  const center = useMemo(() => new THREE.Vector3(W / 2, ceiling / 2, L / 2), [W, ceiling, L]);
  const normal = useMemo(() => new THREE.Vector3(...tf.outwardNormal), [tf.outwardNormal]);
  const tmpVec = useMemo(() => new THREE.Vector3(), []);
  const { camera } = useThree();

  // §9.4 item 5: Wall cutaway — fade to 0.08 & disable raycast when facing camera
  useFrame(() => {
    const mesh = wallRef.current;
    const mat = matRef.current;
    if (!mesh || !mat) return;
    tmpVec.subVectors(camera.position, center);
    const dist = tmpVec.length() || 1;
    const facing = normal.dot(tmpVec) > 0.15 * dist;
    const targetOp = facing ? 0.08 : 1.0;
    if (Math.abs(mat.opacity - targetOp) > 0.01) {
      mat.opacity = targetOp;
      mat.transparent = facing;
      mat.depthWrite = !facing;
      mat.needsUpdate = true;
    }
    mesh.raycast = facing ? NOOP_RAYCAST : DEFAULT_RAYCAST;
    if (skirtRef.current) {
      skirtRef.current.visible = !facing;
    }
  });

  const wallLen = tf.length;

  return (
    <group position={tf.position} rotation={[0, tf.rotationY, 0]}>
      {/* Wall slab (placed at z = -WALL_T/2 so interior face is exactly z = 0) */}
      <mesh
        ref={wallRef}
        position={[wallLen / 2, ceiling / 2, -WALL_T / 2]}
        onClick={(e) => {
          e.stopPropagation();
          if (onClickWall) onClickWall(side);
        }}
      >
        <boxGeometry args={[wallLen, ceiling, WALL_T]} />
        <meshStandardMaterial ref={matRef} color={PALETTE_3D.wall} roughness={0.92} />
      </mesh>

      {/* Base skirting */}
      <mesh ref={skirtRef} position={[wallLen / 2, 0.15, 0.02]}>
        <boxGeometry args={[wallLen, 0.3, 0.04]} />
        <meshStandardMaterial color="#CFC6BA" roughness={0.8} />
      </mesh>

      {/* Openings on this wall */}
      {openings.map((op) => (
        <OpeningFrame key={op.id} opening={op} />
      ))}
    </group>
  );
}

export function Room3D({
  room,
  showCeiling = false,
  showDimensions = true,
  mode = 'ftin',
  onClickWall,
}) {
  const W = Math.max(4, Number(room?.widthFt?.v ?? 10) || 10);
  const L = Math.max(4, Number(room?.lengthFt?.v ?? 12) || 12);
  const ceiling = Math.max(7, Number(room?.ceilingFt?.v ?? 10) || 10);
  const wallsBySide = useMemo(
    () => Object.fromEntries((room?.walls || []).map((w) => [w.side, w])),
    [room?.walls]
  );

  return (
    <group>
      <FloorGrid W={W} L={L} />

      {['N', 'E', 'S', 'W'].map((side) => (
        <CutawayWall
          key={side}
          side={side}
          W={W}
          L={L}
          ceiling={ceiling}
          openings={wallsBySide[side]?.openings || []}
          onClickWall={onClickWall}
        />
      ))}

      {showCeiling && (
        <mesh position={[W / 2, ceiling + 0.05, L / 2]}>
          <boxGeometry args={[W, 0.1, L]} />
          <meshStandardMaterial color="#FFFFFF" transparent opacity={0.22} depthWrite={false} />
        </mesh>
      )}

      {/* Wall length dimension labels when Dimensions toggle is ON */}
      {showDimensions && (
        <>
          <Html position={[W / 2, 0.15, -0.55]} center distanceFactor={18}>
            <div className="px-2 py-0.5 rounded bg-surface/90 border border-border text-[11px] font-semibold text-ink tabular-nums shadow-sm whitespace-nowrap pointer-events-none">
              N · {formatLength(W, mode)}
            </div>
          </Html>
          <Html position={[W + 0.55, 0.15, L / 2]} center distanceFactor={18}>
            <div className="px-2 py-0.5 rounded bg-surface/90 border border-border text-[11px] font-semibold text-ink tabular-nums shadow-sm whitespace-nowrap pointer-events-none">
              E · {formatLength(L, mode)}
            </div>
          </Html>
        </>
      )}
    </group>
  );
}

export default Room3D;
