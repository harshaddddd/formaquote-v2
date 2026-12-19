// src/components/FindReplaceModal.jsx — Find and replace across descriptions/titles (§10.5).
import React, { useEffect, useMemo, useState } from 'react';
import { Modal } from '../ui/Modal.jsx';
import { Button } from '../ui/Button.jsx';

export function FindReplaceModal({ open, project, onClose, onReplace }) {
  const [findText, setFindText] = useState('');
  const [replaceText, setReplaceText] = useState('');

  useEffect(() => {
    if (open) {
      setFindText('');
      setReplaceText('');
    }
  }, [open]);

  const matchCount = useMemo(() => {
    const q = findText.trim();
    if (!q || !project) return 0;
    const lower = q.toLowerCase();
    let count = 0;
    for (const r of project.rooms || []) {
      for (const it of r.items || []) {
        if (String(it.description || '').toLowerCase().includes(lower)) count += 1;
        if (String(it.title || '').toLowerCase().includes(lower)) count += 1;
      }
    }
    return count;
  }, [findText, project]);

  const handleApply = () => {
    const q = findText.trim();
    if (!q || matchCount === 0) return;
    onReplace(q, replaceText);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Find and replace in descriptions"
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button variant="primary" disabled={!findText.trim() || matchCount === 0} onClick={handleApply}>
            Replace ({matchCount})
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="fr-find" className="text-[12px] font-medium text-muted">Find</label>
          <input
            id="fr-find"
            autoFocus
            value={findText}
            onChange={(e) => setFindText(e.target.value)}
            placeholder="e.g. High Gloss Laminate"
            className="h-11 px-3 bg-surface border border-border rounded-input text-[14px]"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="fr-rep" className="text-[12px] font-medium text-muted">Replace with</label>
          <input
            id="fr-rep"
            value={replaceText}
            onChange={(e) => setReplaceText(e.target.value)}
            placeholder="e.g. Acrylic"
            className="h-11 px-3 bg-surface border border-border rounded-input text-[14px]"
          />
        </div>
        {findText.trim() && (
          <p className="text-[13px] text-muted">
            Found <strong className="text-ink">{matchCount}</strong> matching field{matchCount === 1 ? '' : 's'}.
          </p>
        )}
      </div>
    </Modal>
  );
}

export default FindReplaceModal;
