// src/components/ShortcutsModal.jsx — Global & Design Studio keyboard shortcuts card (`?`) (Stage S9).
import React from 'react';
import { Modal } from '../ui/Modal.jsx';

const GROUPS = [
  {
    title: 'General',
    items: [
      ['Ctrl + Z', 'Undo (50 steps across 2D, 3D & Quote)'],
      ['Ctrl + Shift + Z / Ctrl + Y', 'Redo'],
      ['?', 'Open this keyboard shortcuts card'],
      ['Esc', 'Close dialog / cancel placement / deselect'],
    ],
  },
  {
    title: 'Design Studio (2D & 3D)',
    items: [
      ['Delete / Backspace', 'Clear selected module to free space'],
      ['Ctrl + D', 'Duplicate selected module'],
      ['Left / Right', 'Nudge selected module order along wall'],
      ['Shift + Left / Right', 'Resize selected module width by ±3"'],
      ['[  /  ]', 'Select previous / next module in active row'],
      ['F', 'Fit camera / view'],
    ],
  },
  {
    title: 'Measurement Inputs & Quote Table',
    items: [
      ['Arrow Up / Down', 'Adjust length by ±3" (Shift = ±1\', Alt = ±1")'],
      ['Enter (in Rate cell)', 'Insert a new blank row below & focus Title'],
      ['Ctrl + V (on Plan tab)', 'Paste floor plan screenshot directly'],
    ],
  },
];

export function ShortcutsModal({ open, onClose }) {
  return (
    <Modal open={open} onClose={onClose} title="Keyboard shortcuts" size="md">
      <div className="space-y-5">
        {GROUPS.map((g) => (
          <div key={g.title} className="space-y-2">
            <h3 className="text-[12px] font-semibold uppercase tracking-wide text-muted">
              {g.title}
            </h3>
            <div className="divide-y divide-border border border-border rounded-[10px] overflow-hidden">
              {g.items.map(([keys, desc]) => (
                <div
                  key={keys}
                  className="px-3 py-2 bg-surface flex items-center justify-between gap-3 text-[13px]"
                >
                  <span className="text-ink">{desc}</span>
                  <kbd className="px-2 py-0.5 rounded bg-canvas border border-border text-[11px] font-mono text-ink shrink-0">
                    {keys}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Modal>
  );
}

export default ShortcutsModal;
