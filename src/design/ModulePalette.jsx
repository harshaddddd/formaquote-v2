// src/design/ModulePalette.jsx — Visual icon grid & list palette (auto-generated from moduleParts()) (§9.1).
import React, { useEffect, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import { Search, Plus, LayoutGrid, List, Layers, PanelTop, Box, Sofa, Monitor } from 'lucide-react';
import { getPaletteForRoom } from '../core/moduleCatalog.js';
import { shortLabelFor } from '../core/moduleIcon.js';
import { formatLength } from '../core/measure.js';
import { useStudioStore } from '../store/studioStore.js';
import { Chips } from '../ui/Chips.jsx';
import { Segmented } from '../ui/Segmented.jsx';
import { ModuleIcon } from './ModuleIcon.jsx';

const ROW_LABELS = {
  base: 'Base',
  upper: 'Upper',
  loft: 'Loft',
  tall: 'Tall',
  wloft: 'Ward loft',
  floor: 'Floor',
  panel: 'Panel',
  desk: 'Desk',
};

const ROW_ICONS = {
  base: Box,
  upper: PanelTop,
  loft: Layers,
  tall: Box,
  wloft: Layers,
  floor: Sofa,
  panel: PanelTop,
  desk: Monitor,
};

function PaletteTile({
  def,
  mode,
  active,
  compact,
  onAdd,
  onHoverStart,
  onHoverEnd,
}) {
  const longPressTimer = useRef(null);
  const longPressedRef = useRef(false);

  const clearTimer = () => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  useEffect(() => clearTimer, []);

  const sizeText = `${formatLength(def.w, mode)}×${formatLength(def.h, mode)}`;
  const shortName = shortLabelFor(def);

  return (
    <button
      type="button"
      draggable
      aria-label={`Add ${def.name}, ${formatLength(def.w, mode)} by ${formatLength(def.h, mode)}`}
      title={`${def.name} · ${def.hinglish} (${sizeText})`}
      onDragStart={(e) => {
        clearTimer();
        onHoverEnd();
        e.dataTransfer.setData('text/fq-module-kind', def.kind);
        e.dataTransfer.effectAllowed = 'copy';
      }}
      onMouseEnter={(e) => onHoverStart(def, e.currentTarget.getBoundingClientRect())}
      onMouseLeave={() => onHoverEnd()}
      onTouchStart={(e) => {
        longPressedRef.current = false;
        const rect = e.currentTarget.getBoundingClientRect();
        longPressTimer.current = setTimeout(() => {
          longPressedRef.current = true;
          onHoverStart(def, rect, true);
        }, 450);
      }}
      onTouchEnd={clearTimer}
      onTouchCancel={clearTimer}
      onClick={() => {
        if (longPressedRef.current) {
          longPressedRef.current = false;
          return;
        }
        onHoverEnd();
        onAdd(def.kind);
      }}
      className={clsx(
        'group rounded-[10px] border p-1.5 flex flex-col items-center justify-between gap-1 text-center transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
        compact ? 'min-h-[104px]' : 'min-h-[96px]',
        active
          ? 'bg-brand-soft border-brand ring-2 ring-brand text-brand'
          : 'bg-surface border-border hover:border-brand hover:bg-brand-soft/20'
      )}
    >
      <ModuleIcon kind={def.kind} size={compact ? 64 : 56} />
      <div className="w-full min-w-0">
        <div className="text-[11px] font-semibold text-ink leading-tight truncate">{shortName}</div>
        <div className="text-[10px] text-muted tabular-nums leading-tight truncate">{sizeText}</div>
      </div>
    </button>
  );
}

export function ModulePalette({
  roomType,
  mode = 'ftin',
  placingKind,
  compact = false,
  onClickModule,
  onStartPlace,
}) {
  const paletteView = useStudioStore((s) => s.paletteView);
  const setPaletteView = useStudioStore((s) => s.setPaletteView);

  const [query, setQuery] = useState('');
  const [rowFilter, setRowFilter] = useState('all');
  const [preview, setPreview] = useState(null); // { def, rect }
  const hoverTimerRef = useRef(null);

  const allGroups = useMemo(() => getPaletteForRoom(roomType), [roomType]);

  // Reset row filter if room changes and current filter doesn't exist in that room
  useEffect(() => {
    if (rowFilter !== 'all' && !allGroups.some((g) => g.row === rowFilter)) {
      setRowFilter('all');
    }
  }, [allGroups, rowFilter]);

  useEffect(() => () => {
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
  }, []);

  const rowChipOptions = useMemo(
    () => [
      { value: 'all', label: 'All' },
      ...allGroups.map((g) => ({ value: g.row, label: ROW_LABELS[g.row] || g.row })),
    ],
    [allGroups]
  );

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allGroups
      .filter((g) => rowFilter === 'all' || g.row === rowFilter)
      .map((g) => ({
        ...g,
        items: q
          ? g.items.filter(
              (m) =>
                m.name.toLowerCase().includes(q) ||
                m.hinglish.toLowerCase().includes(q) ||
                m.kind.toLowerCase().includes(q) ||
                shortLabelFor(m).toLowerCase().includes(q)
            )
          : g.items,
      }))
      .filter((g) => g.items.length > 0);
  }, [allGroups, rowFilter, query]);

  const handleAdd = (kind) => {
    if (onClickModule) onClickModule(kind);
    if (onStartPlace) onStartPlace(kind);
  };

  const handleHoverStart = (def, rect, immediate = false) => {
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    if (immediate) {
      setPreview({ def, rect });
      return;
    }
    hoverTimerRef.current = setTimeout(() => {
      setPreview({ def, rect });
    }, 300);
  };

  const handleHoverEnd = () => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    setPreview(null);
  };

  const previewStyle = useMemo(() => {
    if (!preview?.rect || typeof window === 'undefined') return {};
    const popW = 220;
    const popH = 230;
    const left = Math.max(12, Math.min(window.innerWidth - popW - 12, preview.rect.left - popW - 10));
    const top = Math.max(12, Math.min(window.innerHeight - popH - 12, preview.rect.top - 20));
    return {
      position: 'fixed',
      left: preview.rect.left > popW + 24 ? left : Math.max(12, Math.min(window.innerWidth - popW - 12, preview.rect.left)),
      top,
      width: popW,
    };
  }, [preview]);

  return (
    <div className="space-y-3">
      {/* Search + Grid/List toggle */}
      <div className="flex items-center gap-1.5">
        <div className="relative flex-1 min-w-0">
          <Search
            className="w-4 h-4 text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search modules"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search drawer, sink…"
            className="w-full h-9 pl-8 pr-2.5 bg-surface border border-border rounded-input text-[13px] focus:outline-none focus:ring-2 focus:ring-brand"
          />
        </div>
        <Segmented
          size="sm"
          ariaLabel="Palette view mode"
          value={paletteView}
          onChange={setPaletteView}
          options={[
            { value: 'grid', label: <LayoutGrid className="w-3.5 h-3.5" aria-label="Grid view" /> },
            { value: 'list', label: <List className="w-3.5 h-3.5" aria-label="List view" /> },
          ]}
        />
      </div>

      {/* Row filter chips */}
      {allGroups.length > 1 && (
        <Chips
          size="sm"
          ariaLabel="Filter by row"
          value={rowFilter}
          onChange={setRowFilter}
          options={rowChipOptions}
        />
      )}

      <p className="text-[11px] text-muted">
        Tap to add to active row, drag onto elevation, or hover to inspect.
      </p>

      {/* Grouped tiles or list */}
      <div className="space-y-4">
        {grouped.map(({ row, items }) => {
          const RowIcon = ROW_ICONS[row] || Box;
          return (
            <div key={row} className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <RowIcon className="w-3.5 h-3.5" aria-hidden="true" />
                  {ROW_LABELS[row] || row} row
                </span>
                <span className="tabular-nums font-medium">{items.length}</span>
              </div>

              {paletteView === 'grid' ? (
                <div className={clsx('grid gap-2', compact ? 'grid-cols-2' : 'grid-cols-3')}>
                  {items.map((def) => (
                    <PaletteTile
                      key={def.kind}
                      def={def}
                      mode={mode}
                      compact={compact}
                      active={placingKind === def.kind}
                      onAdd={handleAdd}
                      onHoverStart={handleHoverStart}
                      onHoverEnd={handleHoverEnd}
                    />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-1.5">
                  {items.map((def) => {
                    const active = placingKind === def.kind;
                    return (
                      <button
                        key={def.kind}
                        type="button"
                        draggable
                        aria-label={`Add ${def.name}, ${formatLength(def.w, mode)} by ${formatLength(def.h, mode)}`}
                        onDragStart={(e) => {
                          e.dataTransfer.setData('text/fq-module-kind', def.kind);
                          e.dataTransfer.effectAllowed = 'copy';
                        }}
                        onClick={() => handleAdd(def.kind)}
                        className={clsx(
                          'w-full px-2.5 py-2 rounded-[10px] border text-left flex items-center justify-between gap-2 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
                          active
                            ? 'bg-brand-soft border-brand text-brand'
                            : 'bg-surface border-border hover:border-brand hover:bg-brand-soft/20'
                        )}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <ModuleIcon kind={def.kind} size={36} glyph={false} />
                          <div className="min-w-0">
                            <div className="text-[13px] font-medium text-ink truncate">{def.name}</div>
                            <div className="text-[11px] text-muted truncate">{def.hinglish}</div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[11px] text-muted tabular-nums">
                            {formatLength(def.w, mode)}×{formatLength(def.h, mode)}
                          </span>
                          <Plus className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

        {grouped.length === 0 && (
          <div className="text-[13px] text-muted text-center py-6">
            No modules match &ldquo;{query}&rdquo;.
          </div>
        )}
      </div>

      {/* Hover / long-press detail popover */}
      {preview?.def && (
        <div
          style={previewStyle}
          onClick={handleHoverEnd}
          className="z-50 bg-surface border border-border rounded-card shadow-xl p-3 flex flex-col items-center gap-2 text-center pointer-events-none"
        >
          <ModuleIcon kind={preview.def.kind} size={112} />
          <div className="w-full space-y-0.5">
            <div className="text-[13px] font-semibold text-ink">{preview.def.name}</div>
            <div className="text-[11px] text-muted">{preview.def.hinglish}</div>
            <div className="text-[11px] font-medium text-brand tabular-nums pt-0.5">
              {formatLength(preview.def.w, mode)} × {formatLength(preview.def.h, mode)} × {formatLength(preview.def.d, mode)}
            </div>
            <div className="text-[10px] text-muted uppercase tracking-wide">
              {ROW_LABELS[preview.def.row] || preview.def.row} row · Click to add · Drag to wall
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default ModulePalette;
