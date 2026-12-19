// src/components/CatalogItemModal.jsx — Add / Edit Catalog item drawer modal (§13.2).
import React, { useEffect, useState } from 'react';
import { Modal } from '../ui/Modal.jsx';
import { Button } from '../ui/Button.jsx';
import { Select } from '../ui/Select.jsx';
import { Chips } from '../ui/Chips.jsx';
import { Toggle } from '../ui/Toggle.jsx';
import { ROOM_GROUPS, ROOM_TYPES } from '../core/roomTypes.js';
import { uid } from '../data/factories.js';

const TIERS = [
  { value: 'all', label: 'All tiers' },
  { value: 'basic', label: 'Basic' },
  { value: 'standard', label: 'Standard (Sleek)' },
  { value: 'premium', label: 'Premium (Hafele)' },
];

const UNITS = [
  { value: 'sqft', label: 'sq.ft' },
  { value: 'sqm', label: 'sq.m' },
  { value: 'rft', label: 'r.ft' },
  { value: 'nos', label: 'nos' },
  { value: 'set', label: 'set' },
  { value: 'lumpsum', label: 'lumpsum' },
];

export function CatalogItemModal({ open, item, onClose, onSave }) {
  const isEdit = Boolean(item?.id);
  const [title, setTitle] = useState('');
  const [group, setGroup] = useState(ROOM_GROUPS[0]);
  const [tier, setTier] = useState('all');
  const [unit, setUnit] = useState('sqft');
  const [rateText, setRateText] = useState('0');
  const [costText, setCostText] = useState('0');
  const [groupKey, setGroupKey] = useState('');
  const [rooms, setRooms] = useState([]);
  const [description, setDescription] = useState('');
  const [optionalByDefault, setOptionalByDefault] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setTitle(item?.title || '');
    setGroup(item?.group || ROOM_GROUPS[0]);
    setTier(item?.tier || 'all');
    setUnit(item?.unit || 'sqft');
    setRateText(String(item?.rate ?? 0));
    setCostText(String(item?.costRate ?? 0));
    setGroupKey(item?.groupKey || '');
    setRooms(Array.isArray(item?.rooms) ? [...item.rooms] : []);
    setDescription(item?.description || '');
    setOptionalByDefault(Boolean(item?.optionalByDefault));
    setError('');
  }, [open, item]);

  const handleSubmit = () => {
    const trimmed = title.trim();
    if (!trimmed) {
      setError('Title is required.');
      return;
    }
    const rate = Number(rateText);
    const costRate = Number(costText);
    if (!Number.isFinite(rate) || rate < 0) {
      setError('Selling rate must be a valid non-negative number.');
      return;
    }
    if (!Number.isFinite(costRate) || costRate < 0) {
      setError('Internal cost must be a valid non-negative number.');
      return;
    }

    onSave({
      id: item?.id || uid('cat'),
      title: trimmed,
      group,
      tier,
      unit,
      rate: Math.round(rate),
      costRate: Math.round(costRate),
      groupKey: groupKey.trim(),
      rooms,
      description: description.trim(),
      optionalByDefault,
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? 'Edit catalog item' : 'Add catalog item'}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleSubmit}>
            {isEdit ? 'Save changes' : 'Add item'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-col gap-1">
          <label htmlFor="ci-title" className="text-[12px] font-medium text-muted">
            Title <span className="text-danger">*</span>
          </label>
          <input
            id="ci-title"
            type="text"
            autoFocus
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError('');
            }}
            placeholder="e.g. Front shutter, high gloss laminate"
            className="h-11 px-3 bg-surface border border-border rounded-input text-[14px] focus:outline-none focus:ring-2 focus:ring-brand"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Select label="Category" value={group} onChange={setGroup} options={ROOM_GROUPS} />
          <Select label="Tier" value={tier} onChange={setTier} options={TIERS} />
          <Select label="Unit" value={unit} onChange={setUnit} options={UNITS} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="ci-rate" className="text-[12px] font-medium text-muted">
              Selling rate (₹)
            </label>
            <input
              id="ci-rate"
              type="text"
              inputMode="decimal"
              value={rateText}
              onChange={(e) => setRateText(e.target.value)}
              className="h-11 px-3 bg-surface border border-border rounded-input text-[14px] tabular-nums focus:outline-none focus:ring-2 focus:ring-brand"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="ci-cost" className="text-[12px] font-medium text-muted">
              Internal cost (₹)
            </label>
            <input
              id="ci-cost"
              type="text"
              inputMode="decimal"
              value={costText}
              onChange={(e) => setCostText(e.target.value)}
              className="h-11 px-3 bg-surface border border-border rounded-input text-[14px] tabular-nums focus:outline-none focus:ring-2 focus:ring-brand"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="ci-gkey" className="text-[12px] font-medium text-muted">
              Mapping key (optional)
            </label>
            <input
              id="ci-gkey"
              type="text"
              value={groupKey}
              onChange={(e) => setGroupKey(e.target.value)}
              placeholder="e.g. kitchen-shutter"
              className="h-11 px-3 bg-surface border border-border rounded-input text-[14px] focus:outline-none focus:ring-2 focus:ring-brand"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="block text-[12px] font-medium text-muted">Rooms (15 types)</span>
          <Chips
            ariaLabel="Applicable room types"
            multiple
            size="sm"
            value={rooms}
            onChange={setRooms}
            options={ROOM_TYPES.map((rt) => ({ value: rt.id, label: rt.label }))}
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="ci-desc" className="text-[12px] font-medium text-muted">
            Description template (supports {'{carcass}'}, {'{shutter}'}, {'{hardware}'}, {'{handles}'})
          </label>
          <textarea
            id="ci-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g. {shutter} front shutter with {handles} handles and {hardware}"
            className="p-3 bg-surface border border-border rounded-input text-[14px] focus:outline-none focus:ring-2 focus:ring-brand"
          />
        </div>

        <Toggle
          checked={optionalByDefault}
          onChange={setOptionalByDefault}
          label="Optional by default"
          description="Added as an optional item when inserted into a quotation"
        />

        {error && (
          <p role="alert" className="text-[13px] text-danger font-medium">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}

export default CatalogItemModal;
