// src/components/StaticElevationSvg.jsx — Crisp, print-safe Front Elevation SVG per wall with dimension chain (§12).
import React from 'react';
import { offsets, rowTotal } from '../core/rowOps.js';
import { moduleParts } from '../core/moduleParts.js';
import { getModuleDef } from '../core/moduleCatalog.js';
import { getModuleElevation } from '../core/constraints.js';
import { formatLength } from '../core/measure.js';

const PX = 34;
const PAD_L = 44;
const PAD_R = 18;
const PAD_T = 34;
const PAD_B = 22;

const FILLS = {
  plinth: '#6E665E',
  carcass: '#E6DDD1',
  door: '#F6F1EA',
  drawer: '#F2ECE3',
  handle: '#8A8F99',
  counter: '#3A3A40',
  sink: '#C4C7CC',
  hob: '#242529',
  chimney: '#C7CBD1',
  fridge: '#D5D9DF',
  basket: '#C9A172',
  glass: '#CBE2EE',
  mattress: '#EFECE7',
  pillow: '#FFFFFF',
  throw: '#8B4D5E',
  headboard: '#C9B3A5',
  panel: '#DFCBB2',
  tv: '#1E1F24',
};

export function StaticElevationSvg({ run, room, mode = 'ftin' }) {
  if (!run) return null;
  const ceiling = Number(room?.ceilingFt?.v ?? 10) || 10;
  const rowNames = Object.keys(run.rows || {}).filter((k) => (run.rows[k] || []).length > 0);
  const maxW = Math.max(run.netFt || 4, ...rowNames.map((rn) => rowTotal(run.rows[rn] || [])));
  const svgW = PAD_L + maxW * PX + PAD_R;
  const svgH = PAD_T + ceiling * PX + PAD_B;
  const xPx = (ft) => PAD_L + ft * PX;
  const yPx = (ft) => PAD_T + (ceiling - ft) * PX;

  return (
    <svg
      viewBox={`0 0 ${svgW} ${svgH}`}
      className="w-full h-auto max-h-64 bg-white border border-border rounded-[8px]"
    >
      <rect
        x={PAD_L}
        y={PAD_T}
        width={maxW * PX}
        height={ceiling * PX}
        fill="#FAF8F5"
        stroke="#E7E2DB"
      />
      <line x1={PAD_L - 8} y1={yPx(0)} x2={PAD_L + maxW * PX + 6} y2={yPx(0)} stroke="#1F1A17" strokeWidth="1.5" />
      <line x1={PAD_L - 8} y1={yPx(ceiling)} x2={PAD_L + maxW * PX + 6} y2={yPx(ceiling)} stroke="#8D857D" strokeDasharray="4 2" />
      <text x={PAD_L - 10} y={yPx(ceiling) + 3} textAnchor="end" fontSize="9" fill="#6F665E">
        {formatLength(ceiling, mode)}
      </text>
      <text x={xPx(maxW / 2)} y={14} textAnchor="middle" fontSize="10" fontWeight="600" fill="#1F1A17">
        Wall {run.wall || 'N'} · {formatLength(run.netFt, mode)} net
        {run.deductFt > 0 ? ` (${formatLength(run.lengthFt, mode)} - ${formatLength(run.deductFt, mode)} corner)` : ''}
      </text>

      {rowNames.map((rn) => {
        const mods = run.rows[rn] || [];
        const posList = offsets(mods);
        return mods.map((m, i) => {
          if (m.kind === 'gap') return null;
          const pos = posList[i];
          const elev = getModuleElevation(m, rn, ceiling);
          const def = getModuleDef(m.kind);
          const mhFt = m.height ?? def.h ?? 2.5;
          const mx = xPx(pos.start);
          const my = yPx(elev + mhFt);
          const mw = m.width * PX;
          const mh = mhFt * PX;
          const parts = moduleParts(m).slice().sort((a, b) => a.z - b.z);

          return (
            <g key={m.id}>
              <text x={mx + mw / 2} y={my - 4} textAnchor="middle" fontSize="8.5" fill="#6F665E">
                {formatLength(m.width, mode)}
              </text>
              <rect x={mx} y={my} width={mw} height={mh} fill="#EFEAE3" stroke="#8D857D" strokeWidth="0.8" />
              {parts.map((p) => (
                <rect
                  key={p.id}
                  x={mx + p.x * PX}
                  y={my + (mhFt - p.y - p.h) * PX}
                  width={Math.max(1, p.w * PX)}
                  height={Math.max(1, p.h * PX)}
                  fill={FILLS[p.type] || '#EFEAE3'}
                  fillOpacity={p.type === 'glass' ? 0.55 : 1}
                  stroke="#4F202E"
                  strokeOpacity="0.35"
                  strokeWidth="0.6"
                />
              ))}
            </g>
          );
        });
      })}
    </svg>
  );
}

export default StaticElevationSvg;
