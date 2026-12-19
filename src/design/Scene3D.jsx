// src/design/Scene3D.jsx — Lazy-loaded Three.js 3D Studio Canvas with 3D drag/resize & click-wall placement (§9.4).
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { DoorOpen, Tag, Ruler, Layers, AlertTriangle, X } from 'lucide-react';
import { offsets } from '../core/rowOps.js';
import { getModuleElevation } from '../core/constraints.js';
import { getModuleDef } from '../core/moduleCatalog.js';
import { wallTransform } from './materials3D.js';
import { hasWebGLSupport, register3DCapturer, setCachedSnapshot } from './snapshot3D.js';
import { Room3D } from './Room3D.jsx';
import { Module3D } from './Module3D.jsx';
import { Button } from '../ui/Button.jsx';
import { useStudioStore } from '../store/studioStore.js';

function computeCameraPosition(preset, W, L, ceiling, selectedWall = 'N') {
  const cx = W / 2;
  const cy = Math.min(ceiling * 0.42, 4.2);
  const cz = L / 2;
  const maxDim = Math.max(W, L, ceiling, 8);
  const rad = 1.9 * maxDim;

  if (preset === 'top') return { pos: [cx, rad * 1.15, cz + 0.01], target: [cx, 0, cz] };
  if (preset === 'left') return { pos: [cx - rad, cy + 2, cz], target: [cx, cy, cz] };
  if (preset === 'right') return { pos: [cx + rad, cy + 2, cz], target: [cx, cy, cz] };
  if (preset === 'front') {
    if (selectedWall === 'E') return { pos: [cx - rad * 0.85, cy + 1, cz], target: [W, cy, cz] };
    if (selectedWall === 'W') return { pos: [cx + rad * 0.85, cy + 1, cz], target: [0, cy, cz] };
    if (selectedWall === 'S') return { pos: [cx, cy + 1, cz - rad * 0.85], target: [cx, cy, L] };
    return { pos: [cx, cy + 1, cz + rad * 0.85], target: [cx, cy, 0] };
  }
  const az = (35 * Math.PI) / 180;
  const pol = (60 * Math.PI) / 180;
  return {
    pos: [
      cx + rad * Math.sin(pol) * Math.sin(az),
      cy + rad * Math.cos(pol),
      cz + rad * Math.sin(pol) * Math.cos(az),
    ],
    target: [cx, cy, cz],
  };
}

function CameraAndSnapshotRig({ room, preset, presetSeq, selectedWall, orbitEnabled }) {
  const { camera, gl, scene, invalidate } = useThree();
  const controlsRef = useRef(null);

  const W = Math.max(4, Number(room?.widthFt?.v ?? 10) || 10);
  const L = Math.max(4, Number(room?.lengthFt?.v ?? 12) || 12);
  const ceiling = Math.max(7, Number(room?.ceilingFt?.v ?? 10) || 10);

  const applyPreset = (pName) => {
    const { pos, target } = computeCameraPosition(pName, W, L, ceiling, selectedWall);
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
  }, [preset, presetSeq, room?.id, W, L, ceiling]);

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
  mode,
  onSelect,
  onHover,
  onContextMenu,
  onDraggingChange,
  onMoveModule,
  onResizeBoundary,
}) {
  const groupRef = useRef(null);
  const tf = useMemo(() => wallTransform(run.wall || 'N', W, L), [run.wall, W, L]);
  const deduct = run.deductFt || 0;

  return (
    <group ref={groupRef} position={tf.position} rotation={[0, tf.rotationY, 0]}>
      {Object.entries(run.rows || {}).map(([rowName, mods]) => {
        const list = mods || [];
        const posList = offsets(list);
        return list.map((mod, idx) => (
          <Module3D
            key={mod.id}
            mod={mod}
            modIdx={idx}
            rowLength={list.length}
            rowPositions={posList}
            prevLocked={Boolean(list[idx - 1]?.locked)}
            nextLocked={Boolean(list[idx + 1]?.locked)}
            runId={run.id}
            rowName={rowName}
            offsetX={posList[idx].start + deduct}
            deductFt={deduct}
            runNetFt={run.netFt || 10}
            elevationY={getModuleElevation(mod, rowName, ceiling)}
            wallGroupRef={groupRef}
            roomSpec={roomSpec}
            isSelected={selection?.moduleId === mod.id}
            selectedPartId={selection?.partId}
            isHovered={hoveredId === mod.id}
            isHighlighted={highlightedIds.includes(mod.id)}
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
        ));
      })}
    </group>
  );
}

export function Scene3D({
  room,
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
  const cameraPreset = useStudioStore((s) => s.cameraPreset);
  const cameraSeq = useStudioStore((s) => s.cameraSeq);
  const toggleOpenDoors = useStudioStore((s) => s.toggleOpenDoors);
  const toggleShowLabels = useStudioStore((s) => s.toggleShowLabels);
  const toggleShowDimensions = useStudioStore((s) => s.toggleShowDimensions);
  const toggleShowCeiling = useStudioStore((s) => s.toggleShowCeiling);
  const triggerCameraPreset = useStudioStore((s) => s.triggerCameraPreset);

  const webglOk = useMemo(() => hasWebGLSupport(), []);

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

  const W = Math.max(4, Number(room?.widthFt?.v ?? 10) || 10);
  const L = Math.max(4, Number(room?.lengthFt?.v ?? 12) || 12);
  const ceiling = Math.max(7, Number(room?.ceilingFt?.v ?? 10) || 10);
  const activeWall = room?.runs?.[activeRunIndex]?.wall || 'N';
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

        <div className="flex flex-wrap items-center gap-1.5">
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
          shadows
          camera={{ fov: 35, near: 0.2, far: 160 }}
          gl={{ preserveDrawingBuffer: true, antialias: true }}
          onPointerMissed={() => onClearSelection && onClearSelection()}
        >
          <color attach="background" args={['#EAE6DF']} />
          <hemisphereLight args={['#FFFFFF', '#D8D2C8', 0.85]} />
          <directionalLight position={[W + 10, ceiling + 14, L + 10]} intensity={1.0} castShadow />

          <CameraAndSnapshotRig
            room={room}
            preset={cameraPreset}
            presetSeq={cameraSeq}
            selectedWall={activeWall}
            orbitEnabled={!dragging3D}
          />

          <Room3D
            room={room}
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

          {(room?.runs || []).map((run) => (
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
              mode={mode}
              onSelect={onSelect}
              onHover={onHover}
              onContextMenu={onContextMenu}
              onDraggingChange={setDragging3D}
              onMoveModule={onMoveModule}
              onResizeBoundary={onResizeBoundary}
            />
          ))}
        </Canvas>
      </div>
    </div>
  );
}

export default Scene3D;
