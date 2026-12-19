// src/design/PlanView.jsx — Scaled 2D top-down room plan with walls, openings, runs, north arrow, scale bar (§9.3).
import React from 'react';
import { formatLength, r2 } from '../core/measure.js';
import { offsets } from '../core/rowOps.js';
import { getModuleDef } from '../core/moduleCatalog.js';

const SCALE = 34; // px per ft
const PAD = 64;

export function PlanView({
  room,
  mode = 'ftin',
  selection,
  onClickRun,
  onClickWall,
  onClickRoomDims,
}) {
  if (!room) return null;

  const W = Math.max(4, Number(room.widthFt?.v ?? 10) || 10);
  const L = Math.max(4, Number(room.lengthFt?.v ?? 12) || 12);
  const ceiling = Number(room.ceilingFt?.v ?? 10) || 10;
  const walls = room.walls || [];
  const runs = room.runs || [];

  const svgW = PAD * 2 + W * SCALE;
  const svgH = PAD * 2 + L * SCALE;

  // Map a run onto its wall inside the room rectangle (x: 0..W, z: 0..L)
  const renderRunFootprint = (run, runIndex) => {
    const primaryRow =
      run.rows?.base?.length
        ? run.rows.base
        : run.rows?.tall?.length
        ? run.rows.tall
        : run.rows?.floor?.length
        ? run.rows.floor
        : Object.values(run.rows || {}).find((a) => a.length > 0) || [];

    const posList = offsets(primaryRow);
    const side = run.wall || 'N';
    const deduct = run.deductFt || 0;

    return (
      <g
        key={run.id}
        onClick={() => onClickRun && onClickRun(runIndex)}
        className="cursor-pointer group"
      >
        {primaryRow.map((mod, idx) => {
          if (mod.kind === 'gap') return null;
          const pos = posList[idx];
          const depth = mod.depth ?? getModuleDef(mod.kind).d ?? 2;
          const start = pos.start + deduct;

          let rx = 0;
          let ry = 0;
          let rw = 0;
          let rh = 0;

          if (side === 'N') {
            rx = PAD + start * SCALE;
            ry = PAD;
            rw = mod.width * SCALE;
            rh = depth * SCALE;
          } else if (side === 'E') {
            rx = PAD + (W - depth) * SCALE;
            ry = PAD + start * SCALE;
            rw = depth * SCALE;
            rh = mod.width * SCALE;
          } else if (side === 'S') {
            rx = PAD + (W - start - mod.width) * SCALE;
            ry = PAD + (L - depth) * SCALE;
            rw = mod.width * SCALE;
            rh = depth * SCALE;
          } else {
            // W wall
            rx = PAD;
            ry = PAD + (L - start - mod.width) * SCALE;
            rw = depth * SCALE;
            rh = mod.width * SCALE;
          }

          const isSel = selection?.moduleId === mod.id;
          return (
            <rect
              key={mod.id}
              x={rx}
              y={ry}
              width={Math.max(4, rw)}
              height={Math.max(4, rh)}
              fill={mod.kind === 'base-fridge' ? '#D5D9DF' : '#D9C3B0'}
              fillOpacity={isSel ? 0.95 : 0.78}
              stroke={isSel ? '#6B2D3F' : '#6B2D3F'}
              strokeWidth={isSel ? 2.2 : 1}
            />
          );
        })}

        {/* Corner deduction badge on return runs */}
        {deduct > 0 && (
          <text
            x={side === 'E' ? PAD + (W - 1) * SCALE : PAD + 1 * SCALE}
            y={PAD + 1.1 * SCALE}
            textAnchor="middle"
            fontSize="9"
            fontWeight="700"
            fill="#1D5FA8"
          >
            −{formatLength(deduct, mode)}
          </text>
        )}
      </g>
    );
  };

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 overflow-auto bg-canvas gap-3">
      <div className="flex flex-wrap items-center gap-3 text-[13px] text-muted">
        <button
          type="button"
          onClick={(e) => onClickRoomDims && onClickRoomDims(e.currentTarget.getBoundingClientRect())}
          className="px-3 py-1.5 bg-surface border border-border hover:border-brand rounded-input text-ink font-medium tabular-nums cursor-pointer"
        >
          {room.name}: {formatLength(W, mode)} × {formatLength(L, mode)} · Ceiling{' '}
          {formatLength(ceiling, mode)}
        </button>
        <span>Click any cabinet run to open its Elevation, or click a wall label to edit openings.</span>
      </div>

      <svg
        width={svgW}
        height={svgH}
        viewBox={`0 0 ${svgW} ${svgH}`}
        className="bg-surface border border-border rounded-card shadow-sm select-none shrink-0"
      >
        {/* Room floor with subtle 2x2 ft grid */}
        <defs>
          <pattern id="fqPlanGrid" width={2 * SCALE} height={2 * SCALE} patternUnits="userSpaceOnUse">
            <path
              d={`M ${2 * SCALE} 0 L 0 0 0 ${2 * SCALE}`}
              fill="none"
              stroke="#EFECE7"
              strokeWidth="1"
            />
          </pattern>
        </defs>

        <rect
          x={PAD}
          y={PAD}
          width={W * SCALE}
          height={L * SCALE}
          fill="url(#fqPlanGrid)"
          stroke="#1F1A17"
          strokeWidth="3"
        />

        {/* Runs footprints */}
        {runs.map((r, i) => renderRunFootprint(r, i))}

        {/* Wall openings (door swings & window lines) */}
        {walls.map((w) =>
          (w.openings || []).map((op) => {
            const off = op.offsetFt?.v || 0;
            const ow = op.widthFt?.v || 3;
            if (w.side === 'N') {
              const x = PAD + off * SCALE;
              const y = PAD;
              return (
                <g key={op.id}>
                  <line x1={x} y1={y} x2={x + ow * SCALE} y2={y} stroke="#1D5FA8" strokeWidth="5" />
                  {op.kind === 'door' && (
                    <path
                      d={`M ${x} ${y} L ${x} ${y + ow * SCALE} A ${ow * SCALE} ${ow * SCALE} 0 0 0 ${x + ow * SCALE} ${y}`}
                      fill="none"
                      stroke="#1D5FA8"
                      strokeWidth="1"
                      strokeDasharray="3 2"
                    />
                  )}
                </g>
              );
            }
            if (w.side === 'S') {
              const x = PAD + (W - off - ow) * SCALE;
              const y = PAD + L * SCALE;
              return <line key={op.id} x1={x} y1={y} x2={x + ow * SCALE} y2={y} stroke="#1D5FA8" strokeWidth="5" />;
            }
            if (w.side === 'E') {
              const x = PAD + W * SCALE;
              const y = PAD + off * SCALE;
              return <line key={op.id} x1={x} y1={y} x2={x} y2={y + ow * SCALE} stroke="#1D5FA8" strokeWidth="5" />;
            }
            const x = PAD;
            const y = PAD + (L - off - ow) * SCALE;
            return <line key={op.id} x1={x} y1={y} x2={x} y2={y + ow * SCALE} stroke="#1D5FA8" strokeWidth="5" />;
          })
        )}

        {/* Clickable Wall Length Labels (N, E, S, W) */}
        {[
          { side: 'N', x: PAD + (W * SCALE) / 2, y: PAD - 16, val: W },
          { side: 'S', x: PAD + (W * SCALE) / 2, y: PAD + L * SCALE + 24, val: W },
          { side: 'W', x: PAD - 28, y: PAD + (L * SCALE) / 2, val: L },
          { side: 'E', x: PAD + W * SCALE + 28, y: PAD + (L * SCALE) / 2, val: L },
        ].map((lbl) => (
          <g
            key={lbl.side}
            onClick={(e) => onClickWall && onClickWall(lbl.side, e.currentTarget.getBoundingClientRect())}
            className="cursor-pointer"
          >
            <text
              x={lbl.x}
              y={lbl.y}
              textAnchor="middle"
              fontSize="12"
              fontWeight="600"
              fill={selection?.wallSide === lbl.side ? '#6B2D3F' : '#1F1A17'}
            >
              {lbl.side}: {formatLength(lbl.val, mode)}
            </text>
          </g>
        ))}

        {/* Room Area in Center */}
        <text
          x={PAD + (W * SCALE) / 2}
          y={PAD + (L * SCALE) / 2}
          textAnchor="middle"
          fontSize="13"
          fontWeight="600"
          fill="#6F665E"
        >
          {r2(W * L)} sq.ft
        </text>

        {/* North Arrow */}
        <g transform={`translate(${svgW - 28}, 26)`}>
          <circle cx="0" cy="0" r="14" fill="#F6F4F1" stroke="#E7E2DB" />
          <path d="M 0 -9 L 4 5 L 0 2 L -4 5 Z" fill="#6B2D3F" />
          <text x="0" y="24" textAnchor="middle" fontSize="9" fontWeight="700" fill="#6F665E">N</text>
        </g>

        {/* Scale Bar (4 ft) */}
        <g transform={`translate(${PAD}, ${svgH - 16})`}>
          <line x1="0" y1="0" x2={4 * SCALE} y2="0" stroke="#1F1A17" strokeWidth="2" />
          <line x1="0" y1="-4" x2="0" y2="4" stroke="#1F1A17" strokeWidth="1.5" />
          <line x1={4 * SCALE} y1="-4" x2={4 * SCALE} y2="4" stroke="#1F1A17" strokeWidth="1.5" />
          <text x={2 * SCALE} y="-5" textAnchor="middle" fontSize="10" fill="#6F665E">
            4 ft
          </text>
        </g>
      </svg>
    </div>
  );
}

export default PlanView;
