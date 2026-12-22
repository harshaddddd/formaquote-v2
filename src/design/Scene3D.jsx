// src/design/Scene3D.jsx — Lazy-loaded Three.js 3D Studio Canvas with 3D drag/resize & click-wall placement (§9.4).
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { DoorOpen, Tag, Ruler, Layers, AlertTriangle, X } from 'lucide-react';
import { SIDES, wallFrame, toWorld } from '../core/frames.js';
import { frameForRun } from '../core/runs.js';
import { placeRows } from '../core/validate.js';
import { rowBox } from '../core/rows.js';
import { getModuleDef } from '../core/moduleCatalog.js';
import { resolveCounterHex } from './materials3D.js';
import { toPlainRoom } from './geometryAdapter.js';
import { hasWebGLSupport, register3DCapturer, setCachedSnapshot } from './snapshot3D.js';
import { Room3D } from './Room3D.jsx';
import { Module3D } from './Module3D.jsx';
import { GeometryDebug3D } from './GeometryDebug3D.jsx';
import { Button } from '../ui/Button.jsx';
import { useStudioStore } from '../store/studioStore.js';

function computeCameraPosition(preset, W, L, ceiling, selectedWall = 'N', usedSides = []) {
  const cx = W / 2;
  const cy = Math.min(ceiling * 0.42, 4.2);
  const cz = L / 2;
  const maxDim = Math.max(W, L, ceiling, 8);
  const rad = 1.9 * maxDim;

  if (preset === 'top') return { pos: [cx, rad * 1.15, cz + 0.01], target: [cx, 0, cz] };
  if (preset === 'left') return { pos: [cx - rad, cy + 2, cz], target: [cx, cy, cz] };
  if (preset === 'right') return { pos: [cx + rad, cy + 2, cz], target: [cx, cy, cz] };
  if (preset === 'front') {
    const f = wallFrame(selectedWall, W, L);
    const camPt = toWorld(f, f.length / 2, rad * 0.85, cy + 1);
    const tgtPt = toWorld(f, f.length / 2, 0, cy);
    return { pos: [camPt.x, camPt.y, camPt.z], target: [tgtPt.x, tgtPt.y, tgtPt.z] };
  }

  // Default Iso / Fit camera: sit outside the wall(s) that have NO run, looking along the aisle (U3 §5.1 rule 7)
  const used = new Set(usedSides.filter((s) => SIDES.includes(s)));
  const openSides = SIDES.filter((s) => !used.has(s));
  let outX = 0;
  let outZ = 0;
  if (openSides.length === 1) {
    // U-shape: look straight from the single open side
    const f = wallFrame(openSides[0], W, L);
    outX = -f.n.x;
    outZ = -f.n.z;
  } else if (openSides.length === 2) {
    // Parallel (opposite) or L (adjacent): combine open outward normals
    for (const s of openSides) {
      const f = wallFrame(s, W, L);
      outX += -f.n.x;
      outZ += -f.n.z;
    }
    if (Math.hypot(outX, outZ) < 0.01) {
      // Opposite open walls (parallel): look along the aisle from S (or N)
      outX = 0.25;
      outZ = 1;
    }
  } else {
    // Straight or empty: sit diagonally opposite the first used wall
    const primary = usedSides.find((s) => SIDES.includes(s)) || 'N';
    const f = wallFrame(primary, W, L);
    outX = f.n.x + f.u.x * 0.55;
    outZ = f.n.z + f.u.z * 0.55;
  }
  const norm = Math.hypot(outX, outZ) || 1;
  outX /= norm;
  outZ /= norm;
  const horiz = rad * 0.86;
  const elev = cy + rad * 0.52;
  return {
    pos: [cx + outX * horiz, elev, cz + outZ * horiz],
    target: [cx, cy, cz],
  };
}

function CameraAndSnapshotRig({ room, preset, presetSeq, selectedWall, usedSides, orbitEnabled }) {
  const { camera, gl, scene, invalidate } = useThree();
  const controlsRef = useRef(null);

  const W = Math.max(4, Number(room?.widthFt?.v ?? 10) || 10);
  const L = Math.max(4, Number(room?.lengthFt?.v ?? 12) || 12);
  const ceiling = Math.max(7, Number(room?.ceilingFt?.v ?? 10) || 10);

  const applyPreset = (pName) => {
    const { pos, target } = computeCameraPosition(pName, W, L, ceiling, selectedWall, usedSides);
    camera.position.set(pos[0], pos[1], pos[2]);
    if (controlsRef.current) {
      controlsRef.current.target.set(target[0], target[1], target[2]);
      controlsRef.current.update();
    } else {
      camera.lookAt(target[0], target[1], target[2]);
    }
    invalidate();
  };

  useEffect(() => {
    applyPreset(preset || 'iso');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset, presetSeq, room?.id, W, L, ceiling, usedSides.join(',')]);

  useEffect(() => {
    if (!room?.id) return;
    const unregister = register3DCapturer(room.id, async (viewName = 'iso') => {
      applyPreset(viewName);
      gl.render(scene, camera);
      const url = gl.domElement.toDataURL('image/png');
      setCachedSnapshot(room, viewName, url);
      return url;
    });
    const timer = setTimeout(() => {
      try {
        gl.render(scene, camera);
        const url = gl.domElement.toDataURL('image/png');
        if (url && url.startsWith('data:image/png')) setCachedSnapshot(room, 'iso', url);
      } catch {
        // ignore WebGL read errors
      }
    }, 350);
    return () => {
      clearTimeout(timer);
      unregister();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room, gl, scene, camera]);

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={orbitEnabled}
      enableDamping
      dampingFactor={0.08}
      maxPolarAngle={Math.PI / 2 - 0.04}
      minDistance={3}
      maxDistance={60}
      onChange={() => invalidate()}
    />
  );
}

function RunCounterSlab({ placedBaseMods = [], roomSpec }) {
  const segments = useMemo(() => {
    const segs = [];
    let cur = null;
    for (const m of placedBaseMods) {
      if (m.kind === 'gap' || m.kind === 'base-fridge') {
        if (cur) { segs.push(cur); cur = null; }
        continue;
      }
      const rb = rowBox('base', m);
      const yTop = rb.y0 + rb.height;
      const d = rb.depth + 0.08; // 0.08 ft front overhang (U3 §5.1 rule 5)
      if (cur && Math.abs(m.u0 - cur.u1) < 0.03 && Math.abs(yTop - cur.yTop) < 0.03) {
        cur.u1 = m.u1;
        cur.depth = Math.max(cur.depth, d);
      } else {
        if (cur) segs.push(cur);
        cur = { u0: m.u0, u1: m.u1, yTop, depth: d };
      }
    }
    if (cur) segs.push(cur);
    return segs;
  }, [placedBaseMods]);

  const color = resolveCounterHex(roomSpec?.countertop);

  return (
    <>
      {segments.map((s, i) => {
        const w = Math.max(0.05, s.u1 - s.u0);
        return (
          <mesh
            key={i}
            position={[s.u0 + w / 2, s.yTop - 0.05, s.depth / 2]}
            castShadow
            receiveShadow
            raycast={() => null}
          >
            <boxGeometry args={[w, 0.1, s.depth]} />
            <meshStandardMaterial color={color} roughness={0.32} metalness={0.05} />
          </mesh>
        );
      })}
    </>
  );
}

function RunGroup3D({
  run,
  W,
  L,
  ceiling,
  roomSpec,
  selection,
  hoveredId,
  highlightedIds,
  openDoors,
  showLabels,
  showBase = true,
  showUpper = true,
  showLoft = true,
  showCounter = true,
  dimmed = false,
  mode,
  onSelect,
  onHover,
  onContextMenu,
  onDraggingChange,
  onMoveModule,
  onResizeBoundary,
}) {
  const groupRef = useRef(null);
  // Single source of truth for wall/island orientation (U3 §5.1 rule 1)
  const frame = useMemo(() => frameForRun(run, W, L), [run, W, L]);
  const placedByRow = useMemo(() => placeRows(run), [run]);

  return (
    <group ref={groupRef} position={[frame.origin.x, 0, frame.origin.z]} rotation={[0, frame.rotY, 0]}>
      {Object.entries(placedByRow).map(([rowName, list]) => {
        if (rowName === 'base' && !showBase) return null;
        if (rowName === 'upper' && !showUpper) return null;
        if ((rowName === 'loft' || rowName === 'wloft') && !showLoft) return null;
        const rowPositions = list.map((m) => ({ start: m.u0 - run.u0, end: m.u1 - run.u0 }));
        return list.map((mod, idx) => {
          const rb = rowBox(rowName, mod);
          return (
            <Module3D
              key={mod.id}
              mod={mod}
              modIdx={idx}
              rowLength={list.length}
              rowPositions={rowPositions}
              prevLocked={Boolean(list[idx - 1]?.locked)}
              nextLocked={Boolean(list[idx + 1]?.locked)}
              runId={run.id}
              rowName={rowName}
              offsetX={mod.u0}
              deductFt={run.u0}
              runNetFt={run.netFt || 10}
              elevationY={rb.y0}
              wallGroupRef={groupRef}
              roomSpec={roomSpec}
              isSelected={selection?.moduleId === mod.id}
              selectedPartId={selection?.partId}
              isHovered={hoveredId === mod.id}
              isHighlighted={highlightedIds.includes(mod.id)}
              dimmed={dimmed}
              globalOpenDoors={openDoors}
              showLabels={showLabels}
              mode={mode}
              onSelect={onSelect}
              onHover={onHover}
              onContextMenu={(ctx) => onContextMenu && onContextMenu({ ...ctx, idx, rowLength: list.length })}
              onDraggingChange={onDraggingChange}
              onMoveModule={onMoveModule}
              onResizeBoundary={onResizeBoundary}
            />
          );
        });
      })}

      {/* One continuous countertop slab per run covering billed base modules (U3 §5.1 rule 5) */}
      {showCounter && showBase && placedByRow.base && placedByRow.base.length > 0 && (
        <RunCounterSlab placedBaseMods={placedByRow.base} roomSpec={roomSpec} />
      )}
    </group>
  );
}

export function Scene3D({
  room,
  validation,
  activeRunIndex = 0,
  selection,
  hoveredId,
  highlightedIds = [],
  placingKind,
  mode = 'ftin',
  onSelect,
  onClearSelection,
  onHover,
  onContextMenu,
  onMoveModule,
  onResizeBoundary,
  onPlaceOnWall,
  onCancelPlace,
  fallbackNode,
}) {
  const [dragging3D, setDragging3D] = useState(false);

  const openDoors = useStudioStore((s) => s.openDoors);
  const showLabels = useStudioStore((s) => s.showLabels);
  const showDimensions = useStudioStore((s) => s.showDimensions);
  const showCeiling = useStudioStore((s) => s.showCeiling);
  const showGeometryDebug = useStudioStore((s) => s.showGeometryDebug);
  const showBase = useStudioStore((s) => s.showBase);
  const showUpper = useStudioStore((s) => s.showUpper);
  const showLoft = useStudioStore((s) => s.showLoft);
  const showCounter = useStudioStore((s) => s.showCounter);
  const showWalls = useStudioStore((s) => s.showWalls);
  const isolateRun = useStudioStore((s) => s.isolateRun);
  const cameraPreset = useStudioStore((s) => s.cameraPreset);
  const cameraSeq = useStudioStore((s) => s.cameraSeq);
  const toggleOpenDoors = useStudioStore((s) => s.toggleOpenDoors);
  const toggleShowLabels = useStudioStore((s) => s.toggleShowLabels);
  const toggleShowDimensions = useStudioStore((s) => s.toggleShowDimensions);
  const toggleShowCeiling = useStudioStore((s) => s.toggleShowCeiling);
  const toggleShowBase = useStudioStore((s) => s.toggleShowBase);
  const toggleShowUpper = useStudioStore((s) => s.toggleShowUpper);
  const toggleShowLoft = useStudioStore((s) => s.toggleShowLoft);
  const toggleShowCounter = useStudioStore((s) => s.toggleShowCounter);
  const toggleShowWalls = useStudioStore((s) => s.toggleShowWalls);
  const toggleIsolateRun = useStudioStore((s) => s.toggleIsolateRun);
  const triggerCameraPreset = useStudioStore((s) => s.triggerCameraPreset);

  const webglOk = useMemo(() => hasWebGLSupport(), []);
  const plainRoom = useMemo(() => toPlainRoom(room), [room]);

  if (!webglOk) {
    return (
      <div className="flex-1 flex flex-col min-h-0">
        <div className="bg-[#FEF4E4] border-b border-[#F3D8A8] px-4 py-2 text-[13px] text-[#8A5A12] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>WebGL is unavailable on this browser/device — showing 2D Elevation instead.</span>
        </div>
        {fallbackNode}
      </div>
    );
  }

  const W = plainRoom.widthFt;
  const L = plainRoom.lengthFt;
  const ceiling = plainRoom.ceilingFt;
  const activeRun = plainRoom.runs[activeRunIndex] || plainRoom.runs[0];
  const activeWall = SIDES.includes(activeRun?.side) ? activeRun.side : 'N';
  const usedSides = plainRoom.runs.map((r) => r.side).filter((s) => SIDES.includes(s));
  const placingDef = placingKind ? getModuleDef(placingKind) : null;

  return (
    <div className="flex-1 flex flex-col min-h-0 relative bg-[#EAE6DF]">
      {/* 3D Overlay Controls Bar */}
      <div className="bg-surface/95 border-b border-border px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 z-10">
        <div className="flex flex-wrap items-center gap-1">
          {[
            ['iso', 'Iso'],
            ['front', 'Front'],
            ['top', 'Top'],
            ['left', 'Left'],
            ['right', 'Right'],
            ['fit', 'Fit'],
          ].map(([id, label]) => (
            <Button
              key={id}
              size="sm"
              variant={cameraPreset === id ? 'primary' : 'ghost'}
              onClick={() => triggerCameraPreset(id)}
            >
              {label}
            </Button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <Button size="sm" variant={showBase ? 'secondary' : 'ghost'} onClick={toggleShowBase}>Base</Button>
          <Button size="sm" variant={showUpper ? 'secondary' : 'ghost'} onClick={toggleShowUpper}>Upper</Button>
          <Button size="sm" variant={showLoft ? 'secondary' : 'ghost'} onClick={toggleShowLoft}>Loft</Button>
          <Button size="sm" variant={showCounter ? 'secondary' : 'ghost'} onClick={toggleShowCounter}>Counter</Button>
          <Button size="sm" variant={showWalls ? 'secondary' : 'ghost'} onClick={toggleShowWalls}>Walls</Button>
          <Button size="sm" variant={isolateRun ? 'primary' : 'ghost'} onClick={toggleIsolateRun}>Isolate run</Button>
          <Button size="sm" variant={openDoors ? 'primary' : 'secondary'} onClick={toggleOpenDoors}>
            <DoorOpen className="w-3.5 h-3.5" /> Open doors &amp; drawers
          </Button>
          <Button size="sm" variant={showLabels ? 'primary' : 'secondary'} onClick={toggleShowLabels}>
            <Tag className="w-3.5 h-3.5" /> Labels
          </Button>
          <Button size="sm" variant={showDimensions ? 'primary' : 'secondary'} onClick={toggleShowDimensions}>
            <Ruler className="w-3.5 h-3.5" /> Dimensions
          </Button>
          <Button size="sm" variant={showCeiling ? 'primary' : 'secondary'} onClick={toggleShowCeiling}>
            <Layers className="w-3.5 h-3.5" /> Show ceiling
          </Button>
        </div>
      </div>

      {/* Placement Mode Banner (§9.4 item 9) */}
      {placingDef && (
        <div className="bg-brand text-white px-4 py-2 text-[13px] flex items-center justify-between gap-2 z-10">
          <span>
            Placing <strong>{placingDef.name}</strong> — click any wall in 3D to place it.
          </span>
          <button
            type="button"
            onClick={onCancelPlace}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/15 hover:bg-white/25 text-[12px] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" /> Cancel (Esc)
          </button>
        </div>
      )}

      {/* Three.js Canvas */}
      <div
        className="flex-1 min-h-[360px] w-full relative"
        onDoubleClick={(e) => {
          if (e.target.tagName === 'CANVAS') triggerCameraPreset('iso');
        }}
      >
        <Canvas
          frameloop="demand"
          dpr={[1, 2]}
          shadows="soft"
          camera={{ fov: 35, near: 0.2, far: 160 }}
          gl={{ preserveDrawingBuffer: true, antialias: true }}
          onPointerMissed={() => onClearSelection && onClearSelection()}
        >
          <color attach="background" args={['#EAE6DF']} />
          <hemisphereLight args={['#FFFFFF', '#D8D2C8', 0.7]} />
          <ambientLight intensity={0.25} />
          <directionalLight
            position={[W * 0.6, ceiling * 1.2, L * 0.2]}
            intensity={1.0}
            castShadow
            shadow-mapSize={[2048, 2048]}
            shadow-bias={-0.0005}
            shadow-camera-left={-Math.max(W, L)}
            shadow-camera-right={Math.max(W, L)}
            shadow-camera-top={Math.max(W, L)}
            shadow-camera-bottom={-Math.max(W, L)}
          />

          <CameraAndSnapshotRig
            room={room}
            preset={cameraPreset}
            presetSeq={cameraSeq}
            selectedWall={activeWall}
            usedSides={usedSides}
            orbitEnabled={!dragging3D}
          />

          <Room3D
            room={room}
            selectedWall={activeWall}
            showWalls={showWalls}
            showCeiling={showCeiling}
            showDimensions={showDimensions}
            mode={mode}
            onClickWall={(side) => {
              if (placingKind && onPlaceOnWall) {
                onPlaceOnWall(side, placingKind);
              } else {
                onSelect({ kind: 'wall', wallSide: side }, false);
              }
            }}
          />

          {plainRoom.runs.map((run, idx) => (
            <RunGroup3D
              key={run.id}
              run={run}
              W={W}
              L={L}
              ceiling={ceiling}
              roomSpec={room.spec || {}}
              selection={selection}
              hoveredId={hoveredId}
              highlightedIds={highlightedIds}
              openDoors={openDoors}
              showLabels={showLabels}
              showBase={showBase}
              showUpper={showUpper}
              showLoft={showLoft}
              showCounter={showCounter}
              dimmed={isolateRun && idx !== activeRunIndex}
              mode={mode}
              onSelect={onSelect}
              onHover={onHover}
              onContextMenu={onContextMenu}
              onDraggingChange={setDragging3D}
              onMoveModule={onMoveModule}
              onResizeBoundary={onResizeBoundary}
            />
          ))}

          {showGeometryDebug && (
            <GeometryDebug3D room={room} validation={validation} />
          )}
        </Canvas>
      </div>
    </div>
  );
}

export default Scene3D;
