// src/design/LedgerPanel.jsx — Measurement Ledger modal/panel with Unverified filter and bulk Verify (§6.6).
import React, { useMemo, useState } from 'react';
import { CheckCheck } from 'lucide-react';
import { collectProjectMeasurements } from '../core/ledger.js';
import { formatLength } from '../core/measure.js';
import { Modal } from '../ui/Modal.jsx';
import { Toggle } from '../ui/Toggle.jsx';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';

const SRC_VARIANT = {
  printed: 'info',
  estimated: 'warning',
  measured: 'success',
  typed: 'neutral',
};

export function LedgerPanel({
  open,
  onClose,
  project,
  activeRoomId,
  mode = 'ftin',
  onToggleVerified,
  onVerifyAllInRoom,
}) {
  const [unverifiedOnly, setUnverifiedOnly] = useState(false);

  const { entries, unverifiedCount } = useMemo(
    () => collectProjectMeasurements(project),
    [project]
  );

  const groupedByRoom = useMemo(() => {
    const filtered = unverifiedOnly ? entries.filter((e) => !e.verified) : entries;
    const map = new Map();
    for (const e of filtered) {
      if (!map.has(e.roomId)) map.set(e.roomId, { roomId: e.roomId, roomName: e.roomName, items: [] });
      map.get(e.roomId).items.push(e);
    }
    return [...map.values()];
  }, [entries, unverifiedOnly]);

  const activeRoomName =
    project?.rooms?.find((r) => r.id === activeRoomId)?.name || 'this room';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Measurement Ledger"
      description="Every room, wall, and opening dimension in this project with its source and verification status."
      size="lg"
      footer={
        <div className="w-full flex flex-wrap items-center justify-between gap-2">
          {activeRoomId && (
            <Button
              variant="secondary"
              onClick={() => onVerifyAllInRoom && onVerifyAllInRoom(activeRoomId)}
            >
              <CheckCheck className="w-4 h-4" /> Verify all in {activeRoomName}
            </Button>
          )}
          <Button variant="primary" onClick={onClose}>
            Done
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Toggle
            checked={unverifiedOnly}
            onChange={setUnverifiedOnly}
            label="Unverified only"
          />
          <Badge variant={unverifiedCount > 0 ? 'warning' : 'success'} dot>
            {unverifiedCount > 0 ? `${unverifiedCount} unverified` : 'All measurements verified'}
          </Badge>
        </div>

        {groupedByRoom.length === 0 ? (
          <div className="py-8 text-center text-[14px] text-muted">
            {unverifiedOnly
              ? 'Every measurement in this project is verified.'
              : 'No room dimensions recorded yet.'}
          </div>
        ) : (
          <div className="space-y-4">
            {groupedByRoom.map((grp) => {
              const roomUnver = grp.items.filter((i) => !i.verified).length;
              return (
                <div key={grp.roomId} className="border border-border rounded-card overflow-hidden">
                  <div className="bg-[#FAF8F5] px-3.5 py-2 border-b border-border flex items-center justify-between gap-2">
                    <span className="text-[13px] font-semibold text-ink">{grp.roomName}</span>
                    {roomUnver > 0 && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => onVerifyAllInRoom && onVerifyAllInRoom(grp.roomId)}
                      >
                        Verify all in this room ({roomUnver})
                      </Button>
                    )}
                  </div>
                  <div className="divide-y divide-border">
                    {grp.items.map((entry) => (
                      <label
                        key={entry.id}
                        className="px-3.5 py-2 flex items-center justify-between gap-3 hover:bg-canvas/60 cursor-pointer text-[13px]"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={entry.verified}
                            onChange={(e) =>
                              onToggleVerified && onToggleVerified(entry, e.target.checked)
                            }
                            className="w-4 h-4 accent-brand cursor-pointer"
                          />
                          <span className="text-ink truncate">{entry.label}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 tabular-nums">
                          <Badge variant={SRC_VARIANT[entry.src] || 'neutral'}>{entry.src}</Badge>
                          <span className="font-semibold text-ink w-16 text-right">
                            {formatLength(entry.v, mode)}
                          </span>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
}

export default LedgerPanel;
