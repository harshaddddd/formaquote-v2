// src/design/MeasureCard.jsx — Universal Measure Card for module, part, wall, opening, and room (§6.3).
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Copy,
  Columns,
  Merge,
  Eraser,
  Lock,
  Unlock,
  Trash2,
  RotateCcw,
  CheckCheck,
  Plus,
  ExternalLink,
} from 'lucide-react';
import { getModuleDef } from '../core/moduleCatalog.js';
import { computeModulePriceImpact } from '../core/billingBridge.js';
import { formatINR } from '../core/money.js';
import { formatLength, r2 } from '../core/measure.js';
import { MeasureInput } from '../ui/MeasureInput.jsx';
import { Stepper } from '../ui/Stepper.jsx';
import { Select } from '../ui/Select.jsx';
import { Segmented } from '../ui/Segmented.jsx';
import { Toggle } from '../ui/Toggle.jsx';
import { Button } from '../ui/Button.jsx';
import { Badge } from '../ui/Badge.jsx';
import { Popover } from '../ui/Popover.jsx';
import { BottomSheet } from '../ui/BottomSheet.jsx';
import { ConfirmDialog } from '../ui/ConfirmDialog.jsx';
import { makeDim, uid } from '../data/factories.js';

function useIsCompactViewport() {
  const [compact, setCompact] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 1100 : false
  );
  useEffect(() => {
    const onResize = () => setCompact(window.innerWidth < 1100);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return compact;
}

export function MeasureCardContent({
  room,
  selection,
  catalog,
  specOptions,
  tier = 'premium',
  catalogMapping = {},
  mode = 'ftin',
  onUpdateModule,
  onModuleAction,
  onUpdateWall,
  onUpdateRoomDims,
  onSelectOpening,
  onJumpToQuoteLine,
}) {
  const widthRef = useRef(null);
  const heightRef = useRef(null);
  const depthRef = useRef(null);
  const [confirmRoomResize, setConfirmRoomResize] = useState(null);

  // Locate selected module if kind === 'module'
  const modCtx = useMemo(() => {
    if (!room || selection?.kind !== 'module') return null;
    for (const run of room.runs || []) {
      if (selection.runId && run.id !== selection.runId) continue;
      for (const [rowName, mods] of Object.entries(run.rows || {})) {
        const idx = (mods || []).findIndex((m) => m.id === selection.moduleId);
        if (idx !== -1) {
          return { run, rowName, mod: mods[idx], idx, rowLength: mods.length };
        }
      }
    }
    return null;
  }, [room, selection]);

  // Baseline price when card opened for a specific module (to show green/red delta!)
  const baselineRef = useRef({ modId: null, total: 0 });
  const impactRows = useMemo(() => {
    if (!modCtx) return [];
    return computeModulePriceImpact(room, modCtx.mod, catalog, { tier, catalogMapping });
  }, [room, modCtx, catalog, tier, catalogMapping]);

  const currentImpactTotal = impactRows.reduce((a, r) => a + r.amount, 0);

  useEffect(() => {
    const id = modCtx?.mod?.id || null;
    if (id && baselineRef.current.modId !== id) {
      baselineRef.current = { modId: id, total: currentImpactTotal };
    }
  }, [modCtx?.mod?.id, currentImpactTotal]);

  // Auto-focus requested field (double-click focuses Width, dimension chip focuses its field)
  useEffect(() => {
    if (!selection?.focusField) return;
    const map = { width: widthRef, height: heightRef, depth: depthRef };
    const ref = map[selection.focusField];
    if (ref?.current) {
      setTimeout(() => {
        ref.current?.focus();
        ref.current?.select?.();
      }, 30);
    }
  }, [selection?.moduleId, selection?.focusField]);

  if (!room || !selection) {
    return (
      <div className="p-4 text-[13px] text-muted text-center">
        Click any cabinet, drawer, wall dimension, or opening to edit its measurements live.
      </div>
    );
  }

  // ---- 1. MODULE TARGET ----
  if (selection.kind === 'module' && modCtx) {
    const { run, rowName, mod, idx, rowLength } = modCtx;
    const def = getModuleDef(mod.kind);
    const parts = { ...(def.defaultParts || {}), ...(mod.parts || {}) };
    const delta = currentImpactTotal - baselineRef.current.total;
    const hasDrawers =
      mod.kind === 'base-drawer' || mod.kind === 'ward-drawer' || mod.kind === 'sidetable' || Number(parts.drawers) > 0;
    const hasBaskets = mod.kind === 'base-basket';
    const hasDoors =
      !hasDrawers && !hasBaskets && mod.kind !== 'base-fridge' && mod.kind !== 'upper-chimney' && mod.kind !== 'bed';

    const updateMod = (patch) => onUpdateModule(run.id, rowName, mod.id, patch);
    const updateParts = (patch) =>
      updateMod((m) => ({ ...m, parts: { ...(m.parts || {}), ...patch } }));

    // Per-drawer heights that always sum to module height (adjusts last drawer to compensate)
    const drawerCount = Math.max(1, Math.min(4, Number(parts.drawers) || 3));
    const drawerTotalH = Math.max(0.5, r2(mod.height || def.h));
    const drawerHeights =
      Array.isArray(parts.drawerHeights) && parts.drawerHeights.length === drawerCount
        ? parts.drawerHeights
        : Array(drawerCount).fill(r2(drawerTotalH / drawerCount));

    const handleDrawerHeightChange = (dIdx, nextH) => {
      const copy = [...drawerHeights];
      copy[dIdx] = Math.max(0.25, r2(nextH));
      if (dIdx < drawerCount - 1) {
        const sumOthers = copy.slice(0, -1).reduce((a, v) => a + v, 0);
        copy[drawerCount - 1] = Math.max(0.25, r2(drawerTotalH - sumOthers));
      } else if (drawerCount > 1) {
        const sumBefore = copy.slice(0, -2).reduce((a, v) => a + v, 0);
        copy[drawerCount - 2] = Math.max(0.25, r2(drawerTotalH - sumBefore - copy[drawerCount - 1]));
      }
      updateParts({ drawerHeights: copy });
    };

    const finishOptions = [
      { value: '', label: 'Room default finish' },
      ...(specOptions?.shutter || []).map((o) => ({ value: o.label, label: o.label })),
    ];

    return (
      <div className="space-y-4">
        {/* Title + Hinglish */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[15px] font-semibold text-ink leading-tight">{def.name}</div>
            <div className="text-[12px] text-muted">{def.hinglish}</div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {selection.partId && <Badge variant="brand">{selection.partId}</Badge>}
            {mod.locked && <Badge variant="warning">Locked</Badge>}
          </div>
        </div>

        {/* Dimensions (all MeasureInput, live, no Save button) */}
        <div className="space-y-2.5">
          <MeasureInput
            ref={widthRef}
            label="Width"
            size="sm"
            mode={mode}
            value={mod.width}
            min={mod.minWidth ?? def.minW}
            max={mod.maxWidth ?? def.maxW}
            disabled={mod.locked}
            presets={def.standardWidths}
            onChange={(v) => updateMod({ width: v })}
          />
          <div className="grid grid-cols-2 gap-2">
            <MeasureInput
              ref={heightRef}
              label="Height"
              size="sm"
              mode={mode}
              value={mod.height ?? def.h}
              showSteppers={false}
              disabled={mod.locked}
              onChange={(v) => updateMod({ height: v })}
            />
            <MeasureInput
              ref={depthRef}
              label="Depth"
              size="sm"
              mode={mode}
              value={mod.depth ?? def.d}
              showSteppers={false}
              disabled={mod.locked}
              onChange={(v) => updateMod({ depth: v })}
            />
          </div>
          <MeasureInput
            label="Elevation from floor"
            size="sm"
            mode={mode}
            value={mod.elevation ?? def.elevation ?? 0}
            showSteppers={false}
            disabled={mod.locked}
            onChange={(v) => updateMod({ elevation: v })}
          />
        </div>

        {/* Parts Controls */}
        <div className="border-t border-border pt-3 space-y-3">
          <div className="text-[12px] font-semibold uppercase tracking-wide text-muted">Parts</div>

          {hasDrawers && (
            <div className="space-y-2">
              <Stepper
                label="Drawers"
                value={drawerCount}
                min={1}
                max={4}
                disabled={mod.locked}
                onChange={(n) =>
                  updateParts({
                    drawers: n,
                    drawerHeights: Array(n).fill(r2(drawerTotalH / n)),
                  })
                }
              />
              <div className="grid grid-cols-2 gap-1.5">
                {drawerHeights.map((dh, di) => (
                  <MeasureInput
                    key={di}
                    label={`Drawer ${di + 1} H`}
                    size="sm"
                    mode={mode}
                    value={dh}
                    showSteppers={false}
                    disabled={mod.locked}
                    onChange={(v) => handleDrawerHeightChange(di, v)}
                  />
                ))}
              </div>
              {mod.kind === 'base-drawer' && (
                <Toggle
                  checked={Boolean(parts.cutlery)}
                  disabled={mod.locked}
                  onChange={(v) => updateParts({ cutlery: v })}
                  label="Cutlery tray"
                />
              )}
            </div>
          )}

          {hasBaskets && (
            <Stepper
              label="Baskets"
              value={Number(parts.baskets) || 2}
              min={1}
              max={3}
              disabled={mod.locked}
              onChange={(n) => updateParts({ baskets: n })}
            />
          )}

          {hasDoors && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Stepper
                label="Doors"
                value={Number(parts.doors) || 2}
                min={1}
                max={3}
                disabled={mod.locked}
                onChange={(n) => updateParts({ doors: n })}
              />
              <Stepper
                label="Shelves"
                value={Number(parts.shelves) || 0}
                min={0}
                max={6}
                disabled={mod.locked}
                onChange={(n) => updateParts({ shelves: n })}
              />
            </div>
          )}

          {mod.kind !== 'base-fridge' && mod.kind !== 'upper-chimney' && (
            <div className="space-y-1.5">
              <span className="block text-[12px] font-medium text-muted">Handles</span>
              <Segmented
                size="sm"
                ariaLabel="Handle style"
                value={parts.handles || 'g-profile'}
                onChange={(v) => updateParts({ handles: v })}
                options={[
                  { value: 'g-profile', label: 'G-Profile' },
                  { value: 'knob', label: 'Knob' },
                  { value: 'none', label: 'None' },
                ]}
              />
            </div>
          )}

          {(mod.kind.startsWith('ward-') || mod.kind === 'dresser' || mod.kind === 'vanity') && (
            <Toggle
              checked={Boolean(parts.mirror)}
              onChange={(v) => updateParts({ mirror: v })}
              label="Mirror front"
            />
          )}

          <Select
            label="Finish override"
            size="sm"
            value={mod.finish || ''}
            onChange={(v) => updateMod({ finish: v })}
            options={finishOptions}
          />

          <div className="flex flex-col gap-1">
            <label className="text-[12px] font-medium text-muted">Note</label>
            <input
              type="text"
              value={mod.note || ''}
              onChange={(e) => updateMod({ note: e.target.value })}
              placeholder="Optional site note…"
              className="h-9 px-2.5 bg-surface border border-border rounded-input text-[13px]"
            />
          </div>
        </div>

        {/* Live Price Impact Table (§6.3 — always visible) */}
        <div className="border-t border-border pt-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold uppercase tracking-wide text-muted">
              Price impact
            </span>
            {delta !== 0 && (
              <span
                className={
                  delta > 0
                    ? 'text-[12px] font-semibold text-danger tabular-nums'
                    : 'text-[12px] font-semibold text-success tabular-nums'
                }
              >
                {delta > 0 ? `+₹${formatINR(delta)}` : `-₹${formatINR(Math.abs(delta))}`}
              </span>
            )}
          </div>

          {impactRows.length === 0 ? (
            <div className="text-[12px] text-muted">Visual-only module (not billed).</div>
          ) : (
            <div className="bg-canvas border border-border rounded-[10px] divide-y divide-border text-[12px] tabular-nums">
              {impactRows.map((row) => (
                <button
                  key={row.logical}
                  type="button"
                  onClick={() => onJumpToQuoteLine && onJumpToQuoteLine(row.lineId)}
                  className="w-full px-2.5 py-2 flex items-center justify-between gap-2 text-left hover:bg-surface transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-ink truncate">{row.title}</div>
                    <div className="text-muted">
                      {row.qty} {row.unit} × ₹{formatINR(row.rate)}
                    </div>
                  </div>
                  <div className="shrink-0 flex items-center gap-1">
                    {row.unpriced ? (
                      <Badge variant="warning">Add price</Badge>
                    ) : (
                      <span className="font-semibold text-ink">₹{formatINR(row.amount)}</span>
                    )}
                    <ExternalLink className="w-3 h-3 text-muted" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* All 8 Module Actions (§6.3) */}
        <div className="border-t border-border pt-3 grid grid-cols-2 gap-1.5">
          <Button size="sm" variant="secondary" onClick={() => onModuleAction('duplicate', modCtx)}>
            <Copy className="w-3.5 h-3.5" /> Duplicate
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={mod.locked}
            onClick={() => onModuleAction('split', modCtx)}
          >
            <Columns className="w-3.5 h-3.5" /> Split in two
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={mod.locked || idx >= rowLength - 1}
            onClick={() => onModuleAction('merge', modCtx)}
          >
            <Merge className="w-3.5 h-3.5" /> Merge next
          </Button>
          <Button size="sm" variant="secondary" onClick={() => onModuleAction('clear', modCtx)}>
            <Eraser className="w-3.5 h-3.5" /> Clear to space
          </Button>
          <Button size="sm" variant="secondary" onClick={() => onModuleAction('lock', modCtx)}>
            {mod.locked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
            {mod.locked ? 'Unlock' : 'Lock'}
          </Button>
          <Button size="sm" variant="secondary" onClick={() => onModuleAction('applySimilar', modCtx)}>
            <CheckCheck className="w-3.5 h-3.5" /> Apply similar
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={mod.locked}
            onClick={() => onModuleAction('reset', modCtx)}
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset size
          </Button>
          <Button size="sm" variant="danger" onClick={() => onModuleAction('delete', modCtx)}>
            <Trash2 className="w-3.5 h-3.5" /> Delete
          </Button>
        </div>
      </div>
    );
  }

  // ---- 2. WALL TARGET ----
  if (selection.kind === 'wall') {
    const wall = (room.walls || []).find((w) => w.side === selection.wallSide);
    if (!wall) return null;
    const openings = wall.openings || [];
    const opSum = openings.reduce((a, o) => a + (Number(o.widthFt?.v ?? o.widthFt) || 0), 0);
    const netFree = Math.max(0, r2((wall.lengthFt?.v || 0) - opSum));

    const addOp = (kind) => {
      const op = {
        id: uid('op'),
        kind,
        offsetFt: makeDim(1.5, 'typed', true),
        widthFt: makeDim(kind === 'window' ? 4 : 3, 'typed', true),
        heightFt: makeDim(kind === 'window' ? 4 : 7, 'typed', true),
        sillFt: kind === 'window' ? 3 : 0,
      };
      onUpdateWall(wall.side, (w) => ({ ...w, openings: [...(w.openings || []), op] }));
      if (onSelectOpening) onSelectOpening(wall.side, op.id);
    };

    return (
      <div className="space-y-4">
        <div>
          <div className="text-[15px] font-semibold">Wall {wall.side}</div>
          <div className="text-[12px] text-muted tabular-nums">
            Net free length: <strong>{formatLength(netFree, mode)}</strong>
          </div>
        </div>
        <MeasureInput
          label="Wall length"
          mode={mode}
          value={wall.lengthFt?.v || 0}
          provenance={wall.lengthFt}
          onToggleVerified={(verified) =>
            onUpdateWall(wall.side, (w) => ({ ...w, lengthFt: { ...w.lengthFt, verified } }))
          }
          onChange={(v) => onUpdateWall(wall.side, (w) => ({ ...w, lengthFt: makeDim(v, 'typed', true) }))}
        />
        <div className="space-y-2 border-t border-border pt-3">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold uppercase text-muted">
              Openings ({openings.length})
            </span>
            <div className="flex gap-1.5">
              <Button size="sm" variant="secondary" onClick={() => addOp('door')}>
                <Plus className="w-3.5 h-3.5" /> Door
              </Button>
              <Button size="sm" variant="secondary" onClick={() => addOp('window')}>
                <Plus className="w-3.5 h-3.5" /> Window
              </Button>
            </div>
          </div>
          {openings.map((op) => (
            <button
              key={op.id}
              type="button"
              onClick={() => onSelectOpening && onSelectOpening(wall.side, op.id)}
              className="w-full px-3 py-2 bg-canvas border border-border rounded-[10px] flex items-center justify-between text-[13px] hover:border-brand cursor-pointer"
            >
              <span className="capitalize font-medium">{op.kind}</span>
              <span className="text-muted tabular-nums">
                {formatLength(op.widthFt?.v || 3, mode)} at {formatLength(op.offsetFt?.v || 0, mode)}
              </span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // ---- 3. OPENING TARGET ----
  if (selection.kind === 'opening') {
    const wall = (room.walls || []).find((w) => w.side === selection.wallSide);
    const op = wall?.openings?.find((o) => o.id === selection.openingId);
    if (!wall || !op) return null;

    const patchOp = (patch) =>
      onUpdateWall(wall.side, (w) => ({
        ...w,
        openings: (w.openings || []).map((o) => (o.id === op.id ? { ...o, ...patch } : o)),
      }));

    return (
      <div className="space-y-3">
        <div className="text-[15px] font-semibold capitalize">
          {op.kind} on Wall {wall.side}
        </div>
        <Select
          label="Kind"
          size="sm"
          value={op.kind}
          onChange={(kind) => patchOp({ kind, sillFt: kind === 'window' ? 3 : 0 })}
          options={[
            { value: 'door', label: 'Door' },
            { value: 'window', label: 'Window' },
            { value: 'arch', label: 'Arch' },
            { value: 'balcony-door', label: 'Balcony door' },
          ]}
        />
        <MeasureInput
          label="Offset from wall start"
          size="sm"
          mode={mode}
          value={op.offsetFt?.v || 0}
          onChange={(v) => patchOp({ offsetFt: makeDim(v, 'typed', true) })}
        />
        <div className="grid grid-cols-2 gap-2">
          <MeasureInput
            label="Width"
            size="sm"
            mode={mode}
            value={op.widthFt?.v || 3}
            showSteppers={false}
            onChange={(v) => patchOp({ widthFt: makeDim(v, 'typed', true) })}
          />
          <MeasureInput
            label="Height"
            size="sm"
            mode={mode}
            value={op.heightFt?.v || 7}
            showSteppers={false}
            onChange={(v) => patchOp({ heightFt: makeDim(v, 'typed', true) })}
          />
        </div>
        <MeasureInput
          label="Sill height"
          size="sm"
          mode={mode}
          value={op.sillFt || 0}
          showSteppers={false}
          onChange={(v) => patchOp({ sillFt: v })}
        />
        <Button
          size="sm"
          variant="danger"
          onClick={() =>
            onUpdateWall(wall.side, (w) => ({
              ...w,
              openings: (w.openings || []).filter((o) => o.id !== op.id),
            }))
          }
        >
          <Trash2 className="w-3.5 h-3.5" /> Delete opening
        </Button>
      </div>
    );
  }

  // ---- 4. ROOM TARGET ----
  if (selection.kind === 'room') {
    const hasModules = (room.runs || []).some((r) =>
      Object.values(r.rows || {}).some((arr) => arr.length > 0)
    );
    const requestResize = (patch) => {
      if (hasModules && (patch.widthFt !== undefined || patch.lengthFt !== undefined)) {
        setConfirmRoomResize(patch);
      } else {
        onUpdateRoomDims(patch);
      }
    };
    return (
      <div className="space-y-3">
        <div className="text-[15px] font-semibold">{room.name} dimensions</div>
        <MeasureInput
          label="Width (N / S walls)"
          size="sm"
          mode={mode}
          value={room.widthFt?.v || 10}
          provenance={room.widthFt}
          onChange={(v) => requestResize({ widthFt: v })}
        />
        <MeasureInput
          label="Length (E / W walls)"
          size="sm"
          mode={mode}
          value={room.lengthFt?.v || 12}
          provenance={room.lengthFt}
          onChange={(v) => requestResize({ lengthFt: v })}
        />
        <MeasureInput
          label="Ceiling height"
          size="sm"
          mode={mode}
          value={room.ceilingFt?.v || 10}
          provenance={room.ceilingFt}
          onChange={(v) => onUpdateRoomDims({ ceilingFt: v })}
        />
        <ConfirmDialog
          open={Boolean(confirmRoomResize)}
          onClose={() => setConfirmRoomResize(null)}
          onConfirm={() => {
            onUpdateRoomDims(confirmRoomResize);
            setConfirmRoomResize(null);
          }}
          title="Rescale room walls?"
          message="This updates the rectangular room's wall lengths. Placed modules will stay intact unless you regenerate the design."
          confirmLabel="Update room size"
        />
      </div>
    );
  }

  return null;
}

export function MeasureCardOverlay({ open, onClose, selection, ...props }) {
  const isCompact = useIsCompactViewport();
  if (!open || !selection) return null;

  if (isCompact) {
    return (
      <BottomSheet open={open} onClose={onClose} title="Measurements">
        <MeasureCardContent selection={selection} {...props} />
      </BottomSheet>
    );
  }

  if (!selection.anchorRect) return null;

  return (
    <Popover
      open={open}
      onClose={onClose}
      anchorRect={selection.anchorRect}
      preferredSide="right"
      width={320}
    >
      <div className="p-4">
        <MeasureCardContent selection={selection} {...props} />
      </div>
    </Popover>
  );
}

export default MeasureCardContent;
