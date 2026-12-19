// src/components/CatalogQuickSearch.jsx — Grouped catalog quick-search modal (+ Add item, Enter adds, + Blank item) (§10.1).
import React, { useEffect, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import { Plus, Search } from 'lucide-react';
import { Modal } from '../ui/Modal.jsx';
import { Button } from '../ui/Button.jsx';
import { Badge } from '../ui/Badge.jsx';
import { formatINR } from '../core/money.js';

export function CatalogQuickSearch({
  open,
  roomType,
  catalog = [],
  onClose,
  onSelectCatalogItem,
  onAddBlank,
}) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  const flatList = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = catalog.filter((it) => {
      if (!q) return true;
      return (
        String(it.title || '').toLowerCase().includes(q) ||
        String(it.group || '').toLowerCase().includes(q) ||
        String(it.groupKey || '').toLowerCase().includes(q)
      );
    });
    // Room-relevant items first, then remaining grouped alphabetically
    const forRoom = [];
    const others = [];
    for (const it of matches) {
      if (Array.isArray(it.rooms) && it.rooms.includes(roomType)) forRoom.push(it);
      else others.push(it);
    }
    return { forRoom, others, all: [...forRoom, ...others] };
  }, [catalog, query, roomType]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const handleKeyDown = (e) => {
    const total = flatList.all.length;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (total > 0) setActiveIndex((i) => (i + 1) % total);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (total > 0) setActiveIndex((i) => (i - 1 + total) % total);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const picked = flatList.all[activeIndex];
      if (picked) {
        onSelectCatalogItem(picked);
        onClose();
      }
    }
  };

  const renderSection = (label, items, offset) => {
    if (!items.length) return null;
    return (
      <div className="space-y-1">
        <div className="px-2 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted">
          {label}
        </div>
        {items.map((it, i) => {
          const idx = offset + i;
          const active = idx === activeIndex;
          return (
            <button
              key={it.id}
              type="button"
              onMouseEnter={() => setActiveIndex(idx)}
              onClick={() => {
                onSelectCatalogItem(it);
                onClose();
              }}
              className={clsx(
                'w-full px-3 py-2.5 rounded-[10px] text-left flex items-center justify-between gap-3 transition-colors duration-150 cursor-pointer',
                active ? 'bg-brand-soft/60 text-ink' : 'hover:bg-canvas text-ink'
              )}
            >
              <div className="min-w-0">
                <div className="text-[14px] font-medium truncate">{it.title}</div>
                <div className="text-[12px] text-muted flex items-center gap-2">
                  <span>{it.group}</span>
                  {it.tier && it.tier !== 'all' && <Badge variant="neutral">{it.tier}</Badge>}
                </div>
              </div>
              <div className="text-right shrink-0 tabular-nums">
                <div className="text-[14px] font-semibold">₹{formatINR(it.rate)}</div>
                <div className="text-[11px] text-muted">per {it.unit}</div>
              </div>
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add item from catalog"
      description="Press Arrow keys + Enter to add quickly, or add a blank manual row."
      size="lg"
      footer={
        <div className="w-full flex items-center justify-between gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              onAddBlank();
              onClose();
            }}
          >
            <Plus className="w-4 h-4" /> Blank item
          </Button>
          <Button variant="ghost" onClick={onClose}>
            Close
          </Button>
        </div>
      }
    >
      <div className="space-y-3">
        <div className="relative">
          <Search
            className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search shutter, wardrobe, matrixbox, painting…"
            className="w-full h-11 pl-9 pr-3 bg-surface border border-border rounded-input text-[14px] focus:outline-none focus:ring-2 focus:ring-brand"
          />
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-border/50">
          {renderSection('Suggested for this room', flatList.forRoom, 0)}
          {renderSection('All other catalog items', flatList.others, flatList.forRoom.length)}
          {flatList.all.length === 0 && (
            <div className="py-8 text-center text-[14px] text-muted">
              No matching catalog items. Click <strong>Blank item</strong> below to add a custom line.
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

export default CatalogQuickSearch;
