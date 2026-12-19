// src/design/CoverageBar.jsx — Segmented wall coverage bar above Elevation with click-to-select and Fill gap (§6.5).
import React, { useState } from 'react';
import clsx from 'clsx';
import { formatLength, r2 } from '../core/measure.js';
import { rowTotal } from '../core/rowOps.js';
import { getModuleDef } from '../core/moduleCatalog.js';

const STANDARD_FILL_WIDTHS = [3, 2.5, 2, 1.5, 1.25, 1];

export function CoverageBar({
  run,
  rowName = 'base',
  mode = 'ftin',
  selectedModuleId,
  onSelectModule,
  onFillGap,
}) {
  const [fillGapId, setFillGapId] = useState(null);
  if (!run) return null;

  const mods = run.rows?.[rowName] || [];
  const net = Math.max(0.1, Number(run.netFt) || 0);
  const used = r2(mods.filter((m) => m.kind !== 'gap').reduce((a, m) => a + m.width, 0));
  const totalWithGaps = rowTotal(mods);
  const free = r2(Math.max(0, net - used));
  const over = r2(Math.max(0, totalWithGaps - net));
  const denom = Math.max(net, totalWithGaps, 0.1);

  const activeGap = fillGapId ? mods.find((m) => m.id === fillGapId && m.kind === 'gap') : null;
  const fillKind =
    rowName === 'upper'
      ? 'upper-shutter'
      : rowName === 'loft'
      ? 'loft-shutter'
      : rowName === 'wloft'
      ? 'wloft-shutter'
      : rowName === 'tall'
      ? 'ward-hinged'
      : 'base-shutter';

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] tabular-nums">
        <span className="text-muted">
          Row <strong className="text-ink capitalize">{rowName}</strong>:{' '}
          Used <strong className="text-ink">{formatLength(used, mode)}</strong> of{' '}
          <strong className="text-ink">{formatLength(net, mode)}</strong> net ·{' '}
          {over > 0.01 ? (
            <strong className="text-danger">Over by {formatLength(over, mode)}</strong>
          ) : (
            <span>
              Free <strong className="text-ink">{formatLength(free, mode)}</strong>
            </span>
          )}
        </span>
      </div>

      {/* Segmented bar */}
      <div className="h-6 w-full bg-[#EDE9E2] border border-border rounded-[8px] overflow-hidden flex">
        {mods.map((m) => {
          const pct = Math.max(2, (m.width / denom) * 100);
          const isGap = m.kind === 'gap';
          const isSel = m.id === selectedModuleId;
          const def = getModuleDef(m.kind);
          return (
            <button
              key={m.id}
              type="button"
              style={{ width: `${pct}%` }}
              title={`${def.name} (${formatLength(m.width, mode)})`}
              onClick={() => {
                if (isGap) {
                  setFillGapId(fillGapId === m.id ? null : m.id);
                } else {
                  setFillGapId(null);
                  if (onSelectModule) onSelectModule(m, rowName);
                }
              }}
              className={clsx(
                'h-full border-r border-surface/80 last:border-r-0 text-[10px] font-medium truncate px-1 transition-colors cursor-pointer tabular-nums',
                isGap
                  ? 'bg-[repeating-linear-gradient(45deg,#EFECE7,#EFECE7_4px,#DFD9D0_4px,#DFD9D0_8px)] text-muted hover:text-ink'
                  : isSel
                  ? 'bg-brand text-white'
                  : 'bg-[#C9B3A5] text-ink hover:bg-[#B89D8C]'
              )}
            >
              {isGap ? `+ ${formatLength(m.width, mode)}` : formatLength(m.width, mode)}
            </button>
          );
        })}
      </div>

      {/* Fill gap quick width picker */}
      {activeGap && onFillGap && (
        <div className="bg-canvas border border-border rounded-[10px] px-3 py-2 flex flex-wrap items-center gap-2 text-[12px]">
          <span className="text-muted font-medium">
            Fill gap ({formatLength(activeGap.width, mode)}) with:
          </span>
          {STANDARD_FILL_WIDTHS.filter((w) => w <= activeGap.width + 0.01).map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => {
                onFillGap(activeGap.id, fillKind, w);
                setFillGapId(null);
              }}
              className="px-2 py-1 bg-surface border border-border hover:border-brand hover:text-brand rounded-[8px] font-medium tabular-nums cursor-pointer"
            >
              {formatLength(w, mode)}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              onFillGap(activeGap.id, fillKind, activeGap.width);
              setFillGapId(null);
            }}
            className="px-2 py-1 bg-brand-soft text-brand border border-brand/30 rounded-[8px] font-medium tabular-nums cursor-pointer"
          >
            Exact ({formatLength(activeGap.width, mode)})
          </button>
        </div>
      )}
    </div>
  );
}

export default CoverageBar;
