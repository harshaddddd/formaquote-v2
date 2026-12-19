// src/design/ElevationView.jsx — Interactive SVG 2D Elevation editor driven strictly by moduleParts() (§9.2).
import React, { useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import { ZoomIn, ZoomOut, Maximize2, Lock, AlertCircle } from 'lucide-react';
import { formatLength, r2, snapTo } from '../core/measure.js';
import { offsets, rowTotal } from '../core/rowOps.js';
import { moduleParts } from '../core/moduleParts.js';
import { getModuleDef } from '../core/moduleCatalog.js';
import { evaluateRunConstraints, getModuleElevation } from '../core/constraints.js';
import { MeasureInput } from '../ui/MeasureInput.jsx';
import { IconButton } from '../ui/IconButton.jsx';
import { Badge } from '../ui/Badge.jsx';
import { CoverageBar } from './CoverageBar.jsx';
import { OverflowBanner } from './OverflowBanner.jsx';

const PART_FILLS = {
  plinth: '#6E665E',
  carcass: '#E6DDD1',
  door: '#F6F1EA',
  drawer: '#F2ECE3',
  handle: '#8A8F99',
  shelf: '#D9CEBF',
  counter: '#3A3A40',
  sink: '#C4C7CC',
  hob: '#242529',
  chimney: '#C7CBD1',
  fridge: '#D5D9DF',
  basket: '#C9A172',
  glass: '#CBE2EE',
  louver: '#DFCBB2',
  mattress: '#EFECE7',
  pillow: '#FFFFFF',
  throw: '#8B4D5E',
  headboard: '#C9B3A5',
  panel: '#DFCBB2',
  mirror: '#D6E8F2',
  tv: '#1E1F24',
  bench: '#D8C1A8',
  cushion: '#E6DFD5',
};

const PX_PER_FT = 46;
const PAD_LEFT = 58;
const PAD_RIGHT = 28;
const PAD_TOP = 46;
const PAD_BOTTOM = 36;

export function ElevationView({
  room,
  activeRunIndex = 0,
  onSelectRunIndex,
  activeRow = 'base',
  onSelectRow,
  selection,
  hoveredId,
  highlightedIds = [],
  ignoredOverflows = {},
  mode = 'ftin',
  onSelectModule,
  onDoubleClickModule,
  onHoverModule,
  onResizeBoundary,
  onSplitModule,
  onClearModule,
  onMoveModule,
  onDropPaletteKind,
  onFillGap,
  onUpdateRunLength,
  onResolveOverflow,
  onIgnoreOverflow,
  onOpenContextMenu,
  onSelectOpening,
}) {
  const [zoom, setZoom] = useState(1);
  const [dragBorder, setDragBorder] = useState(null); // { rowName, idx, startX, deltaFt, leftW, rightW }
  const [dragMod, setDragMod] = useState(null); // { rowName, fromIdx, overIdx }
  const [dropTarget, setDropTarget] = useState(null); // { rowName, idx }
  const svgRef = useRef(null);

  const runs = room?.runs || [];
  const run = runs[activeRunIndex] || runs[0] || null;
  const ceiling = Number(room?.ceilingFt?.v ?? 10) || 10;
  const wall = (room?.walls || []).find((w) => w.side === run?.wall) || null;

  const constraints = useMemo(
    () => (run ? evaluateRunConstraints(run, room, wall, mode) : []),
    [run, room, wall, mode]
  );

  const overflowIssues = useMemo(
    () => constraints.filter((c) => c.code === 'row_overflow'),
    [constraints]
  );
  const clashIds = useMemo(
    () => new Set(constraints.filter((c) => c.code === 'opening_clash').map((c) => c.moduleId)),
    [constraints]
  );

  if (!run) return null;

  const rowNames = Object.keys(run.rows || {}).filter((k) => (run.rows[k] || []).length > 0);
  const effectiveActiveRow = rowNames.includes(activeRow) ? activeRow : rowNames[0] || 'base';
  const maxRowWidth = Math.max(
    run.netFt || 4,
    ...rowNames.map((rn) => rowTotal(run.rows[rn] || []))
  );

  const drawW = maxRowWidth * PX_PER_FT;
  const drawH = ceiling * PX_PER_FT;
  const svgW = PAD_LEFT + drawW + PAD_RIGHT;
  const svgH = PAD_TOP + drawH + PAD_BOTTOM;

  const xPx = (ft) => PAD_LEFT + ft * PX_PER_FT;
  const yPx = (ftFromFloor) => PAD_TOP + (ceiling - ftFromFloor) * PX_PER_FT;

  // Border drag handlers (Excel-style: total stays constant, 3" steps)
  const startBorderDrag = (e, rowName, idx, leftMod, rightMod) => {
    e.stopPropagation();
    if (leftMod.locked || rightMod.locked) return;
    const startX = e.clientX;
    const initLeft = leftMod.width;
    const initRight = rightMod.width;

    setDragBorder({ rowName, idx, deltaFt: 0, leftW: initLeft, rightW: initRight });

    const onMove = (ev) => {
      const dxPx = (ev.clientX - startX) / zoom;
      const rawDelta = dxPx / PX_PER_FT;
      const snapped = snapTo(rawDelta, 0.25);
      const minA = leftMod.minWidth ?? 0.5;
      const maxA = leftMod.maxWidth ?? 30;
      const minB = rightMod.minWidth ?? 0.5;
      const maxB = rightMod.maxWidth ?? 30;
      const pair = r2(initLeft + initRight);
      const lo = Math.max(minA, r2(pair - maxB));
      const hi = Math.min(maxA, r2(pair - minB));
      const nextA = Math.min(hi, Math.max(lo, r2(initLeft + snapped)));
      const nextB = r2(pair - nextA);
      setDragBorder({ rowName, idx, deltaFt: r2(nextA - initLeft), leftW: nextA, rightW: nextB });
    };

    const onUp = (ev) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      const dxPx = (ev.clientX - startX) / zoom;
      const snapped = snapTo(dxPx / PX_PER_FT, 0.25);
      setDragBorder(null);
      if (Math.abs(snapped) >= 0.25 && onResizeBoundary) {
        onResizeBoundary(run.id, rowName, idx, snapped);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startModuleDrag = (e, rowName, fromIdx, mods, posList) => {
    if (e.button !== 0 || mods[fromIdx]?.locked) return;
    const startX = e.clientX;
    let moved = false;
    let latestOver = fromIdx;

    const onMove = (ev) => {
      const dx = ev.clientX - startX;
      if (!moved && Math.abs(dx) < 12) return;
      moved = true;
      const svgRect = svgRef.current?.getBoundingClientRect();
      if (!svgRect) return;
      const svgX = (ev.clientX - svgRect.left) / zoom;
      const ft = (svgX - PAD_LEFT) / PX_PER_FT;
      let over = posList.findIndex((p) => ft >= p.start && ft <= p.end);
      if (over === -1) over = ft < 0 ? 0 : mods.length - 1;
      latestOver = over;
      setDragMod({ rowName, fromIdx, overIdx: over });
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (moved && latestOver !== fromIdx && onMoveModule) {
        onMoveModule(run.id, rowName, fromIdx, latestOver);
      }
      setDragMod(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleSvgClickEmpty = () => {
    // Let parent clear selection if user clicked canvas backdrop
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-canvas">
      {/* Run / Wall Tabs + Wall Length Header */}
      <div className="bg-surface border-b border-border px-4 py-2.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Wall / Run selector tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {runs.map((r, i) => {
              const active = i === activeRunIndex;
              const runOver = evaluateRunConstraints(r, room, null, mode).some(
                (c) => c.code === 'row_overflow' && !ignoredOverflows[`${r.id}:${c.rowName}`]
              );
              const label = `Wall ${String.fromCharCode(65 + i)} (${r.wall || 'N'})`;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => onSelectRunIndex(i)}
                  className={clsx(
                    'px-3 py-1.5 rounded-input text-[13px] font-medium border flex items-center gap-1.5 transition-colors cursor-pointer',
                    active
                      ? 'bg-brand-soft border-brand text-brand'
                      : 'bg-surface border-border text-ink hover:bg-canvas'
                  )}
                >
                  <span>{label}</span>
                  <span className="text-[11px] opacity-75 tabular-nums">
                    {formatLength(r.netFt, mode)}
                  </span>
                  {runOver && <AlertCircle className="w-3.5 h-3.5 text-danger" />}
                </button>
              );
            })}
          </div>

          {/* Inline Wall Length + Corner badge + Zoom controls */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5">
              <span className="text-[12px] text-muted font-medium">Wall length:</span>
              <MeasureInput
                size="sm"
                mode={mode}
                value={run.lengthFt}
                showSteppers={false}
                onChange={(v) => onUpdateRunLength && onUpdateRunLength(run.id, v)}
                className="w-28"
              />
            </div>

            {run.deductFt > 0 && (
              <Badge variant="info">
                {formatLength(run.lengthFt, mode)} wall − {formatLength(run.deductFt, mode)} corner ={' '}
                {formatLength(run.netFt, mode)} net
              </Badge>
            )}

            <div className="inline-flex items-center gap-0.5 border border-border rounded-input bg-canvas p-0.5">
              <IconButton
                aria-label="Zoom out"
                size="sm"
                onClick={() => setZoom((z) => Math.max(0.5, r2(z - 0.15)))}
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </IconButton>
              <span className="px-1.5 text-[11px] font-medium tabular-nums text-muted">
                {Math.round(zoom * 100)}%
              </span>
              <IconButton
                aria-label="Zoom in"
                size="sm"
                onClick={() => setZoom((z) => Math.min(2, r2(z + 0.15)))}
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </IconButton>
              <IconButton aria-label="Fit elevation" size="sm" onClick={() => setZoom(1)}>
                <Maximize2 className="w-3.5 h-3.5" />
              </IconButton>
            </div>
          </div>
        </div>

        {/* Row switcher + Coverage Bar */}
        <div className="space-y-2">
          {rowNames.length > 1 && (
            <div className="flex items-center gap-1.5 text-[12px]">
              <span className="text-muted">Active row:</span>
              {rowNames.map((rn) => (
                <button
                  key={rn}
                  type="button"
                  onClick={() => onSelectRow(rn)}
                  className={clsx(
                    'px-2 py-0.5 rounded-[6px] capitalize font-medium cursor-pointer transition-colors',
                    effectiveActiveRow === rn
                      ? 'bg-brand text-white'
                      : 'bg-canvas text-muted hover:text-ink'
                  )}
                >
                  {rn}
                </button>
              ))}
            </div>
          )}

          <CoverageBar
            run={run}
            rowName={effectiveActiveRow}
            mode={mode}
            selectedModuleId={selection?.moduleId}
            onSelectModule={(mod, rn) =>
              onSelectModule({ kind: 'module', runId: run.id, rowName: rn, moduleId: mod.id })
            }
            onFillGap={(gapId, kind, widthFt) =>
              onFillGap && onFillGap(run.id, effectiveActiveRow, gapId, kind, widthFt)
            }
          />

          <OverflowBanner
            overflowIssues={overflowIssues}
            ignoredMap={ignoredOverflows}
            mode={mode}
            onShrink={(rId, rn) => onResolveOverflow(rId, rn, 'shrink')}
            onExtend={(rId, rn) => onResolveOverflow(rId, rn, 'extend')}
            onIgnore={(rId, rn) => onIgnoreOverflow(rId, rn)}
          />
        </div>
      </div>

      {/* Interactive SVG Canvas */}
      <div
        className="flex-1 overflow-auto p-4 flex items-center justify-center"
        onDragOver={(e) => e.preventDefault()}
      >
        <svg
          ref={svgRef}
          width={svgW * zoom}
          height={svgH * zoom}
          viewBox={`0 0 ${svgW} ${svgH}`}
          onClick={handleSvgClickEmpty}
          className="bg-surface border border-border rounded-card shadow-sm select-none shrink-0"
        >
          <defs>
            <pattern id="fqGapHatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="8" height="8" fill="#F6F4F1" />
              <line x1="0" y1="0" x2="0" y2="8" stroke="#D8D1C8" strokeWidth="2" />
            </pattern>
            <pattern id="fqClashHatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
              <line x1="0" y1="0" x2="0" y2="8" stroke="#B42318" strokeWidth="2" strokeOpacity="0.45" />
            </pattern>
          </defs>

          {/* Wall backdrop */}
          <rect
            x={PAD_LEFT}
            y={PAD_TOP}
            width={run.netFt * PX_PER_FT}
            height={drawH}
            fill="#FAF8F5"
            stroke="#E7E2DB"
            strokeWidth="1"
          />

          {/* Ceiling & Floor lines */}
          <line x1={PAD_LEFT - 12} y1={yPx(ceiling)} x2={PAD_LEFT + drawW + 10} y2={yPx(ceiling)} stroke="#8D857D" strokeWidth="1.5" strokeDasharray="5 3" />
          <text x={PAD_LEFT - 16} y={yPx(ceiling) + 4} textAnchor="end" fontSize="10" fill="#6F665E">
            {formatLength(ceiling, mode)}
          </text>

          <line x1={PAD_LEFT - 12} y1={yPx(0)} x2={PAD_LEFT + drawW + 10} y2={yPx(0)} stroke="#1F1A17" strokeWidth="2" />
          <text x={PAD_LEFT - 16} y={yPx(0) + 4} textAnchor="end" fontSize="10" fill="#6F665E">0&apos;</text>

          {/* Overall Wall Net Length Dimension at Top */}
          <g>
            <line x1={xPx(0)} y1={16} x2={xPx(run.netFt)} y2={16} stroke="#6F665E" strokeWidth="1" />
            <line x1={xPx(0)} y1={11} x2={xPx(0)} y2={21} stroke="#6F665E" strokeWidth="1" />
            <line x1={xPx(run.netFt)} y1={11} x2={xPx(run.netFt)} y2={21} stroke="#6F665E" strokeWidth="1" />
            <rect x={xPx(run.netFt / 2) - 34} y={6} width={68} height={18} rx={4} fill="#FFFFFF" />
            <text x={xPx(run.netFt / 2)} y={19} textAnchor="middle" fontSize="11" fontWeight="600" fill="#1F1A17">
              {formatLength(run.netFt, mode)} net
            </text>
          </g>

          {/* Wall Openings (outlined with sill & head heights) */}
          {(wall?.openings || []).map((op) => {
            const ox = (op.offsetFt?.v || 0) - (run.deductFt || 0);
            const ow = op.widthFt?.v || 3;
            const oh = op.heightFt?.v || (op.kind === 'window' ? 4 : 7);
            const sill = op.sillFt || 0;
            return (
              <g
                key={op.id}
                onClick={(e) => {
                  e.stopPropagation();
                  if (onSelectOpening) onSelectOpening(wall.side, op.id, e.currentTarget.getBoundingClientRect());
                }}
                className="cursor-pointer"
              >
                <rect
                  x={xPx(ox)}
                  y={yPx(sill + oh)}
                  width={ow * PX_PER_FT}
                  height={oh * PX_PER_FT}
                  fill="#E8F1FB"
                  fillOpacity="0.45"
                  stroke="#1D5FA8"
                  strokeWidth="1.5"
                  strokeDasharray="4 2"
                />
                <text
                  x={xPx(ox + ow / 2)}
                  y={yPx(sill + oh / 2)}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="600"
                  fill="#1D5FA8"
                >
                  {op.kind} ({formatLength(ow, mode)})
                </text>
              </g>
            );
          })}

          {/* Modules per Row (driven strictly by moduleParts front faces sorted by z) */}
          {rowNames.map((rowName) => {
            const mods = run.rows[rowName] || [];
            const posList = offsets(mods);
            const sampleMod = mods.find((m) => m.kind !== 'gap') || mods[0];
            const rowElev = sampleMod ? getModuleElevation(sampleMod, rowName, ceiling) : 0;
            const rowH = sampleMod?.height || 2.5;

            return (
              <g key={rowName}>
                {/* Left vertical row height label */}
                <text
                  x={PAD_LEFT - 10}
                  y={yPx(rowElev + rowH / 2) + 3}
                  textAnchor="end"
                  fontSize="10"
                  fill="#6F665E"
                >
                  {formatLength(rowH, mode)}
                </text>

                {mods.map((mod, idx) => {
                  const pos = posList[idx];
                  const mx = xPx(pos.start);
                  const mw = mod.width * PX_PER_FT;
                  const elev = getModuleElevation(mod, rowName, ceiling);
                  const mhFt = mod.height ?? getModuleDef(mod.kind).h ?? rowH;
                  const my = yPx(elev + mhFt);
                  const mh = mhFt * PX_PER_FT;

                  const isGap = mod.kind === 'gap';
                  const isSelected = selection?.moduleId === mod.id;
                  const isHovered = hoveredId === mod.id;
                  const isHighlighted = highlightedIds.includes(mod.id);
                  const hasClash = clashIds.has(mod.id);
                  const isDropTarget =
                    (dropTarget?.rowName === rowName && dropTarget?.idx === idx) ||
                    (dragMod?.rowName === rowName && dragMod?.overIdx === idx && dragMod?.fromIdx !== idx);
                  const def = getModuleDef(mod.kind);

                  const parts = isGap
                    ? []
                    : moduleParts(mod).slice().sort((a, b) => a.z - b.z);

                  return (
                    <g
                      key={mod.id}
                      onMouseEnter={() => onHoverModule && onHoverModule(mod.id)}
                      onMouseLeave={() => onHoverModule && onHoverModule(null)}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDropTarget({ rowName, idx });
                      }}
                      onDragLeave={() => setDropTarget(null)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDropTarget(null);
                        const paletteKind = e.dataTransfer.getData('text/fq-module-kind');
                        if (paletteKind && onDropPaletteKind) {
                          onDropPaletteKind(run.id, paletteKind, idx, isGap ? mod.id : null);
                        } else if (dragMod && dragMod.rowName === rowName && onMoveModule) {
                          onMoveModule(run.id, rowName, dragMod.fromIdx, idx);
                        }
                        setDragMod(null);
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectRow(rowName);
                        if (isGap) {
                          if (onFillGap) {
                            const kind =
                              rowName === 'upper'
                                ? 'upper-shutter'
                                : rowName === 'loft'
                                ? 'loft-shutter'
                                : 'base-shutter';
                            onFillGap(run.id, rowName, mod.id, kind, mod.width);
                          }
                          return;
                        }
                        onSelectModule(
                          {
                            kind: 'module',
                            runId: run.id,
                            rowName,
                            moduleId: mod.id,
                            anchorRect: e.currentTarget.getBoundingClientRect(),
                          },
                          true
                        );
                      }}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        if (isGap) return;
                        onDoubleClickModule({
                          kind: 'module',
                          runId: run.id,
                          rowName,
                          moduleId: mod.id,
                          focusField: 'width',
                          anchorRect: e.currentTarget.getBoundingClientRect(),
                        });
                      }}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (isGap) return;
                        onOpenContextMenu &&
                          onOpenContextMenu({
                            runId: run.id,
                            rowName,
                            mod,
                            idx,
                            rowLength: mods.length,
                            x: e.clientX,
                            y: e.clientY,
                          });
                      }}
                      className="cursor-pointer"
                    >
                      {/* Running dimension label above each module (click opens card on Width!) */}
                      <g
                        onClick={(e) => {
                          e.stopPropagation();
                          if (isGap) return;
                          onDoubleClickModule({
                            kind: 'module',
                            runId: run.id,
                            rowName,
                            moduleId: mod.id,
                            focusField: 'width',
                            anchorRect: e.currentTarget.getBoundingClientRect(),
                          });
                        }}
                      >
                        <line x1={mx + 2} y1={my - 7} x2={mx + mw - 2} y2={my - 7} stroke="#B8B0A6" strokeWidth="1" />
                        <text
                          x={mx + mw / 2}
                          y={my - 10}
                          textAnchor="middle"
                          fontSize="10"
                          fontWeight={isSelected ? '700' : '500'}
                          fill={isSelected ? '#6B2D3F' : '#6F665E'}
                        >
                          {formatLength(mod.width, mode)}
                        </text>
                      </g>

                      {isGap ? (
                        /* Hatched free space with + Add prompt */
                        <g>
                          <rect
                            x={mx}
                            y={my}
                            width={mw}
                            height={mh}
                            fill="url(#fqGapHatch)"
                            stroke={isDropTarget ? '#6B2D3F' : '#CFC7BD'}
                            strokeWidth={isDropTarget ? 2 : 1}
                            strokeDasharray="4 3"
                          />
                          <text
                            x={mx + mw / 2}
                            y={my + mh / 2 + 4}
                            textAnchor="middle"
                            fontSize="11"
                            fontWeight="600"
                            fill="#6B2D3F"
                          >
                            + Add
                          </text>
                        </g>
                      ) : (
                        /* Module front rendered from moduleParts() */
                        <g onPointerDown={(e) => startModuleDrag(e, rowName, idx, mods, posList)}>
                          <rect
                            x={mx}
                            y={my}
                            width={mw}
                            height={mh}
                            fill="#EFEAE3"
                            stroke="#8D857D"
                            strokeWidth="1"
                          />
                          {parts.map((p) => (
                            <rect
                              key={p.id}
                              x={mx + p.x * PX_PER_FT}
                              y={my + (mhFt - p.y - p.h) * PX_PER_FT}
                              width={Math.max(1, p.w * PX_PER_FT)}
                              height={Math.max(1, p.h * PX_PER_FT)}
                              fill={PART_FILLS[p.type] || '#EFEAE3'}
                              fillOpacity={p.type === 'glass' ? 0.55 : 1}
                              stroke="#4F202E"
                              strokeOpacity="0.35"
                              strokeWidth="0.75"
                            />
                          ))}

                          {/* Clash overlay if overlapping opening */}
                          {hasClash && (
                            <rect
                              x={mx}
                              y={my}
                              width={mw}
                              height={mh}
                              fill="url(#fqClashHatch)"
                              stroke="#B42318"
                              strokeWidth="1.5"
                            />
                          )}

                          {/* Selection / Hover / Highlighted outline */}
                          {(isSelected || isHovered || isHighlighted || isDropTarget) && (
                            <rect
                              x={mx + 1}
                              y={my + 1}
                              width={Math.max(2, mw - 2)}
                              height={Math.max(2, mh - 2)}
                              fill={isSelected ? '#6B2D3F' : isHighlighted ? '#1D5FA8' : '#6B2D3F'}
                              fillOpacity={isSelected ? 0.1 : isHighlighted ? 0.14 : 0.06}
                              stroke={isHighlighted ? '#1D5FA8' : '#6B2D3F'}
                              strokeWidth={isSelected || isHighlighted ? 2.2 : 1.5}
                            />
                          )}

                          {/* Module short label */}
                          {mw > 44 && (
                            <text
                              x={mx + mw / 2}
                              y={my + mh - 8}
                              textAnchor="middle"
                              fontSize="9.5"
                              fontWeight="600"
                              fill="#1F1A17"
                              pointerEvents="none"
                            >
                              {def.name.replace(' unit', '').replace(' cabinet', '')}
                            </text>
                          )}

                          {/* Lock indicator */}
                          {mod.locked && (
                            <g transform={`translate(${mx + 4}, ${my + 4})`}>
                              <rect width="16" height="16" rx="4" fill="#FEF4E4" stroke="#B7791F" />
                              <text x="8" y="11.5" textAnchor="middle" fontSize="9" fontWeight="700" fill="#8A5A12">L</text>
                            </g>
                          )}

                          {/* Hover mini-buttons: ÷ split & × clear */}
                          {isHovered && !mod.locked && mw >= 48 && (
                            <g>
                              <g
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onSplitModule(run.id, rowName, mod.id);
                                }}
                                className="cursor-pointer"
                              >
                                <rect x={mx + mw - 38} y={my + 4} width="16" height="16" rx="4" fill="#FFFFFF" stroke="#E7E2DB" />
                                <text x={mx + mw - 30} y={my + 15} textAnchor="middle" fontSize="11" fontWeight="700" fill="#1F1A17">÷</text>
                              </g>
                              <g
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onClearModule(run.id, rowName, mod.id);
                                }}
                                className="cursor-pointer"
                              >
                                <rect x={mx + mw - 20} y={my + 4} width="16" height="16" rx="4" fill="#FFFFFF" stroke="#E7E2DB" />
                                <text x={mx + mw - 12} y={my + 15} textAnchor="middle" fontSize="11" fontWeight="700" fill="#B42318">×</text>
                              </g>
                            </g>
                          )}
                        </g>
                      )}

                      {/* Excel-style draggable border ↔ between module idx and idx+1 */}
                      {idx < mods.length - 1 && !mod.locked && !mods[idx + 1]?.locked && (
                        <g
                          onPointerDown={(e) => startBorderDrag(e, rowName, idx, mod, mods[idx + 1])}
                          className="cursor-col-resize"
                        >
                          <rect
                            x={mx + mw - 5}
                            y={my + 6}
                            width="10"
                            height={Math.max(12, mh - 12)}
                            fill="transparent"
                          />
                          <rect
                            x={mx + mw - 7}
                            y={my + mh / 2 - 9}
                            width="14"
                            height="18"
                            rx="4"
                            fill="#FFFFFF"
                            stroke="#6B2D3F"
                            strokeWidth="1"
                            opacity={
                              dragBorder?.rowName === rowName && dragBorder?.idx === idx
                                ? 1
                                : isHovered || isSelected
                                ? 0.92
                                : 0.35
                            }
                          />
                          <text
                            x={mx + mw}
                            y={my + mh / 2 + 3.5}
                            textAnchor="middle"
                            fontSize="9"
                            fontWeight="700"
                            fill="#6B2D3F"
                            pointerEvents="none"
                          >
                            ↔
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}
              </g>
            );
          })}

          {/* Live border-drag readout pill (2'-3" | 1'-9") */}
          {dragBorder && (
            <g>
              <rect
                x={svgW / 2 - 64}
                y={PAD_TOP + 6}
                width={128}
                height={24}
                rx={8}
                fill="#1F1A17"
              />
              <text
                x={svgW / 2}
                y={PAD_TOP + 22}
                textAnchor="middle"
                fontSize="11"
                fontWeight="600"
                fill="#FFFFFF"
              >
                {formatLength(dragBorder.leftW, mode)} | {formatLength(dragBorder.rightW, mode)}
              </text>
            </g>
          )}
        </svg>
      </div>
    </div>
  );
}

export default ElevationView;
