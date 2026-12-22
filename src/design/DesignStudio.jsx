// src/design/DesignStudio.jsx — Full 3-pane Design Studio (Navigator, Elevation/Plan/3D Canvas, Inspector, Measure Card) (§9).
import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Ruler,
  LayoutGrid,
  HelpCircle,
  Eye,
  EyeOff,
  RotateCcw,
  Sparkles,
  Copy,
  Columns,
  Merge,
  Eraser,
  Lock,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import { useProjectStore } from '../store/projectStore.js';
import { useAppStore } from '../store/appStore.js';
import { useStudioStore } from '../store/studioStore.js';
import { toast } from '../store/toastStore.js';
import { GLOSSARY } from '../data/seeds.js';
import { SIDES } from '../core/frames.js';
import { computeTotals, formatINR } from '../core/money.js';
import {
  formatLayoutBadge,
  LAYOUT_LABELS,
  validateSavedRoom,
} from './geometryAdapter.js';
import {
  generateDesignForRoom,
  fixDesignIssue,
  updateRoomModule,
  resizeRoomBoundary,
  splitRoomModule,
  mergeRoomModuleNext,
  clearRoomModuleToGap,
  duplicateRoomModule,
  deleteRoomModule,
  applySizeToSimilar,
  resetModuleToDefault,
  addPaletteModuleToRun,
  fillGapWithWidth,
  moveRoomModule,
  updateRunLength,
  resolveRunRowOverflow,
  updateRoomWall,
  rescaleRectangularRoom,
  nudgeModuleWidth,
} from './designActions.js';
import {
  toggleEntryVerifiedInRoom,
  verifyAllMeasurementsInRoom,
} from '../core/ledger.js';
import { uid } from '../data/factories.js';
import { Button } from '../ui/Button.jsx';
import { Segmented } from '../ui/Segmented.jsx';
import { Select } from '../ui/Select.jsx';
import { Badge } from '../ui/Badge.jsx';
import { KebabMenu } from '../ui/KebabMenu.jsx';
import { Modal } from '../ui/Modal.jsx';
import { BottomSheet } from '../ui/BottomSheet.jsx';
import { EmptyState } from '../ui/EmptyState.jsx';
import { AddRoomModal } from '../components/AddRoomModal.jsx';
import { RoomNavigator } from './RoomNavigator.jsx';
import { Inspector } from './Inspector.jsx';
import { MeasureCardOverlay } from './MeasureCard.jsx';
import { ModulePalette } from './ModulePalette.jsx';
import { ElevationView } from './ElevationView.jsx';
import { PlanView } from './PlanView.jsx';
import { CivilTable } from './CivilTable.jsx';
import { LedgerPanel } from './LedgerPanel.jsx';
import { useStudioKeyboard } from './useStudioKeyboard.js';
import { SkeletonCard } from '../ui/Skeleton.jsx';

const LazyScene3D = React.lazy(() => import('./Scene3D.jsx'));

export function DesignStudio() {
  const navigate = useNavigate();
  const project = useProjectStore((s) => s.project);
  const activeRoomId = useProjectStore((s) => s.activeRoomId);
  const setActiveRoomId = useProjectStore((s) => s.setActiveRoomId);
  const addRoom = useProjectStore((s) => s.addRoom);
  const updateRoom = useProjectStore((s) => s.updateRoom);
  const setRoomLayout = useProjectStore((s) => s.setRoomLayout);
  const setRoomSpec = useProjectStore((s) => s.setRoomSpec);

  const catalog = useAppStore((s) => s.catalog);
  const specOptions = useAppStore((s) => s.specOptions);
  const settings = useAppStore((s) => s.settings);

  const view = useStudioStore((s) => s.view);
  const setView = useStudioStore((s) => s.setView);
  const activeRunIndex = useStudioStore((s) => s.activeRunIndex);
  const setActiveRunIndex = useStudioStore((s) => s.setActiveRunIndex);
  const activeRow = useStudioStore((s) => s.activeRow);
  const setActiveRow = useStudioStore((s) => s.setActiveRow);
  const selection = useStudioStore((s) => s.selection);
  const select = useStudioStore((s) => s.select);
  const clearSelection = useStudioStore((s) => s.clearSelection);
  const measureCardOpen = useStudioStore((s) => s.measureCardOpen);
  const closeMeasureCard = useStudioStore((s) => s.closeMeasureCard);
  const hoveredId = useStudioStore((s) => s.hoveredId);
  const setHoveredId = useStudioStore((s) => s.setHoveredId);
  const highlightedIds = useStudioStore((s) => s.highlightedIds);
  const setHighlightedIds = useStudioStore((s) => s.setHighlightedIds);
  const inspectorTab = useStudioStore((s) => s.inspectorTab);
  const setInspectorTab = useStudioStore((s) => s.setInspectorTab);
  const ignoredOverflows = useStudioStore((s) => s.ignoredOverflows);
  const markOverflowIgnored = useStudioStore((s) => s.markOverflowIgnored);
  const clearOverflowIgnored = useStudioStore((s) => s.clearOverflowIgnored);
  const placingKind = useStudioStore((s) => s.placingKind);
  const setPlacingKind = useStudioStore((s) => s.setPlacingKind);
  const ledgerOpen = useStudioStore((s) => s.ledgerOpen);
  const setLedgerOpen = useStudioStore((s) => s.setLedgerOpen);
  const triggerCameraPreset = useStudioStore((s) => s.triggerCameraPreset);
  const glossaryOpen = useStudioStore((s) => s.glossaryOpen);
  const setGlossaryOpen = useStudioStore((s) => s.setGlossaryOpen);
  const showGeometryDebug = useStudioStore((s) => s.showGeometryDebug);
  const toggleGeometryDebug = useStudioStore((s) => s.toggleGeometryDebug);

  const [addRoomOpen, setAddRoomOpen] = useState(false);
  const [mobilePaletteOpen, setMobilePaletteOpen] = useState(false);
  const [ctxMenu, setCtxMenu] = useState(null);
  const [pendingLayoutChange, setPendingLayoutChange] = useState(null); // { layout, source }
  const [validation, setValidation] = useState({ ok: true, errors: [], warnings: [], issues: [] });

  const rooms = project?.rooms || [];
  const room = rooms.find((r) => r.id === activeRoomId) || rooms[0] || null;
  const mode = settings?.defaults?.displayUnit || 'ftin';

  const env = useMemo(
    () => ({
      catalog,
      specOptions,
      tier: project?.brief?.tier || 'premium',
      catalogMapping: settings?.catalogMapping || {},
      designRules: settings?.designRules || {},
      propertyStatus: project?.client?.propertyStatus || 'new',
      displayUnit: mode,
    }),
    [catalog, specOptions, project?.brief?.tier, project?.client?.propertyStatus, settings, mode]
  );

  // Debounced Design Doctor validation (150 ms) after every room change (U2)
  useEffect(() => {
    if (!room) {
      setValidation({ ok: true, errors: [], warnings: [], issues: [] });
      return;
    }
    const timer = setTimeout(() => {
      setValidation(validateSavedRoom(room));
    }, 150);
    return () => clearTimeout(timer);
  }, [room]);

  // Reset run index & selection when room switches
  useEffect(() => {
    setActiveRunIndex(0);
    setPendingLayoutChange(null);
    clearSelection();
  }, [room?.id, setActiveRunIndex, clearSelection]);

  // Clear highlight pulse after 4 seconds
  useEffect(() => {
    if (!highlightedIds.length) return;
    const t = setTimeout(() => setHighlightedIds([]), 4000);
    return () => clearTimeout(t);
  }, [highlightedIds, setHighlightedIds]);

  useEffect(() => {
    if (!ctxMenu) return;
    const close = () => setCtxMenu(null);
    window.addEventListener('mousedown', close);
    return () => window.removeEventListener('mousedown', close);
  }, [ctxMenu]);

  const counts = useMemo(() => {
    let drawers = 0;
    let lofts = 0;
    let cabinets = 0;
    let baskets = 0;
    for (const r of room?.runs || []) {
      for (const [rName, mods] of Object.entries(r.rows || {})) {
        for (const m of mods || []) {
          if (m.kind === 'gap') continue;
          if (rName === 'loft' || rName === 'wloft') lofts += 1;
          else cabinets += 1;
          drawers += Number(m.parts?.drawers) || 0;
          baskets += Number(m.parts?.baskets) || 0;
        }
      }
    }
    return { drawers, lofts, cabinets, baskets };
  }, [room]);

  if (!project || !room) return null;

  const roomTotals = computeTotals({ rooms: [room], adjustments: {} });
  const unpricedCount = (room.items || []).filter(
    (it) => !it.isFreeGift && !it.isOptional && it.includeInTotal !== false && (Number(it.rate) || 0) <= 0
  ).length;

  const activeRun = room.runs?.[activeRunIndex] || room.runs?.[0] || null;

  // Full Studio Keyboard Map (§9.1)
  useStudioKeyboard({
    room,
    selection,
    placingKind,
    onEscape: () => {
      if (placingKind) setPlacingKind(null);
      else clearSelection();
    },
    onFitView: () => {
      if (view === '3d') triggerCameraPreset('fit');
    },
    onClearToGap: (sel) => {
      updateRoom(room.id, (r) => clearRoomModuleToGap(r, sel.runId, sel.rowName, sel.moduleId, env));
      clearSelection();
      toast.info('Cleared module to free space');
    },
    onDuplicate: (sel) => {
      const { room: next, newId } = duplicateRoomModule(room, sel.runId, sel.rowName, sel.moduleId, env);
      updateRoom(room.id, next);
      select({ ...sel, moduleId: newId }, { openCard: false });
      toast.success('Duplicated module');
    },
    onNudgePosition: (sel, dir) => {
      const targetRun = (room.runs || []).find((r) => r.id === sel.runId);
      const list = targetRun?.rows?.[sel.rowName] || [];
      const idx = list.findIndex((m) => m.id === sel.moduleId);
      const nextIdx = idx + dir;
      if (idx !== -1 && nextIdx >= 0 && nextIdx < list.length) {
        updateRoom(room.id, (r) => moveRoomModule(r, sel.runId, sel.rowName, idx, nextIdx, env));
      }
    },
    onResizeStep: (sel, deltaFt) => {
      updateRoom(room.id, (r) => nudgeModuleWidth(r, sel.runId, sel.rowName, sel.moduleId, deltaFt, env));
    },
    onCycleModule: (dir) => {
      if (!activeRun) return;
      const list = (activeRun.rows?.[activeRow] || []).filter((m) => m.kind !== 'gap');
      if (!list.length) return;
      const curIdx = list.findIndex((m) => m.id === selection?.moduleId);
      const nextIdx =
        curIdx === -1
          ? dir > 0
            ? 0
            : list.length - 1
          : (curIdx + dir + list.length) % list.length;
      select(
        { kind: 'module', runId: activeRun.id, rowName: activeRow, moduleId: list[nextIdx].id },
        { openCard: false }
      );
    },
  });

  const handleRegenerate = (overrides = {}) => {
    const res = generateDesignForRoom(room, env, overrides, project);
    if (res.ok === false && res.errors?.length) {
      // Do NOT save invalid design; open Design Doctor with the errors (U2)
      setValidation(res.validation || { ok: false, errors: res.errors, warnings: [], issues: res.errors });
      setInspectorTab('check');
      toast.error(res.errors[0].message);
      return false;
    }
    updateRoom(room.id, res.room);
    if (res.validation) setValidation(res.validation);
    setPendingLayoutChange(null);
    setActiveRunIndex(0);
    clearSelection();
    if (res.toastText) {
      toast.success(res.toastText);
      if (res.warnings && res.warnings.length) toast.warning(res.warnings[0]);
    } else if (res.warnings && res.warnings.length) {
      toast.warning(res.warnings[0]);
    } else {
      toast.success(`${room.name} design generated & quote synced`);
    }
    return true;
  };

  const handleChangeLayout = (layout) => {
    setRoomLayout(room.id, layout, 'user');
    if (room.options?.hasManualEdits && (room.runs || []).length > 0) {
      setPendingLayoutChange({ layout, source: 'user' });
      return;
    }
    handleRegenerate({ layout, layoutSource: 'user' });
  };

  const handleToggleWall = (side) => {
    const current = Array.isArray(room.allowedWalls) && room.allowedWalls.length
      ? room.allowedWalls
      : SIDES;
    const exists = current.includes(side);
    const nextAllowed = exists ? current.filter((s) => s !== side) : [...current, side];
    if (nextAllowed.length === 0) {
      toast.warning('Keep at least one wall enabled for the kitchen.');
      return;
    }
    updateRoom(room.id, (r) => ({ ...r, allowedWalls: nextAllowed }));
    if (room.options?.hasManualEdits && (room.runs || []).length > 0) {
      setPendingLayoutChange({ layout: room.layout || 'L', source: room.layoutSource || 'user', allowedWalls: nextAllowed });
      return;
    }
    handleRegenerate({ allowedWalls: nextAllowed });
  };

  const handleSelectIssue = (issue) => {
    if (!issue) return;
    if (issue.runId) {
      const idx = (room.runs || []).findIndex((r) => r.id === issue.runId);
      if (idx !== -1) setActiveRunIndex(idx);
    }
    if (issue.moduleId) {
      for (const r of room.runs || []) {
        for (const [rName, mods] of Object.entries(r.rows || {})) {
          if ((mods || []).some((m) => m.id === issue.moduleId)) {
            select({ kind: 'module', runId: r.id, rowName: rName, moduleId: issue.moduleId }, { openCard: false });
            setHighlightedIds([issue.moduleId]);
            return;
          }
        }
      }
    }
  };

  const handleFixIssue = (issue, fixAction) => {
    const res = fixDesignIssue(room, issue, fixAction, env);
    if (res.ok === false && res.errors?.length) {
      setValidation(res.validation || { ok: false, errors: res.errors, warnings: [], issues: res.errors });
      toast.error(res.errors[0].message);
      return;
    }
    if (res.room) {
      updateRoom(room.id, res.room);
      const nextVal = res.validation || validateSavedRoom(res.room);
      setValidation(nextVal);
      if (res.toastText) toast.success(res.toastText);
      else toast.success('Applied fix');
    }
  };

  const handleUpdateModule = (runId, rowName, moduleId, patch) => {
    clearOverflowIgnored(runId, rowName);
    updateRoom(room.id, (r) => updateRoomModule(r, runId, rowName, moduleId, patch, env));
  };

  const handleModuleAction = (action, ctx) => {
    const { run, rowName, mod } = ctx;
    if (action === 'duplicate') {
      const { room: next, newId } = duplicateRoomModule(room, run.id, rowName, mod.id, env);
      updateRoom(room.id, next);
      select({ kind: 'module', runId: run.id, rowName, moduleId: newId }, { openCard: false });
      toast.success('Module duplicated');
    } else if (action === 'split') {
      const { room: next } = splitRoomModule(room, run.id, rowName, mod.id, env);
      updateRoom(room.id, next);
      toast.success('Module split in two');
    } else if (action === 'merge') {
      updateRoom(room.id, (r) => mergeRoomModuleNext(r, run.id, rowName, mod.id, env));
      toast.success('Merged with next module');
    } else if (action === 'clear' || action === 'delete') {
      updateRoom(room.id, (r) =>
        action === 'clear'
          ? clearRoomModuleToGap(r, run.id, rowName, mod.id, env)
          : deleteRoomModule(r, run.id, rowName, mod.id, env)
      );
      clearSelection();
      toast.info('Cleared module to free space');
    } else if (action === 'lock') {
      handleUpdateModule(run.id, rowName, mod.id, { locked: !mod.locked });
    } else if (action === 'applySimilar') {
      updateRoom(room.id, (r) => applySizeToSimilar(r, mod, env));
      toast.success('Applied size to similar modules in this room');
    } else if (action === 'reset') {
      updateRoom(room.id, (r) => resetModuleToDefault(r, run.id, rowName, mod.id, env));
      toast.success('Reset to default size');
    }
  };

  const handleAddPaletteModule = (kind) => {
    if (view === '3d') {
      setPlacingKind(placingKind === kind ? null : kind);
      setMobilePaletteOpen(false);
      return;
    }
    let targetRun = activeRun;
    if (!targetRun) {
      const { room: seeded } = generateDesignForRoom(room, env, {}, project);
      updateRoom(room.id, seeded);
      toast.info('Created starter layout — click again to add module');
      return;
    }
    const replaceGapId = selection?.kind === 'module' ? selection.moduleId : null;
    const { room: next, module: created, rowName } = addPaletteModuleToRun(
      room,
      targetRun.id,
      kind,
      { replaceGapId },
      env
    );
    updateRoom(room.id, next);
    setActiveRow(rowName);
    select({ kind: 'module', runId: targetRun.id, rowName, moduleId: created.id }, { openCard: false });
    setMobilePaletteOpen(false);
    toast.success('Added module');
  };

  const handlePlaceOnWall3D = (wallSide, kind) => {
    let targetRun = (room.runs || []).find((r) => r.wall === wallSide);
    let baseRoom = room;
    if (!targetRun) {
      const wallObj = (room.walls || []).find((w) => w.side === wallSide);
      const len = wallObj?.lengthFt?.v || room.widthFt?.v || 10;
      targetRun = {
        id: uid('run'),
        wall: wallSide,
        role: (room.runs || []).length === 0 ? 'main' : 'return',
        lengthFt: len,
        deductFt: 0,
        netFt: len,
        rows: { base: [], upper: [], loft: [], tall: [], floor: [], panel: [], desk: [] },
      };
      baseRoom = { ...room, runs: [...(room.runs || []), targetRun] };
    }
    const { room: next, module: created, rowName } = addPaletteModuleToRun(
      baseRoom,
      targetRun.id,
      kind,
      {},
      env
    );
    updateRoom(room.id, next);
    setPlacingKind(null);
    select({ kind: 'module', runId: targetRun.id, rowName, moduleId: created.id }, { openCard: false });
    toast.success(`Placed on Wall ${wallSide}`);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Studio Toolbar (max 5 visible controls per §3.1 & §9.1) */}
      <div className="bg-surface border-b border-border px-3 md:px-4 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {/* 1. View Switcher */}
          <Segmented
            size="sm"
            ariaLabel="Design view"
            value={view}
            onChange={setView}
            options={[
              { value: 'elevation', label: 'Elevation' },
              { value: 'plan', label: 'Plan' },
              { value: '3d', label: '3D' },
            ]}
          />

          {/* 2. Measurements (opens Measurement Ledger §6.6) */}
          <Button size="sm" variant="secondary" onClick={() => setLedgerOpen(true)}>
            <Ruler className="w-3.5 h-3.5" /> Measurements
          </Button>

          {/* 3. Palette toggle */}
          <Button
            size="sm"
            variant={inspectorTab === 'add' ? 'primary' : 'secondary'}
            onClick={() => {
              if (window.innerWidth < 1100) setMobilePaletteOpen(true);
              else setInspectorTab(inspectorTab === 'add' ? 'selected' : 'add');
            }}
          >
            <LayoutGrid className="w-3.5 h-3.5" /> Palette
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Wall choice summary badge for non-kitchen rooms (U5 §7) */}
          {room.wallSummary && room.type !== 'kitchen' && (
            <Badge variant="neutral">{room.wallSummary}</Badge>
          )}

          {/* Layout Badge (U2) */}
          {room.type !== 'civil' && room.type !== 'gifts' && (
            <Select
              aria-label="Room layout badge"
              size="sm"
              value={room.layout || 'straight'}
              onChange={handleChangeLayout}
              options={(room.type === 'kitchen' || room.type === 'utility'
                ? ['straight', 'L', 'U', 'parallel', 'island']
                : ['straight', 'L', 'U']
              ).map((val) => ({
                value: val,
                label:
                  val === (room.layout || 'straight')
                    ? formatLayoutBadge(val, room.layoutSource)
                    : LAYOUT_LABELS[val],
              }))}
              className="w-48"
            />
          )}

          {/* 4. Style preset */}
          {room.type !== 'civil' && room.type !== 'gifts' && (
            <Select
              aria-label="Design style"
              size="sm"
              value={room.style || 'balanced'}
              onChange={(style) => handleRegenerate({ style })}
              options={[
                { value: 'budget', label: 'Style: Budget' },
                { value: 'balanced', label: 'Style: Balanced' },
                { value: 'premium', label: 'Style: Premium' },
              ]}
              className="w-36"
            />
          )}

          {/* 5. More menu */}
          <KebabMenu
            label="More design actions"
            size="sm"
            items={[
              {
                label: room.flags?.hideInPdf ? 'Show room in PDF' : 'Hide room in PDF',
                icon: room.flags?.hideInPdf ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />,
                onClick: () =>
                  updateRoom(room.id, (r) => ({
                    ...r,
                    flags: { ...(r.flags || {}), hideInPdf: !r.flags?.hideInPdf },
                  })),
              },
              {
                label: showGeometryDebug ? 'Hide Geometry debug' : 'Geometry debug',
                icon: <LayoutGrid className="w-4 h-4" />,
                onClick: () => {
                  if (view !== '3d') setView('3d');
                  toggleGeometryDebug();
                },
              },
              {
                label: 'What does this mean? (Glossary)',
                icon: <HelpCircle className="w-4 h-4" />,
                onClick: () => setGlossaryOpen(true),
              },
              { divider: true },
              {
                label: 'Reset room design',
                icon: <RotateCcw className="w-4 h-4" />,
                onClick: () => handleRegenerate(),
              },
            ]}
          />
        </div>
      </div>

      {/* 3-Pane Studio Workspace */}
      <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
        {/* Left: Room Navigator (240px) */}
        <RoomNavigator
          project={project}
          activeRoomId={room.id}
          onSelectRoom={setActiveRoomId}
          onAddRoom={() => setAddRoomOpen(true)}
        />

        {/* Centre: Canvas + Live Strip */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          {/* Legacy migration banner (U1/U2) */}
          {room.needsRegenerate && (
            <div className="bg-[#FEF4E4] border-b border-[#F3D8A8] px-4 py-2 text-[13px] text-[#8A5A12] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>This saved design uses the older wall format. Regenerate to align it with the new geometry engine.</span>
              </div>
              <Button size="sm" variant="primary" onClick={() => handleRegenerate()}>
                Regenerate design
              </Button>
            </div>
          )}

          {/* Layout changed banner when manual edits exist (U2) */}
          {pendingLayoutChange && (
            <div className="bg-[#EEF4FC] border-b border-[#C7DCF6] px-4 py-2 text-[13px] text-[#1D4E89] flex flex-wrap items-center justify-between gap-2">
              <span>
                Layout changed to <strong>{LAYOUT_LABELS[pendingLayoutChange.layout] || pendingLayoutChange.layout}</strong>. Regenerate design?
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() =>
                    handleRegenerate({
                      layout: pendingLayoutChange.layout,
                      layoutSource: pendingLayoutChange.source,
                      ...(pendingLayoutChange.allowedWalls ? { allowedWalls: pendingLayoutChange.allowedWalls } : {}),
                    })
                  }
                >
                  Regenerate
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setPendingLayoutChange(null)}>
                  Keep current
                </Button>
              </div>
            </div>
          )}

          {/* Design Doctor blocking error banner (U2) */}
          {(validation?.errors?.length || 0) > 0 && (
            <div className="bg-[#FDECEC] border-b border-[#F4C2C2] px-4 py-2 text-[13px] text-danger flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  This design has <strong>{validation.errors.length} problem{validation.errors.length === 1 ? '' : 's'}</strong>. Fix them before sending a quote.
                </span>
              </div>
              <Button size="sm" variant="secondary" onClick={() => setInspectorTab('check')}>
                Open Design Check
              </Button>
            </div>
          )}

          {room.type === 'civil' ? (
            <CivilTable
              project={project}
              civilRoom={room}
              config={env.designRules}
              mode={mode}
              onUpdateCivilOptions={(optPatch) => {
                const { room: synced } = generateDesignForRoom(
                  room,
                  env,
                  { options: optPatch },
                  project
                );
                updateRoom(room.id, synced);
              }}
              onSyncCivil={() => {
                const { room: synced } = generateDesignForRoom(room, env, {}, project);
                updateRoom(room.id, synced);
                toast.success('Civil measurement lines synced to Quote');
              }}
            />
          ) : room.type === 'gifts' ? (
            <div className="flex-1 flex items-center justify-center p-6">
              <EmptyState
                title={room.name}
                description="Free Gifts / Upgrades are managed as quote lines on the Quote tab."
                actionLabel="Open in Quote"
                onAction={() => navigate(`/project/${project.id}/quote`)}
              />
            </div>
          ) : (room.runs || []).length === 0 ? (
            <div className="flex-1 flex items-center justify-center p-6">
              <EmptyState
                icon={<Sparkles className="w-6 h-6" />}
                title={`No design in ${room.name} yet`}
                description="Generate an exact measurement-driven layout now, then click any cabinet to customize sizes."
                actionLabel={`Generate ${room.name} design`}
                onAction={() => handleRegenerate()}
              />
            </div>
          ) : view === 'elevation' ? (
            <ElevationView
              room={room}
              activeRunIndex={activeRunIndex}
              onSelectRunIndex={setActiveRunIndex}
              activeRow={activeRow}
              onSelectRow={setActiveRow}
              selection={selection}
              hoveredId={hoveredId}
              highlightedIds={highlightedIds}
              ignoredOverflows={ignoredOverflows}
              mode={mode}
              onSelectModule={(sel, openCard) => select(sel, { openCard })}
              onDoubleClickModule={(sel) => select(sel, { openCard: true })}
              onHoverModule={setHoveredId}
              onResizeBoundary={(rId, rn, idx, delta) =>
                updateRoom(room.id, (r) => resizeRoomBoundary(r, rId, rn, idx, delta, env))
              }
              onSplitModule={(rId, rn, mId) => {
                const { room: next } = splitRoomModule(room, rId, rn, mId, env);
                updateRoom(room.id, next);
              }}
              onClearModule={(rId, rn, mId) => {
                updateRoom(room.id, (r) => clearRoomModuleToGap(r, rId, rn, mId, env));
                clearSelection();
              }}
              onMoveModule={(rId, rn, fromIdx, toIdx) =>
                updateRoom(room.id, (r) => moveRoomModule(r, rId, rn, fromIdx, toIdx, env))
              }
              onDropPaletteKind={(rId, kind, idx, gapId) => {
                const { room: next, module: created, rowName } = addPaletteModuleToRun(
                  room,
                  rId,
                  kind,
                  { atIndex: idx, replaceGapId: gapId },
                  env
                );
                updateRoom(room.id, next);
                select({ kind: 'module', runId: rId, rowName, moduleId: created.id }, { openCard: false });
              }}
              onFillGap={(rId, rn, gapId, kind, widthFt) => {
                const { room: next, module: created } = fillGapWithWidth(
                  room,
                  rId,
                  rn,
                  gapId,
                  kind,
                  widthFt,
                  env
                );
                updateRoom(room.id, next);
                select({ kind: 'module', runId: rId, rowName: rn, moduleId: created.id }, { openCard: false });
              }}
              onUpdateRunLength={(rId, nextLen) =>
                updateRoom(room.id, (r) => updateRunLength(r, rId, nextLen, env))
              }
              onResolveOverflow={(rId, rn, act) => {
                clearOverflowIgnored(rId, rn);
                updateRoom(room.id, (r) => resolveRunRowOverflow(r, rId, rn, act, env));
                toast.success(act === 'shrink' ? 'Shrunk row to fit wall' : 'Extended wall to fit row');
              }}
              onIgnoreOverflow={(rId, rn) => markOverflowIgnored(rId, rn)}
              onOpenContextMenu={setCtxMenu}
              onSelectOpening={(side, opId, anchorRect) =>
                select({ kind: 'opening', wallSide: side, openingId: opId, anchorRect }, { openCard: true })
              }
            />
          ) : view === 'plan' ? (
            <PlanView
              room={room}
              mode={mode}
              selection={selection}
              onClickRun={(runIdx) => {
                setActiveRunIndex(runIdx);
                setView('elevation');
              }}
              onClickWall={(side, anchorRect) =>
                select({ kind: 'wall', wallSide: side, anchorRect }, { openCard: true })
              }
              onClickRoomDims={(anchorRect) =>
                select({ kind: 'room', anchorRect }, { openCard: true })
              }
            />
          ) : (
            <Suspense
              fallback={
                <div className="flex-1 flex items-center justify-center p-6">
                  <div className="w-80">
                    <SkeletonCard />
                    <p className="text-center text-[13px] text-muted mt-2">Loading 3D studio…</p>
                  </div>
                </div>
              }
            >
              <LazyScene3D
                room={room}
                validation={validation}
                activeRunIndex={activeRunIndex}
                selection={selection}
                hoveredId={hoveredId}
                highlightedIds={highlightedIds}
                placingKind={placingKind}
                mode={mode}
                onSelect={(sel, openCard) => select(sel, { openCard })}
                onClearSelection={clearSelection}
                onHover={setHoveredId}
                onContextMenu={setCtxMenu}
                onMoveModule={(rId, rn, fromIdx, toIdx) =>
                  updateRoom(room.id, (r) => moveRoomModule(r, rId, rn, fromIdx, toIdx, env))
                }
                onResizeBoundary={(rId, rn, idx, delta) =>
                  updateRoom(room.id, (r) => resizeRoomBoundary(r, rId, rn, idx, delta, env))
                }
                onPlaceOnWall={handlePlaceOnWall3D}
                onCancelPlace={() => setPlacingKind(null)}
                fallbackNode={
                  <ElevationView
                    room={room}
                    activeRunIndex={activeRunIndex}
                    onSelectRunIndex={setActiveRunIndex}
                    activeRow={activeRow}
                    onSelectRow={setActiveRow}
                    selection={selection}
                    hoveredId={hoveredId}
                    highlightedIds={highlightedIds}
                    ignoredOverflows={ignoredOverflows}
                    mode={mode}
                    onSelectModule={(sel, openCard) => select(sel, { openCard })}
                    onDoubleClickModule={(sel) => select(sel, { openCard: true })}
                    onHoverModule={setHoveredId}
                    onResizeBoundary={(rId, rn, idx, delta) =>
                      updateRoom(room.id, (r) => resizeRoomBoundary(r, rId, rn, idx, delta, env))
                    }
                    onSplitModule={(rId, rn, mId) => {
                      const { room: next } = splitRoomModule(room, rId, rn, mId, env);
                      updateRoom(room.id, next);
                    }}
                    onClearModule={(rId, rn, mId) => {
                      updateRoom(room.id, (r) => clearRoomModuleToGap(r, rId, rn, mId, env));
                      clearSelection();
                    }}
                    onMoveModule={(rId, rn, fromIdx, toIdx) =>
                      updateRoom(room.id, (r) => moveRoomModule(r, rId, rn, fromIdx, toIdx, env))
                    }
                    onUpdateRunLength={(rId, nextLen) =>
                      updateRoom(room.id, (r) => updateRunLength(r, rId, nextLen, env))
                    }
                    onResolveOverflow={(rId, rn, act) => {
                      clearOverflowIgnored(rId, rn);
                      updateRoom(room.id, (r) => resolveRunRowOverflow(r, rId, rn, act, env));
                    }}
                    onIgnoreOverflow={(rId, rn) => markOverflowIgnored(rId, rn)}
                    onOpenContextMenu={setCtxMenu}
                  />
                }
              />
            </Suspense>
          )}

          {/* Live Counters & Honest Estimate Strip (§9.1) */}
          <div className="bg-surface border-t border-border px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-[12px] tabular-nums">
            <div className="flex flex-wrap items-center gap-3 text-muted">
              <span>Cabinets: <strong className="text-ink">{counts.cabinets}</strong></span>
              <span>Drawers: <strong className="text-ink">{counts.drawers}</strong></span>
              <span>Lofts: <strong className="text-ink">{counts.lofts}</strong></span>
              {counts.baskets > 0 && (
                <span>Baskets: <strong className="text-ink">{counts.baskets}</strong></span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {unpricedCount > 0 && (
                <Badge variant="warning">{unpricedCount} line(s) need a price</Badge>
              )}
              <button
                type="button"
                onClick={() => navigate(`/project/${project.id}/quote`)}
                className="font-semibold text-brand hover:underline cursor-pointer"
              >
                {roomTotals.subtotal > 0
                  ? `Est. ₹${formatINR(roomTotals.subtotal)}`
                  : 'Add price in Quote'}
              </button>
            </div>
          </div>
        </div>

        {/* Right: Inspector (340px desktop) */}
        <Inspector
          room={room}
          project={project}
          inspectorTab={inspectorTab}
          onTabChange={setInspectorTab}
          selection={selection}
          catalog={catalog}
          specOptions={specOptions}
          tier={env.tier}
          catalogMapping={env.catalogMapping}
          mode={mode}
          placingKind={placingKind}
          onUpdateModule={handleUpdateModule}
          onModuleAction={handleModuleAction}
          onUpdateWall={(side, updater) =>
            updateRoom(room.id, (r) => updateRoomWall(r, side, updater, env))
          }
          onUpdateRoomDims={(patch) =>
            updateRoom(room.id, (r) => rescaleRectangularRoom(r, patch, env))
          }
          onSelectOpening={(side, opId) =>
            select({ kind: 'opening', wallSide: side, openingId: opId }, { openCard: false })
          }
          onJumpToQuoteLine={() => navigate(`/project/${project.id}/quote`)}
          onAddPaletteModule={handleAddPaletteModule}
          onStartPlace={setPlacingKind}
          onChangeLayout={handleChangeLayout}
          onToggleWall={handleToggleWall}
          onChangeStyle={(style) => handleRegenerate({ style })}
          onChangeRoomOptions={(optPatch) => handleRegenerate({ options: optPatch })}
          onRegenerateDesign={() => handleRegenerate()}
          onChangeSpec={(key, val) => setRoomSpec(room.id, key, val, specOptions, catalog)}
          validation={validation}
          onSelectIssue={handleSelectIssue}
          onFixIssue={handleFixIssue}
        />
      </div>

      {/* Floating Measure Card Overlay (Popover beside selection on desktop, BottomSheet <1100px) */}
      <MeasureCardOverlay
        open={measureCardOpen}
        onClose={closeMeasureCard}
        room={room}
        selection={selection}
        catalog={catalog}
        specOptions={specOptions}
        tier={env.tier}
        catalogMapping={env.catalogMapping}
        mode={mode}
        onUpdateModule={handleUpdateModule}
        onModuleAction={handleModuleAction}
        onUpdateWall={(side, updater) =>
          updateRoom(room.id, (r) => updateRoomWall(r, side, updater, env))
        }
        onUpdateRoomDims={(patch) =>
          updateRoom(room.id, (r) => rescaleRectangularRoom(r, patch, env))
        }
        onSelectOpening={(side, opId) =>
          select({ kind: 'opening', wallSide: side, openingId: opId }, { openCard: true })
        }
        onJumpToQuoteLine={() => navigate(`/project/${project.id}/quote`)}
      />

      {/* Right-click Module Context Menu */}
      {ctxMenu && (
        <div
          role="menu"
          style={{
            position: 'fixed',
            top: Math.min(ctxMenu.y, window.innerHeight - 260),
            left: Math.min(ctxMenu.x, window.innerWidth - 200),
          }}
          onMouseDown={(e) => e.stopPropagation()}
          className="z-50 min-w-[185px] bg-surface border border-border rounded-card shadow-xl py-1.5"
        >
          {[
            { id: 'duplicate', label: 'Duplicate', icon: <Copy className="w-4 h-4" /> },
            { id: 'split', label: 'Split in two', icon: <Columns className="w-4 h-4" />, disabled: ctxMenu.mod.locked },
            { id: 'merge', label: 'Merge with next', icon: <Merge className="w-4 h-4" />, disabled: ctxMenu.mod.locked || ctxMenu.idx >= ctxMenu.rowLength - 1 },
            { id: 'clear', label: 'Clear to space', icon: <Eraser className="w-4 h-4" /> },
            { id: 'lock', label: ctxMenu.mod.locked ? 'Unlock' : 'Lock', icon: <Lock className="w-4 h-4" /> },
            { id: 'delete', label: 'Delete', icon: <Trash2 className="w-4 h-4" />, danger: true },
          ].map((it) => (
            <button
              key={it.id}
              type="button"
              disabled={it.disabled}
              onClick={() => {
                const runObj = room.runs.find((r) => r.id === ctxMenu.runId);
                setCtxMenu(null);
                if (runObj) handleModuleAction(it.id, { ...ctxMenu, run: runObj });
              }}
              className={`w-full px-3.5 py-2 text-left text-[13px] flex items-center gap-2 ${
                it.danger ? 'text-danger hover:bg-[#FDECEC]' : 'text-ink hover:bg-canvas'
              } ${it.disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}`}
            >
              {it.icon}
              <span>{it.label}</span>
            </button>
          ))}
        </div>
      )}

      {/* Mobile Palette Sheet */}
      <BottomSheet
        open={mobilePaletteOpen}
        onClose={() => setMobilePaletteOpen(false)}
        title="Add module"
      >
        <ModulePalette
          roomType={room.type}
          mode={mode}
          compact
          placingKind={placingKind}
          onClickModule={handleAddPaletteModule}
        />
      </BottomSheet>

      {/* Add Room Modal (creates sensible default design & synced lines immediately!) */}
      <AddRoomModal
        open={addRoomOpen}
        onClose={() => setAddRoomOpen(false)}
        onSelectType={(typeId) => {
          const r = addRoom(typeId);
          if (r) {
            const { room: generated } = generateDesignForRoom(r, env, {}, project);
            updateRoom(r.id, generated);
            toast.success(`Added ${r.name} with default design`);
          }
        }}
      />

      {/* Measurement Ledger Modal (§6.6) */}
      <LedgerPanel
        open={ledgerOpen}
        onClose={() => setLedgerOpen(false)}
        project={project}
        activeRoomId={room.id}
        mode={mode}
        onToggleVerified={(entry, nextVer) =>
          updateRoom(entry.roomId, (r) => toggleEntryVerifiedInRoom(r, entry, nextVer))
        }
        onVerifyAllInRoom={(targetRoomId) => {
          updateRoom(targetRoomId, (r) => verifyAllMeasurementsInRoom(r));
          toast.success('Marked all measurements in room as verified');
        }}
      />

      {/* English + Hinglish Glossary Modal (§C.1) */}
      <Modal
        open={glossaryOpen}
        onClose={() => setGlossaryOpen(false)}
        title="What does this mean? (Interior Glossary)"
        description="Common kitchen and wardrobe terms in English and Hinglish."
        size="lg"
      >
        <div className="divide-y divide-border text-[13px]">
          {GLOSSARY.map((g) => (
            <div key={g.term} className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
              <strong className="text-ink">{g.term}</strong>
              <span className="text-muted">
                {g.en} · <em className="text-brand not-italic font-medium">{g.hi}</em>
              </span>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
}

export default DesignStudio;
