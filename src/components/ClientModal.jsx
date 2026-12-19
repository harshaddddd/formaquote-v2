// src/components/ClientModal.jsx — Client & site details editor (§10.5).
import React, { useEffect, useState } from 'react';
import { Modal } from '../ui/Modal.jsx';
import { Button } from '../ui/Button.jsx';
import { Select } from '../ui/Select.jsx';

export function ClientModal({ open, client, onClose, onSave }) {
  const [form, setForm] = useState({});
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setForm({
        name: client?.name || '',
        phone: client?.phone || '',
        email: client?.email || '',
        address: client?.address || '',
        propertyType: client?.propertyType || 'Apartment',
        bhk: client?.bhk || '3BHK',
        carpetAreaSqft: String(client?.carpetAreaSqft ?? ''),
        propertyStatus: client?.propertyStatus || 'new',
      });
      setError('');
    }
  }, [open, client]);

  const handleSave = () => {
    if (!String(form.name || '').trim()) {
      setError('Client name is required.');
      return;
    }
    const area = form.carpetAreaSqft === '' ? 0 : Number(form.carpetAreaSqft);
    if (!Number.isFinite(area) || area < 0) {
      setError('Carpet area must be a valid non-negative number.');
      return;
    }
    onSave({
      ...form,
      name: form.name.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      address: form.address.trim(),
      carpetAreaSqft: Math.round(area),
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Client details"
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={handleSave}>Save client details</Button>
        </>
      }
    >
      <div className="space-y-3.5">
        <div className="flex flex-col gap-1">
          <label htmlFor="cl-name" className="text-[12px] font-medium text-muted">Client name *</label>
          <input
            id="cl-name"
            value={form.name || ''}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="h-11 px-3 bg-surface border border-border rounded-input text-[14px]"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="cl-phone" className="text-[12px] font-medium text-muted">Phone</label>
            <input
              id="cl-phone"
              value={form.phone || ''}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="h-11 px-3 bg-surface border border-border rounded-input text-[14px] tabular-nums"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="cl-email" className="text-[12px] font-medium text-muted">Email</label>
            <input
              id="cl-email"
              value={form.email || ''}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="h-11 px-3 bg-surface border border-border rounded-input text-[14px]"
            />
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="cl-addr" className="text-[12px] font-medium text-muted">Site address</label>
          <input
            id="cl-addr"
            value={form.address || ''}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            placeholder="e.g. Dhanori, Pune"
            className="h-11 px-3 bg-surface border border-border rounded-input text-[14px]"
          />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Select
            label="Property"
            value={form.propertyType || 'Apartment'}
            onChange={(v) => setForm({ ...form, propertyType: v })}
            options={['Apartment', 'Villa / Row House', 'Independent House', 'Commercial']}
          />
          <Select
            label="BHK"
            value={form.bhk || '3BHK'}
            onChange={(v) => setForm({ ...form, bhk: v })}
            options={['1BHK', '2BHK', '3BHK', '4BHK+']}
          />
          <Select
            label="Status"
            value={form.propertyStatus || 'new'}
            onChange={(v) => setForm({ ...form, propertyStatus: v })}
            options={[
              { value: 'new', label: 'New' },
              { value: 'renovation', label: 'Renovation' },
              { value: 'resale', label: 'Resale' },
              { value: 'unknown', label: 'Not sure' },
            ]}
          />
          <div className="flex flex-col gap-1">
            <label htmlFor="cl-area" className="text-[12px] font-medium text-muted">Carpet sq.ft</label>
            <input
              id="cl-area"
              type="text"
              inputMode="decimal"
              value={form.carpetAreaSqft ?? ''}
              onChange={(e) => setForm({ ...form, carpetAreaSqft: e.target.value })}
              className="h-11 px-3 bg-surface border border-border rounded-input text-[14px] tabular-nums"
            />
          </div>
        </div>
        {error && <p role="alert" className="text-[13px] text-danger font-medium">{error}</p>}
      </div>
    </Modal>
  );
}

export default ClientModal;
