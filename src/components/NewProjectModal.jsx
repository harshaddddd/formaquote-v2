// src/components/NewProjectModal.jsx — Minimal New Project dialog (§13.1).
import React, { useState, useEffect } from 'react';
import { Modal } from '../ui/Modal.jsx';
import { Button } from '../ui/Button.jsx';
import { Select } from '../ui/Select.jsx';

const PROPERTY_TYPES = ['Apartment', 'Villa / Row House', 'Independent House', 'Commercial'];
const BHK_OPTIONS = ['1BHK', '2BHK', '3BHK', '4BHK+'];

export function NewProjectModal({ open, onClose, onCreate }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [propertyType, setPropertyType] = useState('Apartment');
  const [bhk, setBhk] = useState('3BHK');
  const [carpetArea, setCarpetArea] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(null); // 'plan' | 'blank' | null

  useEffect(() => {
    if (open) {
      setName('');
      setPhone('');
      setPropertyType('Apartment');
      setBhk('3BHK');
      setCarpetArea('');
      setError('');
      setSubmitting(null);
    }
  }, [open]);

  const handleSubmit = async (startMode) => {
    if (submitting) return;
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Client name is required.');
      return;
    }
    const parsedArea = carpetArea.trim() === '' ? 0 : Number(carpetArea);
    if (!Number.isFinite(parsedArea) || parsedArea < 0) {
      setError('Enter a valid carpet area in sq.ft.');
      return;
    }

    setError('');
    setSubmitting(startMode);
    try {
      await onCreate(
        {
          name: trimmed,
          phone: phone.trim(),
          propertyType,
          bhk,
          carpetAreaSqft: Math.round(parsedArea),
        },
        startMode
      );
    } catch (err) {
      setError(err?.message || 'Could not create project.');
      setSubmitting(null);
    }
  };

  return (
    <Modal
      open={open}
      onClose={submitting ? undefined : onClose}
      title="New project"
      description="Enter basic client details to get started. Everything else can be edited anytime."
      size="sm"
      closeOnBackdrop={!submitting}
      footer={
        <>
          <Button variant="ghost" disabled={Boolean(submitting)} onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="secondary"
            loading={submitting === 'blank'}
            disabled={Boolean(submitting) && submitting !== 'blank'}
            onClick={() => handleSubmit('blank')}
          >
            Blank
          </Button>
          <Button
            variant="primary"
            loading={submitting === 'plan'}
            disabled={Boolean(submitting) && submitting !== 'plan'}
            onClick={() => handleSubmit('plan')}
          >
            Start from floor plan
          </Button>
        </>
      }
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          handleSubmit('plan');
        }}
      >
        <div className="flex flex-col gap-1">
          <label htmlFor="np-name" className="text-[12px] font-medium text-muted">
            Client name <span className="text-danger">*</span>
          </label>
          <input
            id="np-name"
            type="text"
            autoFocus
            value={name}
            disabled={Boolean(submitting)}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError('');
            }}
            placeholder="e.g. Rohit Deshmukh"
            className="h-11 px-3 bg-surface text-ink border border-border rounded-input text-[14px] focus:outline-none focus:ring-2 focus:ring-brand focus:border-brand"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="np-phone" className="text-[12px] font-medium text-muted">
            Phone
          </label>
          <input
            id="np-phone"
            type="tel"
            value={phone}
            disabled={Boolean(submitting)}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="e.g. 98220 12345"
            className="h-11 px-3 bg-surface text-ink border border-border rounded-input text-[14px] tabular-nums focus:outline-none focus:ring-2 focus:ring-brand focus:border-brand"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Select
            label="Property type"
            value={propertyType}
            disabled={Boolean(submitting)}
            onChange={setPropertyType}
            options={PROPERTY_TYPES}
          />
          <Select
            label="BHK"
            value={bhk}
            disabled={Boolean(submitting)}
            onChange={setBhk}
            options={BHK_OPTIONS}
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="np-area" className="text-[12px] font-medium text-muted">
            Carpet area (sq.ft)
          </label>
          <input
            id="np-area"
            type="text"
            inputMode="decimal"
            value={carpetArea}
            disabled={Boolean(submitting)}
            onChange={(e) => setCarpetArea(e.target.value)}
            placeholder="e.g. 1050"
            className="h-11 px-3 bg-surface text-ink border border-border rounded-input text-[14px] tabular-nums focus:outline-none focus:ring-2 focus:ring-brand focus:border-brand"
          />
        </div>

        {error && (
          <p role="alert" className="text-[13px] text-danger font-medium">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}

export default NewProjectModal;
