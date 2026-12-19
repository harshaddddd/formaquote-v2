// src/design/RoomNavigator.jsx — Grouped collapsible room list (240px desktop left rail / mobile selector) (§9.1).
import React, { useMemo, useState } from 'react';
import clsx from 'clsx';
import { ChevronDown, ChevronRight, Plus } from 'lucide-react';
import { groupRoomsByCategory } from '../core/roomTypes.js';
import { computeTotals, formatINR } from '../core/money.js';
import { Button } from '../ui/Button.jsx';
import { Select } from '../ui/Select.jsx';

export function RoomNavigator({ project, activeRoomId, onSelectRoom, onAddRoom }) {
  const [collapsed, setCollapsed] = useState({});
  const rooms = project?.rooms || [];
  const groups = useMemo(() => groupRoomsByCategory(rooms), [rooms]);
  const totalsMap = useMemo(() => {
    if (!project) return new Map();
    const t = computeTotals(project);
    return new Map(t.rooms.map((r) => [r.id, r.total]));
  }, [project]);

  const toggleGroup = (g) => setCollapsed((prev) => ({ ...prev, [g]: !prev[g] }));

  return (
    <>
      {/* Mobile / narrow top selector (< 768px) */}
      <div className="md:hidden bg-surface border-b border-border px-3 py-2 flex items-center gap-2">
        <Select
          aria-label="Select room"
          size="sm"
          value={activeRoomId || ''}
          onChange={onSelectRoom}
          options={rooms.map((r) => ({
            value: r.id,
            label: `${r.name} (₹${formatINR(totalsMap.get(r.id) || 0)})`,
          }))}
          className="flex-1"
        />
        <Button size="sm" variant="secondary" onClick={onAddRoom}>
          <Plus className="w-4 h-4" /> Room
        </Button>
      </div>

      {/* Desktop Left Navigator (240px) */}
      <aside
        aria-label="Room navigator"
        className="hidden md:flex md:flex-col w-60 shrink-0 bg-surface border-r border-border overflow-y-auto"
      >
        <div className="px-3 py-3 border-b border-border flex items-center justify-between">
          <span className="text-[12px] font-semibold uppercase tracking-wide text-muted">
            Rooms ({rooms.length})
          </span>
          <Button size="sm" variant="ghost" onClick={onAddRoom}>
            <Plus className="w-3.5 h-3.5" /> Add
          </Button>
        </div>

        <div className="p-2 space-y-3 flex-1">
          {groups.map(({ group, rooms: list }) => {
            const isClosed = Boolean(collapsed[group]);
            return (
              <div key={group} className="space-y-1">
                <button
                  type="button"
                  onClick={() => toggleGroup(group)}
                  className="w-full px-2 py-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted hover:text-ink cursor-pointer"
                >
                  {isClosed ? (
                    <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span className="truncate">{group}</span>
                </button>

                {!isClosed && (
                  <div className="space-y-0.5">
                    {list.map((room) => {
                      const active = room.id === activeRoomId;
                      const rtTotal = totalsMap.get(room.id) || 0;
                      return (
                        <button
                          key={room.id}
                          type="button"
                          onClick={() => onSelectRoom(room.id)}
                          className={clsx(
                            'w-full px-2.5 py-2 rounded-[10px] text-left flex items-center justify-between gap-2 transition-colors duration-150 cursor-pointer',
                            active
                              ? 'bg-brand-soft text-brand font-semibold'
                              : 'text-ink hover:bg-canvas'
                          )}
                        >
                          <span className="text-[13px] truncate">{room.name}</span>
                          <span className="text-[12px] opacity-80 tabular-nums shrink-0">
                            {rtTotal > 0 ? `₹${formatINR(rtTotal)}` : '—'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </aside>
    </>
  );
}

export default RoomNavigator;
