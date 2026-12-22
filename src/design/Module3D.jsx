// src/design/Module3D.jsx — Interactive 3D module with moduleParts, open/close anim, 3D drag-along-wall & resize handles (§9.4).
import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Edges, Html } from '@react-three/drei';
import { moduleParts } from '../core/moduleParts.js';
import { getModuleDef } from '../core/moduleCatalog.js';
import { formatLength, snapTo } from '../core/measure.js';
import { resolvePartMaterialProps, PALETTE_3D } from './materials3D.js';

const OPEN_DRAWER_DIST = 0.9;
const OPEN_DOOR_RAD = (70 * Math.PI) / 180;

function AnimatedPart({
  part,
  matProps,
  dimmed = false,
  isHovered,
  isHighlightedPart,
  openTarget,
  doorCount,
  onClickPart,
  onDoubleClickPart,
}) {
  const groupRef = useRef(null);
  const progressRef = useRef(0);
  const { invalidate } = useThree();

  const isDrawer = part.type === 'drawer' || part.type === 'basket';
  const isDoor = part.type === 'door' || part.type === 'glass' || part.type === 'louver' || part.type === 'mirror';
  const doorIdx = part.userData?.doorIndex ?? 0;
  const hingeRight = isDoor && doorCount > 1 && doorIdx === doorCount - 1;

  useEffect(() => {
    invalidate();
  }, [openTarget, invalidate]);

  useFrame((_, delta) => {
    if (!isDrawer && !isDoor) return;
    const diff = openTarget - progressRef.current;
    if (Math.abs(diff) < 0.002) {
      if (progressRef.current !== openTarget) {
        progressRef.current = openTarget;
        applyPose(openTarget);
      }
      return;
    }
    const step = Math.min(1, delta * 6.5);
    progressRef.current += diff * step;
    applyPose(progressRef.current);
    invalidate();
  });

  const applyPose = (t) => {
    const g = groupRef.current;
    if (!g) return;
    if (isDrawer) {
      g.position.z = part.z + part.d / 2 + OPEN_DRAWER_DIST * t;
    } else if (isDoor) {
      g.rotation.y = hingeRight ? OPEN_DOOR_RAD * t : -OPEN_DOOR_RAD * t;
    }
  };

  const emissive = isHighlightedPart ? PALETTE_3D.brand : isHovered ? '#F3E3E7' : '#000000';
  const emissiveIntensity = isHighlightedPart ? 0.35 : isHovered ? 0.25 : 0;

  if (isDoor) {
    const pivotX = hingeRight ? part.x + part.w : part.x;
    const meshOffsetX = hingeRight ? -part.w / 2 : part.w / 2;
    return (
      <group ref={groupRef} position={[pivotX, part.y + part.h / 2, part.z + part.d / 2]}>
        <mesh position={[meshOffsetX, 0, 0]} castShadow receiveShadow onClick={onClickPart} onDoubleClick={onDoubleClickPart}>
          <boxGeometry args={[part.w, part.h, part.d]} />
          <meshStandardMaterial
            color={matProps.color}
            roughness={matProps.roughness}
            metalness={matProps.metalness}
            transparent={dimmed || matProps.transparent}
            opacity={dimmed ? 0.15 : matProps.opacity}
            emissive={emissive}
            emissiveIntensity={emissiveIntensity}
          />
          <Edges color={PALETTE_3D.edgeLine} transparent opacity={dimmed ? 0.08 : 0.35} />
        </mesh>
      </group>
    );
  }

  return (
    <group ref={groupRef} position={[part.x + part.w / 2, part.y + part.h / 2, part.z + part.d / 2]}>
      <mesh castShadow receiveShadow onClick={onClickPart} onDoubleClick={onDoubleClickPart}>
        <boxGeometry args={[part.w, part.h, part.d]} />
        <meshStandardMaterial
          color={matProps.color}
          roughness={matProps.roughness}
          metalness={matProps.metalness}
          transparent={dimmed || matProps.transparent}
          opacity={dimmed ? 0.15 : matProps.opacity}
          emissive={emissive}
          emissiveIntensity={emissiveIntensity}
        />
        <Edges color={PALETTE_3D.edgeLine} transparent opacity={dimmed ? 0.08 : 0.35} />
      </mesh>
    </group>
  );
}

export function Module3D({
  mod,
  modIdx,
  rowLength,
  rowPositions = [],
  prevLocked = false,
  nextLocked = false,
  runId,
  rowName,
  offsetX,
  deductFt = 0,
  runNetFt = 10,
  elevationY,
  wallGroupRef,
  roomSpec = {},
  isSelected,
  selectedPartId,
  isHovered,
  isHighlighted,
  dimmed = false,
  globalOpenDoors,
  showLabels,
  mode = 'ftin',
  onSelect,
  onHover,
  onContextMenu,
  onDraggingChange,
  onMoveModule,
  onResizeBoundary,
}) {
  const [localOpen, setLocalOpen] = useState(false);
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const { camera, gl, invalidate } = useThree();

  const def = getModuleDef(mod.kind);
  const W = Number(mod.width ?? def.w) || 2;
  const H = Number(mod.height ?? def.h) || 2.5;
  const D = Number(mod.depth ?? def.d) || 2;

  const parts = useMemo(() => moduleParts(mod), [mod]);
  const doorCount = useMemo(
    () => parts.filter((p) => p.type === 'door' || p.type === 'glass' || p.type === 'louver' || p.type === 'mirror').length,
    [parts]
  );

  const openTarget = globalOpenDoors || localOpen ? 1 : 0;

  useEffect(() => {
    invalidate();
  }, [roomSpec, mod, isSelected, isHovered, isHighlighted, showLabels, dragOffsetX, invalidate]);

  if (mod.kind === 'gap') return null;

  // Raycast pointer onto wall's local plane (z = D/2) and return local X coordinate along the wall
  const startWallPlaneDrag = (e, modeKind) => {
    e.stopPropagation();
    if (mod.locked || !wallGroupRef?.current) return;

    const wallGroup = wallGroupRef.current;
    wallGroup.updateMatrixWorld();
    const invMatrix = new THREE.Matrix4().copy(wallGroup.matrixWorld).invert();
    const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -D / 2).applyMatrix4(wallGroup.matrixWorld);
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const hitWorld = new THREE.Vector3();

    const pointerToLocalX = (clientX, clientY) => {
      const rect = gl.domElement.getBoundingClientRect();
      ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      if (!raycaster.ray.intersectPlane(plane, hitWorld)) return null;
      return hitWorld.clone().applyMatrix4(invMatrix).x;
    };

    const startLocalX = pointerToLocalX(e.clientX, e.clientY);
    if (startLocalX === null) return;

    if (onDraggingChange) onDraggingChange(true);
    let lastCommittedDelta = 0;

    const onMove = (ev) => {
      const curX = pointerToLocalX(ev.clientX, ev.clientY);
      if (curX === null) return;
      const rawDelta = curX - startLocalX;
      const snapped = snapTo(rawDelta, 0.25);

      if (modeKind === 'move') {
        const minShift = -(offsetX - deductFt);
        const maxShift = Math.max(0, deductFt + runNetFt - (offsetX + W));
        const clamped = Math.max(minShift, Math.min(maxShift, snapped));
        setDragOffsetX(clamped);
        invalidate();
      } else if (modeKind === 'resize-right' && onResizeBoundary) {
        const stepDelta = snapTo(snapped - lastCommittedDelta, 0.25);
        if (Math.abs(stepDelta) >= 0.25) {
          lastCommittedDelta = snapped;
          onResizeBoundary(runId, rowName, modIdx, stepDelta);
        }
      } else if (modeKind === 'resize-left' && onResizeBoundary) {
        const stepDelta = snapTo(snapped - lastCommittedDelta, 0.25);
        if (Math.abs(stepDelta) >= 0.25) {
          lastCommittedDelta = snapped;
          onResizeBoundary(runId, rowName, modIdx - 1, stepDelta);
        }
      }
    };

    const onUp = (ev) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (onDraggingChange) onDraggingChange(false);

      if (modeKind === 'move' && onMoveModule) {
        const endX = pointerToLocalX(ev.clientX, ev.clientY);
        if (endX !== null) {
          const delta = snapTo(endX - startLocalX, 0.25);
          const newCenter = offsetX - deductFt + delta + W / 2;
          // Find target slot index based on neighbours' midpoints
          let targetIdx = modIdx;
          for (let i = 0; i < rowPositions.length; i++) {
            const p = rowPositions[i];
            const mid = (p.start + p.end) / 2;
            if (i < modIdx && newCenter < mid) {
              targetIdx = i;
              break;
            }
            if (i > modIdx && newCenter > mid) {
              targetIdx = i;
            }
          }
          if (targetIdx !== modIdx) {
            onMoveModule(runId, rowName, modIdx, targetIdx);
          }
        }
        setDragOffsetX(0);
      }
      invalidate();
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleSelectChip = (field, e) => {
    e.stopPropagation();
    const rect = e.currentTarget?.getBoundingClientRect?.();
    onSelect(
      {
        kind: 'module',
        runId,
        rowName,
        moduleId: mod.id,
        focusField: field,
        anchorRect: rect || null,
      },
      true
    );
  };

  const canResizeLeft = isSelected && !mod.locked && modIdx > 0 && !prevLocked;
  const canResizeRight = isSelected && !mod.locked && modIdx < rowLength - 1 && !nextLocked;

  return (
    <group
      position={[offsetX + dragOffsetX, elevationY, 0]}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
        if (onHover) onHover(mod.id);
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'auto';
        if (onHover) onHover(null);
      }}
      onContextMenu={(e) => {
        e.stopPropagation();
        e.nativeEvent?.preventDefault?.();
        if (onContextMenu) {
          onContextMenu({
            runId,
            rowName,
            mod,
            x: e.nativeEvent?.clientX || 200,
            y: e.nativeEvent?.clientY || 200,
          });
        }
      }}
    >
      {parts.map((p) => {
        const matProps = resolvePartMaterialProps(p.material, roomSpec, mod.finish, rowName);
        const isHighlightedPart = isSelected && selectedPartId && p.userData?.partId === selectedPartId;
        return (
          <AnimatedPart
            key={p.id}
            part={p}
            matProps={matProps}
            dimmed={dimmed}
            isHovered={isHovered}
            isHighlightedPart={isHighlightedPart}
            openTarget={openTarget}
            doorCount={doorCount}
            onClickPart={(e) => {
              e.stopPropagation();
              const isFrontPart = p.type === 'drawer' || p.type === 'door' || p.type === 'basket';
              onSelect(
                {
                  kind: 'module',
                  runId,
                  rowName,
                  moduleId: mod.id,
                  partId: isFrontPart ? p.userData?.partId : undefined,
                  anchorRect: {
                    left: e.clientX,
                    right: e.clientX + 4,
                    top: e.clientY,
                    bottom: e.clientY + 4,
                  },
                },
                true
              );
            }}
            onDoubleClickPart={(e) => {
              e.stopPropagation();
              if (p.type === 'drawer' || p.type === 'door' || p.type === 'glass' || p.type === 'basket') {
                setLocalOpen((v) => !v);
              }
            }}
          />
        );
      })}

      {/* Selection / Highlight Ghost Bounding Box */}
      {(isSelected || isHighlighted) && (
        <mesh position={[W / 2, H / 2, D / 2]} raycast={() => null}>
          <boxGeometry args={[W + 0.04, H + 0.04, D + 0.04]} />
          <meshBasicMaterial
            color={isHighlighted ? '#1D5FA8' : PALETTE_3D.brand}
            transparent
            opacity={0.08}
            depthWrite={false}
          />
          <Edges color={isHighlighted ? '#1D5FA8' : PALETTE_3D.brand} />
        </mesh>
      )}

      {/* S5 3D Drag-Along-Wall Handle (front-bottom pill on selected unlocked module) */}
      {isSelected && !mod.locked && (
        <mesh
          position={[W / 2, 0.16, D + 0.12]}
          onPointerDown={(e) => startWallPlaneDrag(e, 'move')}
          onPointerOver={(e) => {
            e.stopPropagation();
            document.body.style.cursor = 'grab';
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'auto';
          }}
        >
          <boxGeometry args={[Math.min(1.0, W * 0.5), 0.14, 0.1]} />
          <meshStandardMaterial color={PALETTE_3D.brand} roughness={0.4} />
        </mesh>
      )}

      {/* S5 3D Left & Right Resize Handles */}
      {canResizeLeft && (
        <mesh
          position={[0.02, H / 2, D + 0.08]}
          onPointerDown={(e) => startWallPlaneDrag(e, 'resize-left')}
          onPointerOver={(e) => {
            e.stopPropagation();
            document.body.style.cursor = 'ew-resize';
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'auto';
          }}
        >
          <boxGeometry args={[0.1, Math.min(1.2, H * 0.55), 0.1]} />
          <meshStandardMaterial color="#1D5FA8" roughness={0.35} />
        </mesh>
      )}

      {canResizeRight && (
        <mesh
          position={[W - 0.02, H / 2, D + 0.08]}
          onPointerDown={(e) => startWallPlaneDrag(e, 'resize-right')}
          onPointerOver={(e) => {
            e.stopPropagation();
            document.body.style.cursor = 'ew-resize';
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'auto';
          }}
        >
          <boxGeometry args={[0.1, Math.min(1.2, H * 0.55), 0.1]} />
          <meshStandardMaterial color="#1D5FA8" roughness={0.35} />
        </mesh>
      )}

      {/* Hover Tooltip */}
      {isHovered && !isSelected && (
        <Html position={[W / 2, H + 0.35, D / 2]} center distanceFactor={14}>
          <div className="px-2.5 py-1 rounded-[8px] bg-[#1F1A17] text-white text-[11px] font-medium shadow-md whitespace-nowrap pointer-events-none tabular-nums">
            {def.name} · {formatLength(W, mode)} × {formatLength(H, mode)} × {formatLength(D, mode)}
          </div>
        </Html>
      )}

      {/* Interactive Dimension Chips (U3 §5.2 white pill style, clickable) */}
      {isSelected && (
        <>
          <Html position={[W / 2, H + 0.38, D / 2]} center distanceFactor={13}>
            <button
              type="button"
              onClick={(e) => handleSelectChip('width', e)}
              className="px-2 py-0.5 rounded-full bg-white text-[#1F1A17] border border-brand text-[11px] font-semibold shadow-sm whitespace-nowrap cursor-pointer tabular-nums hover:bg-brand-soft"
            >
              W {formatLength(W, mode)}
            </button>
          </Html>
          <Html position={[W + 0.38, H / 2, D / 2]} center distanceFactor={13}>
            <button
              type="button"
              onClick={(e) => handleSelectChip('height', e)}
              className="px-2 py-0.5 rounded-full bg-white text-[#1F1A17] border border-brand text-[11px] font-semibold shadow-sm whitespace-nowrap cursor-pointer tabular-nums hover:bg-brand-soft"
            >
              H {formatLength(H, mode)}
            </button>
          </Html>
          <Html position={[W / 2, 0.15, D + 0.42]} center distanceFactor={13}>
            <button
              type="button"
              onClick={(e) => handleSelectChip('depth', e)}
              className="px-2 py-0.5 rounded-full bg-white text-[#1F1A17] border border-brand text-[11px] font-semibold shadow-sm whitespace-nowrap cursor-pointer tabular-nums hover:bg-brand-soft"
            >
              D {formatLength(D, mode)}
            </button>
          </Html>
        </>
      )}

      {/* Global Labels toggle */}
      {showLabels && !isSelected && (
        <Html position={[W / 2, H / 2, D + 0.12]} center distanceFactor={16}>
          <div className="px-1.5 py-0.5 rounded bg-surface/90 border border-border text-[10px] font-medium text-ink shadow-sm whitespace-nowrap pointer-events-none tabular-nums">
            {def.name.replace(' unit', '').replace(' cabinet', '')} {formatLength(W, mode)}
          </div>
        </Html>
      )}
    </group>
  );
}

export default Module3D;
