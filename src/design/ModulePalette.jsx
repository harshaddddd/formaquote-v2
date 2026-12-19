// src/design/ModulePalette.jsx — Searchable room-type module palette (click or drag onto elevation) (§9.1).
import React, { useMemo, useState } from 'react';
import clsx from 'clsx';
import { Search, Plus } from 'lucide-react';
import { getPaletteForRoom } from '../core/moduleCatalog.js';
import { formatLength } from '../core/measure.js';

export function ModulePalette({
  roomType,
  mode = 'ftin',
  placingKind,
  onClickModule,
  onStartPlace,
}) {
  const [query, setQuery] = useState('');

  const grouped = useMemo(() => {
    const groups = getPaletteForRoom(roomType);
    const q = query.trim().toLowerCase();
    if (!q) return groups;
    return groups
      .map((g) => ({
        ...g,
        items: g.items.filter(
          (m) =>
            m.name.toLowerCase().includes(q) ||
            m.hinglish.toLowerCase().includes(q) ||
            m.kind.toLowerCase().includes(q)
        ),
      }))
      .filter((g) => g.items.length > 0);
  }, [roomType, query]);

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search
          className="w-4 h-4 text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="search"
          aria-label="Search modules"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search drawer, sink, wardrobe…"
          className="w-full h-9 pl-8 pr-2.5 bg-surface border border-border rounded-input text-[13px] focus:outline-none focus:ring-2 focus:ring-brand"
        />
      </div>

      <p className="text-[11px] text-muted">
        Click a module to add it to the active row, or drag it onto an elevation slot.
      </p>

      <div className="space-y-4">
        {grouped.map(({ row, items }) => (
          <div key={row} className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">
              {row} row
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {items.map((def) => {
                const active = placingKind === def.kind;
                return (
                  <button
                    key={def.kind}
                    type="button"
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('text/fq-module-kind', def.kind);
                      e.dataTransfer.effectAllowed = 'copy';
                    }}
                    onClick={() => {
                      if (onClickModule) onClickModule(def.kind);
                      if (onStartPlace) onStartPlace(def.kind);
                    }}
                    className={clsx(
                      'w-full px-3 py-2 rounded-[10px] border text-left flex items-center justify-between gap-2 transition-colors duration-150 cursor-pointer',
                      active
                        ? 'bg-brand-soft border-brand text-brand'
                        : 'bg-surface border-border hover:border-brand hover:bg-brand-soft/20'
                    )}
                  >
                    <div className="min-w-0">
                      <div className="text-[13px] font-medium text-ink truncate">{def.name}</div>
                      <div className="text-[11px] text-muted truncate">{def.hinglish}</div>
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
          </div>
        ))}
        {grouped.length === 0 && (
          <div className="text-[13px] text-muted text-center py-6">
            No modules match &ldquo;{query}&rdquo;.
          </div>
        )}
      </div>
    </div>
  );
}

export default ModulePalette;
