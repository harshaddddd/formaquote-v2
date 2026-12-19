// src/components/TermsModal.jsx — Terms, inclusions, exclusions, and 100%-balanced payment schedule (§10.5).
import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Modal } from '../ui/Modal.jsx';
import { Button } from '../ui/Button.jsx';
import { IconButton } from '../ui/IconButton.jsx';
import { Badge } from '../ui/Badge.jsx';
import { computeTotals, formatINR, paymentMilestones } from '../core/money.js';

export function TermsModal({ open, project, onClose, onSave }) {
  const [schedule, setSchedule] = useState([]);
  const [termsText, setTermsText] = useState('');
  const [incText, setIncText] = useState('');
  const [excText, setExcText] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open && project) {
      setSchedule((project.paymentSchedule || []).map((m) => ({ ...m })));
      setTermsText((project.terms || []).join('\n'));
      setIncText((project.inclusions || []).join('\n'));
      setExcText((project.exclusions || []).join('\n'));
      setInternalNotes(project.internalNotes || '');
      setError('');
    }
  }, [open, project]);

  const totals = project ? computeTotals(project) : { grandTotal: 0 };
  const pctSum = schedule.reduce((a, m) => a + (Number(m.percent) || 0), 0);
  const preview = paymentMilestones(totals.grandTotal, schedule);

  const handleSave = () => {
    if (schedule.length > 0 && pctSum !== 100) {
      setError(`Payment schedule must add up to 100% (currently ${pctSum}%).`);
      return;
    }
    const split = (s) =>
      String(s || '')
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
    onSave({
      paymentSchedule: schedule.map((m) => ({
        label: String(m.label || '').trim() || 'Milestone',
        percent: Number(m.percent) || 0,
      })),
      terms: split(termsText),
      inclusions: split(incText),
      exclusions: split(excText),
      internalNotes,
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Terms and payment schedule"
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={handleSave}>Save</Button>
        </>
      }
    >
      <div className="space-y-5">
        {/* Payment Schedule */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[14px] font-semibold text-ink">Payment schedule</span>
            <Badge variant={pctSum === 100 ? 'success' : 'danger'}>
              {pctSum}% {pctSum === 100 ? '· Balanced' : '· Must equal 100%'}
            </Badge>
          </div>

          {schedule.map((m, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="text"
                aria-label={`Milestone ${idx + 1} label`}
                value={m.label}
                onChange={(e) =>
                  setSchedule(schedule.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x)))
                }
                className="flex-1 h-10 px-3 bg-surface border border-border rounded-input text-[14px]"
              />
              <div className="flex items-center gap-1 w-24">
                <input
                  type="text"
                  inputMode="decimal"
                  aria-label={`Milestone ${idx + 1} percent`}
                  value={m.percent}
                  onChange={(e) => {
                    setSchedule(
                      schedule.map((x, i) => (i === idx ? { ...x, percent: e.target.value } : x))
                    );
                    setError('');
                  }}
                  className="w-full h-10 px-2 bg-surface border border-border rounded-input text-[14px] text-right tabular-nums"
                />
                <span className="text-[13px] text-muted">%</span>
              </div>
              <span className="w-28 text-right text-[13px] text-muted tabular-nums">
                ₹{formatINR(preview[idx]?.amount || 0)}
              </span>
              <IconButton
                aria-label="Remove milestone"
                variant="danger"
                size="sm"
                onClick={() => setSchedule(schedule.filter((_, i) => i !== idx))}
              >
                <Trash2 className="w-4 h-4" />
              </IconButton>
            </div>
          ))}

          <Button
            variant="secondary"
            size="sm"
            onClick={() => setSchedule([...schedule, { label: 'Stage', percent: 0 }])}
          >
            <Plus className="w-4 h-4" /> Add milestone
          </Button>
          {error && <p role="alert" className="text-[13px] text-danger font-medium">{error}</p>}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="tm-inc" className="text-[12px] font-medium text-muted">Inclusions (1 per line)</label>
            <textarea
              id="tm-inc"
              rows={4}
              value={incText}
              onChange={(e) => setIncText(e.target.value)}
              className="p-2.5 bg-surface border border-border rounded-input text-[13px]"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="tm-exc" className="text-[12px] font-medium text-muted">Exclusions (1 per line)</label>
            <textarea
              id="tm-exc"
              rows={4}
              value={excText}
              onChange={(e) => setExcText(e.target.value)}
              className="p-2.5 bg-surface border border-border rounded-input text-[13px]"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="tm-terms" className="text-[12px] font-medium text-muted">Terms & conditions (1 per line)</label>
          <textarea
            id="tm-terms"
            rows={4}
            value={termsText}
            onChange={(e) => setTermsText(e.target.value)}
            className="p-2.5 bg-surface border border-border rounded-input text-[13px]"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="tm-notes" className="text-[12px] font-medium text-muted">Internal notes (never printed)</label>
          <textarea
            id="tm-notes"
            rows={2}
            value={internalNotes}
            onChange={(e) => setInternalNotes(e.target.value)}
            className="p-2.5 bg-surface border border-border rounded-input text-[13px]"
          />
        </div>
      </div>
    </Modal>
  );
}

export default TermsModal;
