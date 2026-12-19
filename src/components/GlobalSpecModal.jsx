// src/components/GlobalSpecModal.jsx — Apply one material spec to all woodwork rooms (§10.5).
import React, { useEffect, useState } from 'react';
import { Modal } from '../ui/Modal.jsx';
import { Button } from '../ui/Button.jsx';
import { Select } from '../ui/Select.jsx';

const SPEC_KEYS = [
  { value: 'carcass', label: 'Carcass' },
  { value: 'shutter', label: 'Shutter' },
  { value: 'handles', label: 'Handles' },
  { value: 'hardware', label: 'Hardware' },
  { value: 'countertop', label: 'Countertop' },
  { value: 'backsplash', label: 'Backsplash' },
  { value: 'lighting', label: 'Lighting' },
];

export function GlobalSpecModal({ open, specOptions, onClose, onApply }) {
  const [specKey, setSpecKey] = useState('shutter');
  const [specVal, setSpecVal] = useState('');

  const options = (specOptions?.[specKey] || []).map((o) => ({
    value: o.label,
    label: o.adjustPct ? `${o.label} (${o.adjustPct > 0 ? '+' : ''}${o.adjustPct}%)` : o.label,
  }));

  useEffect(() => {
    if (open) {
      const first = specOptions?.[specKey]?.[0]?.label || '';
      setSpecVal(first);
    }
  }, [open, specKey, specOptions]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Global spec change"
      description="Applies the selected material specification to every woodwork room in this project. Civil Work and Free Gifts are untouched."
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            disabled={!specVal}
            onClick={() => {
              onApply(specKey, specVal);
              onClose();
            }}
          >
            Apply to all woodwork rooms
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Select label="Material category" value={specKey} onChange={setSpecKey} options={SPEC_KEYS} />
        <Select label="New specification" value={specVal} onChange={setSpecVal} options={options} />
      </div>
    </Modal>
  );
}

export default GlobalSpecModal;
