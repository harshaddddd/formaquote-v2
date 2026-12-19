// src/components/CatalogToolsModals.jsx — Bulk adjust %, CSV/Excel paste import, and Spec options editor (§13.2).
import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Modal } from '../ui/Modal.jsx';
import { Button } from '../ui/Button.jsx';
import { IconButton } from '../ui/IconButton.jsx';
import { Select } from '../ui/Select.jsx';
import { Tabs } from '../ui/Tabs.jsx';
import {
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeaderCell,
  TableCell,
} from '../ui/Table.jsx';
import { ROOM_GROUPS } from '../core/roomTypes.js';
import { applyBulkAdjust } from '../data/seeds.js';
import { formatINR } from '../core/money.js';
import { uid } from '../data/factories.js';

// ---- 1. Bulk Adjust % Modal (with before/after preview, nothing writes before Apply) ----
export function BulkAdjustModal({ open, catalog, onClose, onApply }) {
  const [percentText, setPercentText] = useState('10');
  const [groupFilter, setGroupFilter] = useState('ALL');
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    if (open) {
      setPercentText('10');
      setGroupFilter('ALL');
      setApplying(false);
    }
  }, [open]);

  const pct = Number(percentText);
  const validPct = percentText.trim() !== '' && Number.isFinite(pct);

  const previewRows = useMemo(() => {
    if (!validPct) return [];
    return catalog
      .filter((it) => groupFilter === 'ALL' || it.group === groupFilter)
      .filter((it) => Number(it.rate) > 0)
      .map((it) => ({
        id: it.id,
        title: it.title,
        before: it.rate,
        after: applyBulkAdjust(it.rate, pct),
      }));
  }, [catalog, groupFilter, pct, validPct]);

  const handleApply = async () => {
    if (!validPct || previewRows.length === 0 || applying) return;
    setApplying(true);
    try {
      const updates = new Map(previewRows.map((r) => [r.id, r.after]));
      const next = catalog.map((it) =>
        updates.has(it.id) ? { ...it, rate: updates.get(it.id) } : it
      );
      await onApply(next, previewRows.length, pct);
      onClose();
    } finally {
      setApplying(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={applying ? undefined : onClose}
      title="Bulk adjust rates (%)"
      description="Uses Appendix B.1 rounding (<100 nearest 1, 100–4,999 nearest 5, ≥5,000 nearest 50). Nothing changes until you click Apply."
      size="lg"
      footer={
        <>
          <Button variant="secondary" disabled={applying} onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            loading={applying}
            disabled={!validPct || previewRows.length === 0}
            onClick={handleApply}
          >
            Apply to {previewRows.length} items
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="ba-pct" className="text-[12px] font-medium text-muted">
              Adjustment percent (e.g. 13 or -5)
            </label>
            <input
              id="ba-pct"
              type="text"
              inputMode="decimal"
              value={percentText}
              onChange={(e) => setPercentText(e.target.value)}
              className="h-11 px-3 bg-surface border border-border rounded-input text-[14px] tabular-nums focus:outline-none focus:ring-2 focus:ring-brand"
            />
          </div>
          <Select
            label="Apply to group"
            value={groupFilter}
            onChange={setGroupFilter}
            options={[
              { value: 'ALL', label: 'All groups' },
              ...ROOM_GROUPS.map((g) => ({ value: g, label: g })),
            ]}
          />
        </div>

        <div className="max-h-72 overflow-y-auto">
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>Item</TableHeaderCell>
                <TableHeaderCell align="right">Before</TableHeaderCell>
                <TableHeaderCell align="right">After</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {previewRows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="max-w-xs truncate">{r.title}</TableCell>
                  <TableCell align="right" numeric className="text-muted">
                    ₹{formatINR(r.before)}
                  </TableCell>
                  <TableCell align="right" numeric className="font-semibold text-brand">
                    ₹{formatINR(r.after)}
                  </TableCell>
                </TableRow>
              ))}
              {previewRows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={3} className="text-center text-muted py-6">
                    Enter a valid percentage to preview rate changes.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </Modal>
  );
}

// ---- 2. Import CSV / Excel Paste Modal ----
const VALID_UNITS = new Set(['sqft', 'sqm', 'rft', 'nos', 'set', 'lumpsum']);

function parsePastedRows(rawText) {
  const lines = String(rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const parsed = [];
  for (let i = 0; i < lines.length; i++) {
    const delim = lines[i].includes('\t') ? '\t' : ',';
    const cols = lines[i].split(delim).map((c) => c.trim().replace(/^"|"$/g, ''));
    if (i === 0 && cols[0].toLowerCase() === 'title') continue; // skip header row
    const title = cols[0] || '';
    if (!title) continue;
    const rawGroup = cols[1] || '';
    const group =
      ROOM_GROUPS.find((g) => g.toLowerCase() === rawGroup.toLowerCase()) || ROOM_GROUPS[0];
    const rawUnit = (cols[2] || 'sqft').toLowerCase().replace('.', '');
    const unit = VALID_UNITS.has(rawUnit) ? rawUnit : 'sqft';
    const numRate = Number(String(cols[3] || '0').replace(/[₹,\s]/g, ''));
    const rate = Number.isFinite(numRate) && numRate >= 0 ? Math.round(numRate) : 0;
    const rawTier = (cols[4] || 'all').toLowerCase();
    const tier = ['all', 'basic', 'standard', 'premium'].includes(rawTier) ? rawTier : 'all';

    parsed.push({
      id: uid('cat'),
      title,
      group,
      unit,
      rate,
      costRate: 0,
      tier,
      groupKey: '',
      rooms: [],
      description: '',
      optionalByDefault: false,
    });
  }
  return parsed;
}

export function CsvImportModal({ open, onClose, onImport }) {
  const [raw, setRaw] = useState('');
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    if (open) {
      setRaw('');
      setImporting(false);
    }
  }, [open]);

  const rows = useMemo(() => parsePastedRows(raw), [raw]);

  const handleImport = async () => {
    if (!rows.length || importing) return;
    setImporting(true);
    try {
      await onImport(rows);
      onClose();
    } finally {
      setImporting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={importing ? undefined : onClose}
      title="Import CSV / Excel paste"
      description="Paste rows with columns: Title, Group, Unit, Rate, Tier (comma or tab separated)."
      size="lg"
      footer={
        <>
          <Button variant="secondary" disabled={importing} onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            loading={importing}
            disabled={rows.length === 0}
            onClick={handleImport}
          >
            Import {rows.length} items
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <textarea
          rows={5}
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
          placeholder={'Wardrobe Mirror Shutter, Bedrooms, sqft, 1950, all\nBottle Pullout 150mm, Kitchen and Dining, nos, 4500, premium'}
          className="w-full p-3 bg-surface border border-border rounded-input text-[13px] font-mono focus:outline-none focus:ring-2 focus:ring-brand"
        />

        {rows.length > 0 && (
          <div className="max-h-60 overflow-y-auto">
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeaderCell>Title</TableHeaderCell>
                  <TableHeaderCell>Group</TableHeaderCell>
                  <TableHeaderCell>Unit</TableHeaderCell>
                  <TableHeaderCell align="right">Rate</TableHeaderCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>{r.title}</TableCell>
                    <TableCell className="text-muted text-[13px]">{r.group}</TableCell>
                    <TableCell>{r.unit}</TableCell>
                    <TableCell align="right" numeric>
                      ₹{formatINR(r.rate)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </Modal>
  );
}

// ---- 3. Spec Options Editor Modal ----
const SPEC_KEYS = [
  { value: 'carcass', label: 'Carcass' },
  { value: 'shutter', label: 'Shutter' },
  { value: 'handles', label: 'Handles' },
  { value: 'hardware', label: 'Hardware' },
  { value: 'countertop', label: 'Countertop' },
  { value: 'backsplash', label: 'Backsplash' },
  { value: 'lighting', label: 'Lighting' },
];

export function SpecOptionsModal({ open, specOptions, onClose, onSave }) {
  const [activeKey, setActiveKey] = useState('shutter');
  const [draft, setDraft] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setDraft(structuredClone(specOptions || {}));
      setSaving(false);
    }
  }, [open, specOptions]);

  const list = Array.isArray(draft[activeKey]) ? draft[activeKey] : [];

  const updateRow = (idx, patch) => {
    setDraft((prev) => ({
      ...prev,
      [activeKey]: (prev[activeKey] || []).map((row, i) => (i === idx ? { ...row, ...patch } : row)),
    }));
  };

  const addRow = () => {
    setDraft((prev) => ({
      ...prev,
      [activeKey]: [...(prev[activeKey] || []), { label: '', adjustPct: 0 }],
    }));
  };

  const removeRow = (idx) => {
    setDraft((prev) => ({
      ...prev,
      [activeKey]: (prev[activeKey] || []).filter((_, i) => i !== idx),
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const cleaned = {};
      for (const k of SPEC_KEYS.map((x) => x.value)) {
        cleaned[k] = (draft[k] || [])
          .filter((r) => String(r.label || '').trim() !== '')
          .map((r) => ({
            label: String(r.label).trim(),
            adjustPct: Number.isFinite(Number(r.adjustPct)) ? Number(r.adjustPct) : 0,
          }));
      }
      await onSave(cleaned);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={saving ? undefined : onClose}
      title="Material spec options"
      description="Starter values default to 0% as placeholders. Set your real percentage rate adjustments here."
      size="lg"
      footer={
        <>
          <Button variant="secondary" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" loading={saving} onClick={handleSave}>
            Save spec options
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Tabs items={SPEC_KEYS} value={activeKey} onChange={setActiveKey} ariaLabel="Spec categories" />

        <div className="space-y-2">
          {list.map((row, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="text"
                aria-label="Option label"
                value={row.label}
                onChange={(e) => updateRow(idx, { label: e.target.value })}
                placeholder="Option name"
                className="flex-1 h-10 px-3 bg-surface border border-border rounded-input text-[14px] focus:outline-none focus:ring-2 focus:ring-brand"
              />
              <div className="flex items-center gap-1 w-28">
                <input
                  type="text"
                  inputMode="decimal"
                  aria-label="Rate adjustment percent"
                  value={row.adjustPct}
                  onChange={(e) => updateRow(idx, { adjustPct: e.target.value })}
                  className="w-full h-10 px-2.5 bg-surface border border-border rounded-input text-[14px] text-right tabular-nums focus:outline-none focus:ring-2 focus:ring-brand"
                />
                <span className="text-[13px] text-muted">%</span>
              </div>
              <IconButton
                aria-label="Remove option"
                variant="danger"
                size="sm"
                onClick={() => removeRow(idx)}
              >
                <Trash2 className="w-4 h-4" />
              </IconButton>
            </div>
          ))}
        </div>

        <Button variant="secondary" size="sm" onClick={addRow}>
          <Plus className="w-4 h-4" /> Add option
        </Button>
      </div>
    </Modal>
  );
}
