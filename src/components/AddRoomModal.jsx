// src/components/AddRoomModal.jsx — Clean Add Room dialog: 15 room types strictly grouped in 5 categories (§4, §10.1).
import React from 'react';
import { Modal } from '../ui/Modal.jsx';
import { Badge } from '../ui/Badge.jsx';
import { getRoomTypesByGroup } from '../core/roomTypes.js';

export function AddRoomModal({ open, onClose, onSelectType }) {
  const groups = getRoomTypesByGroup();

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add room"
      description="Choose one of the 15 room types."
      size="lg"
    >
      <div className="space-y-5">
        {groups.map(({ group, types }) => (
          <div key={group} className="space-y-2">
            <h3 className="text-[12px] font-semibold uppercase tracking-wide text-muted">
              {group}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
              {types.map((rt) => (
                <button
                  key={rt.id}
                  type="button"
                  onClick={() => {
                    onSelectType(rt.id);
                    onClose();
                  }}
                  className="text-left p-3 bg-surface border border-border rounded-card hover:border-brand hover:bg-brand-soft/20 transition-colors duration-150 cursor-pointer flex flex-col gap-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[14px] font-semibold text-ink">{rt.label}</span>
                    {!rt.woodwork && <Badge variant="neutral">No woodwork</Badge>}
                  </div>
                  <span className="text-[12px] text-muted">{rt.quoteTitle}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Modal>
  );
}

export default AddRoomModal;
