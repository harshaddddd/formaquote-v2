// src/components/AdjustmentsModal.jsx — Discount type/val, GST, extra charges, and live profit/margin preview (§10.1).
import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Modal } from '../ui/Modal.jsx';
import { Button } from '../ui/Button.jsx';
import { IconButton } from '../ui/IconButton.jsx';
import { Segmented } from '../ui/Segmented.jsx';
import { Toggle } from '../ui/Toggle.jsx';
import { computeTotals, formatINR } from '../core/money.js';

export function AdjustmentsModal({ open, project, onClose, onSave }) {
  const [discountType, setDiscountType] = useState('percent');
  const [discountText, setDiscountText] = useState('0');
  const [gstEnabled, setGstEnabled] = useState(false);
  const [gstText, setGstText] = useState('18');
  const [extraCharges, setExtraCharges] = useState([]);

  useEffect(() => {
    if (open && project) {
      const adj = project.adjustments || {};
      setDiscountType(adj.discountType || 'percent');
      setDiscountText(String(adj.discountValue ?? 0));
      setGstEnabled(Boolean(adj.gstEnabled));
      setGstText(String(adj.gstPercent ?? 18));
      setExtraCharges((adj.extraCharges || []).map((c) => ({ label: c.label || '', amount: String(c.amount ?? 0) })));
    }
  }, [open, project]);

  const draftAdj = {
    discountType,
    discountValue: Number.isFinite(Number(discountText)) ? Math.max(0, Number(discountText)) : 0,
    gstEnabled,
    gstPercent: Number.isFinite(Number(gstText)) ? Math.max(0, Number(gstText)) : 18,
    extraCharges: extraCharges.map((c) => ({
      label: c.label,
      amount: Number.isFinite(Number(c.amount)) ? Math.max(0, Number(c.amount)) : 0,
    })),
  };

  const live = project ? computeTotals({ ...project, adjustments: draftAdj }) : null;

  const handleSave = () => {
    onSave(draftAdj);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Quote adjustments & profit"
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={handleSave}>Apply adjustments</Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="space-y-2">
          <span className="block text-[12px] font-medium text-muted">Overall discount</span>
          <div className="flex flex-wrap items-center gap-3">
            <Segmented
              ariaLabel="Discount type"
              value={discountType}
              onChange={setDiscountType}
              options={[
                { value: 'percent', label: 'Percent (%)' },
                { value: 'fixed', label: 'Fixed (₹)' },
              ]}
            />
            <input
              type="text"
              inputMode="decimal"
              aria-label="Discount value"
              value={discountText}
              onChange={(e) => setDiscountText(e.target.value)}
              className="w-32 h-10 px-3 bg-surface border border-border rounded-input text-[14px] text-right tabular-nums"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <Toggle checked={gstEnabled} onChange={setGstEnabled} label="Apply GST" />
          {gstEnabled && (
            <div className="flex items-center gap-1.5">
              <label htmlFor="adj-gst" className="text-[12px] text-muted">GST %</label>
              <input
                id="adj-gst"
                type="text"
                inputMode="decimal"
                value={gstText}
                onChange={(e) => setGstText(e.target.value)}
                className="w-20 h-10 px-2.5 bg-surface border border-border rounded-input text-[14px] text-right tabular-nums"
              />
            </div>
          )}
        </div>

        {/* Extra charges */}
        <div className="space-y-2 pt-1">
          <span className="block text-[12px] font-medium text-muted">Extra charges (transport, shifting, etc.)</span>
          {extraCharges.map((c, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="text"
                value={c.label}
                placeholder="Charge label"
                onChange={(e) =>
                  setExtraCharges(extraCharges.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x)))
                }
                className="flex-1 h-10 px-3 bg-surface border border-border rounded-input text-[14px]"
              />
              <input
                type="text"
                inputMode="decimal"
                value={c.amount}
                placeholder="0"
                onChange={(e) =>
                  setExtraCharges(extraCharges.map((x, i) => (i === idx ? { ...x, amount: e.target.value } : x)))
                }
                className="w-28 h-10 px-2.5 bg-surface border border-border rounded-input text-[14px] text-right tabular-nums"
              />
              <IconButton
                aria-label="Remove extra charge"
                variant="danger"
                size="sm"
                onClick={() => setExtraCharges(extraCharges.filter((_, i) => i !== idx))}
              >
                <Trash2 className="w-4 h-4" />
              </IconButton>
            </div>
          ))}
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setExtraCharges([...extraCharges, { label: '', amount: '0' }])}
          >
            <Plus className="w-4 h-4" /> Add extra charge
          </Button>
        </div>

        {/* Live Totals & Profit Summary */}
        {live && (
          <div className="bg-canvas border border-border rounded-card p-4 space-y-2 text-[13px] tabular-nums">
            <div className="flex justify-between"><span className="text-muted">Subtotal</span><span>₹{formatINR(live.subtotal)}</span></div>
            <div className="flex justify-between"><span className="text-muted">Discount</span><span className="text-success">- ₹{formatINR(live.discountAmount)}</span></div>
            {live.extraChargesTotal > 0 && (
              <div className="flex justify-between"><span className="text-muted">Extra charges</span><span>+ ₹{formatINR(live.extraChargesTotal)}</span></div>
            )}
            {gstEnabled && (
              <div className="flex justify-between"><span className="text-muted">GST ({draftAdj.gstPercent}%)</span><span>+ ₹{formatINR(live.gstAmount)}</span></div>
            )}
            <div className="flex justify-between font-semibold text-[15px] pt-1.5 border-t border-border">
              <span>Final Estimate</span>
              <span className="text-brand">₹{formatINR(live.grandTotal)}</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-border text-[12px]">
              <div><div className="text-muted">Est. Cost</div><div className="font-medium">₹{formatINR(live.totalCost)}</div></div>
              <div><div className="text-muted">Net Profit</div><div className="font-medium text-success">₹{formatINR(live.netProfit)}</div></div>
              <div><div className="text-muted">Margin</div><div className="font-medium">{live.marginPercent}%</div></div>
              <div><div className="text-muted">Per sq.ft</div><div className="font-medium">{live.perSqft ? `₹${formatINR(live.perSqft)}` : '—'}</div></div>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

export default AdjustmentsModal;
