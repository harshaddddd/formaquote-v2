// src/design/Room3D.jsx — Exact interior shell built from wallFrame (U3 §5.1, §5.2).
// Walls are 0.4 ft thick placed strictly OUTSIDE the interior box (W x L x H) so modules never poke through.
import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Html, Line } from '@react-three/drei';
import { SIDES, wallFrame, toWorld } from '../core/frames.js';
import { PALETTE_3D } from './materials3D.js';
import { formatLength } from '../core/measure.js';

const WALL_T = 0.4;
const LABEL_OFFSET = 1.2;
const NOOP_RAYCAST = () => null;
const DEFAULT_RAYCAST = THREE.Mesh.prototype.raycast;

function FloorGrid({ W, L }) {
  const geom = useMemo(() => {
    const pts = [];
    for (let x = 0; x <= W + 0.001; x += 2) {
      pts.push(Math.min(x, W), 0.006, 0, Math.min(x, W), 0.006, L);
    }
    for (let z = 0; z <= L + 0.001; z += 2) {
      pts.push(0, 0.006, Math.min(z, L), W, 0.006, Math.min(z, L));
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
  const off = opening.offsetFt?.v ?? opening.offsetFt ?? 1;
  const ow = opening.widthFt?.v ?? opening.widthFt ?? 3;
  const oh = opening.heightFt?.v ?? opening.heightFt ?? (opening.kind === 'window' ? 4 : 7);
  const sill = opening.sillFt ?? (opening.kind === 'window' ? 3 : 0);
  const frameT = 0.14;
  const isWin = opening.kind === 'window';

  return (
    <group position={[off + ow / 2, sill + oh / 2, 0.03]}>
      <mesh position={[0, oh / 2 - frameT / 2, 0]}>
        <boxGeometry args={[ow, frameT, 0.08]} />
        <meshStandardMaterial color="#8A6B52" roughness={0.6} />
      </mesh>
      <mesh position={[0, -oh / 2 + frameT / 2, 0]}>
        <boxGeometry args={[ow, frameT, 0.08]} />
        <meshStandardMaterial color="#8A6B52" roughness={0.6} />
      </mesh>
      <mesh position={[-ow / 2 + frameT / 2, 0, 0]}>
        <boxGeometry args={[frameT, oh, 0.08]} />
        <meshStandardMaterial color="#8A6B52" roughness={0.6} />
      </mesh>
      <mesh position={[ow / 2 - frameT / 2, 0, 0]}>
        <boxGeometry args={[frameT, oh, 0.08]} />
        <meshStandardMaterial color="#8A6B52" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0, -0.01]}>
        <boxGeometry args={[Math.max(0.2, ow - frameT * 2), Math.max(0.2, oh - frameT * 2), 0.03]} />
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
  const frame = useMemo(() => wallFrame(side, W, L), [side, W, L]);
  const wallRef = useRef(null);
  const matRef = useRef(null);
  const skirtRef = useRef(null);
  const center = useMemo(() => new THREE.Vector3(W / 2, ceiling / 2, L / 2), [W, ceiling, L]);
  // Outward normal is strictly -frame.n (U3 §5.1 rule 6)
  const outwardNormal = useMemo(() => new THREE.Vector3(-frame.n.x, 0, -frame.n.z), [frame]);
  const tmpVec = useMemo(() => new THREE.Vector3(), []);
  const { camera } = useThree();

  useFrame(() => {
    const mesh = wallRef.current;
    const mat = matRef.current;
    if (!mesh || !mat) return;
    tmpVec.subVectors(camera.position, center);
    const dist = tmpVec.length() || 1;
    const facing = outwardNormal.dot(tmpVec) > 0.15 * dist;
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

  const wallLen = frame.length;

  return (
    <group position={[frame.origin.x, 0, frame.origin.z]} rotation={[0, frame.rotY, 0]}>
      {/* Wall slab strictly OUTSIDE the interior box (z = -WALL_T/2 so interior face is z = 0) */}
      <mesh
        ref={wallRef}
        position={[wallLen / 2, ceiling / 2, -WALL_T / 2]}
        receiveShadow
        onClick={(e) => {
          e.stopPropagation();
          if (onClickWall) onClickWall(side);
        }}
      >
        <boxGeometry args={[wallLen, ceiling, WALL_T]} />
        <meshStandardMaterial ref={matRef} color={PALETTE_3D.wall} roughness={0.92} />
      </mesh>

      {/* Base skirting (0.3 ft high inside the wall) */}
      <mesh ref={skirtRef} position={[wallLen / 2, 0.15, 0.02]} receiveShadow>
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

function OutsideWallLabel({ frame, ceiling, mode }) {
  const start = toWorld(frame, 0, 0, ceiling);
  const startOut = toWorld(frame, 0, -LABEL_OFFSET, ceiling);
  const end = toWorld(frame, frame.length, 0, ceiling);
  const endOut = toWorld(frame, frame.length, -LABEL_OFFSET, ceiling);
  const midOut = toWorld(frame, frame.length / 2, -LABEL_OFFSET, ceiling);

  return (
    <group>
      <Line
        points={[
          [start.x, start.y, start.z],
          [startOut.x, startOut.y, startOut.z],
          [endOut.x, endOut.y, endOut.z],
          [end.x, end.y, end.z],
        ]}
        color="#8C7F76"
        lineWidth={1}
        transparent
        opacity={0.75}
      />
      <Html position={[midOut.x, midOut.y, midOut.z]} center>
        <div className="px-2 py-0.5 rounded-full bg-white border border-[#D8D0C8] text-[11px] font-semibold text-[#1F1A17] tabular-nums shadow-sm whitespace-nowrap pointer-events-none">
          {frame.side} · {formatLength(frame.length, mode)}
        </div>
      </Html>
    </group>
  );
}

export function Room3D({
  room,
  selectedWall = 'N',
  showWalls = true,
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

  // Order labels with selectedWall first, capped at 6 total (U3 §5.2)
  const labelFrames = useMemo(() => {
    const ordered = [selectedWall, ...SIDES.filter((s) => s !== selectedWall)].slice(0, 4);
    return ordered.map((s) => wallFrame(s, W, L));
  }, [selectedWall, W, L]);

  return (
    <group>
      <FloorGrid W={W} L={L} />

      {showWalls &&
        SIDES.map((side) => (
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

      {/* Wall dimension labels strictly OUTSIDE the room at ceiling edge (U3 §5.2) */}
      {showDimensions &&
        labelFrames.map((f) => (
          <OutsideWallLabel key={f.side} frame={f} ceiling={ceiling} mode={mode} />
        ))}
    </group>
  );
}

export default Room3D;
