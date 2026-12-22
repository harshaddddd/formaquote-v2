// src/components/plan/BriefCard.jsx — Optional project & per-room brief with Mic speech & AI brief preview (§11.3).
import React, { useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, Mic, MicOff, Sparkles, Plus, Trash2 } from 'lucide-react';
import { Chips } from '../../ui/Chips.jsx';
import { Segmented } from '../../ui/Segmented.jsx';
import { Select } from '../../ui/Select.jsx';
import { Stepper } from '../../ui/Stepper.jsx';
import { Toggle } from '../../ui/Toggle.jsx';
import { MeasureInput } from '../../ui/MeasureInput.jsx';
import { Badge } from '../../ui/Badge.jsx';
import { Button } from '../../ui/Button.jsx';
import { Modal } from '../../ui/Modal.jsx';
import { uid } from '../../data/factories.js';

const BRIEF_ROOMS = [
  { value: 'kitchen', label: 'Kitchen' },
  { value: 'master', label: 'Master Bedroom' },
  { value: 'bedroom', label: 'Other Bedrooms' },
  { value: 'kids', label: 'Kids Room' },
  { value: 'living', label: 'Living / TV' },
  { value: 'dining', label: 'Dining' },
  { value: 'foyer', label: 'Foyer' },
  { value: 'study', label: 'Study' },
  { value: 'puja', label: 'Puja' },
  { value: 'bathroom', label: 'Bathroom' },
  { value: 'balcony', label: 'Balcony' },
  { value: 'civil', label: 'Ceiling & Painting' },
];

function countOptionsSet(obj = {}) {
  return Object.entries(obj).filter(
    ([k, v]) => k !== 'customItems' && v !== undefined && v !== '' && v !== 'auto' && v !== 'unknown'
  ).length + (Array.isArray(obj.customItems) ? obj.customItems.length : 0);
}

export function BriefCard({
  brief = {},
  mode = 'ftin',
  extracting = false,
  onChangeBrief,
  onExtractBriefFromNotes,
}) {
  const [openRoomCards, setOpenRoomCards] = useState({});
  const [customDrafts, setCustomDrafts] = useState({});
  const [listening, setListening] = useState(false);
  const [extractModal, setExtractModal] = useState(null); // { suggestions: [{...checked}] }
  const recogRef = useRef(null);

  const speechSupported = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  }, []);

  const selectedRooms = Array.isArray(brief.selectedRooms) ? brief.selectedRooms : [];
  const roomOptions = brief.roomOptions || {};

  const patchBrief = (patch) => onChangeBrief({ ...brief, ...patch });
  const patchRoomOpt = (roomKey, patch) =>
    patchBrief({
      roomOptions: {
        ...roomOptions,
        [roomKey]: { ...(roomOptions[roomKey] || {}), ...patch },
      },
    });

  const handleToggleMic = () => {
    if (!speechSupported) return;
    if (listening && recogRef.current) {
      recogRef.current.stop();
      setListening(false);
      return;
    }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recog = new SR();
    recog.lang = 'en-IN';
    recog.interimResults = false;
    recog.onresult = (ev) => {
      const spoken = ev.results?.[0]?.[0]?.transcript || '';
      if (spoken) {
        patchBrief({ notes: [brief.notes, spoken].filter(Boolean).join(' ') });
      }
    };
    recog.onend = () => setListening(false);
    recog.onerror = () => setListening(false);
    recogRef.current = recog;
    setListening(true);
    recog.start();
  };

  const handleAddCustomItem = (roomKey) => {
    const draft = customDrafts[roomKey] || {};
    const name = String(draft.name || '').trim();
    if (!name) return;
    const list = roomOptions[roomKey]?.customItems || [];
    patchRoomOpt(roomKey, {
      customItems: [
        ...list,
        { id: uid('ci'), name, qty: String(draft.qty || '1'), unit: draft.unit || 'nos' },
      ],
    });
    setCustomDrafts((prev) => ({ ...prev, [roomKey]: { name: '', qty: '1', unit: 'nos' } }));
  };

  const handleExtractNotes = async () => {
    if (!String(brief.notes || '').trim()) return;
    const suggestions = await onExtractBriefFromNotes(brief.notes);
    if (suggestions && suggestions.length > 0) {
      setExtractModal(suggestions.map((s) => ({ ...s, checked: true })));
    }
  };

  const applyExtractedSuggestions = () => {
    if (!extractModal) return;
    const next = structuredClone(brief);
    next.roomOptions = next.roomOptions || {};
    for (const s of extractModal) {
      if (!s.checked) continue;
      if (['bhk', 'propertyStatus', 'tier', 'hardware', 'scope'].includes(s.field)) {
        next[s.field] = s.value;
      } else if (s.field === 'ceilingFt' && Number(s.value) > 6) {
        next.ceilingFt = Number(s.value);
      } else if (s.field === 'kitchenLayout') {
        next.roomOptions.kitchen = { ...(next.roomOptions.kitchen || {}), layout: s.value };
      } else if (s.field === 'countertopStone') {
        next.roomOptions.kitchen = { ...(next.roomOptions.kitchen || {}), countertopStone: s.value };
      } else if (s.field === 'wardrobeDoors') {
        next.roomOptions.master = { ...(next.roomOptions.master || {}), wardrobeDoors: s.value };
      }
    }
    onChangeBrief(next);
    setExtractModal(null);
  };

  return (
    <section className="bg-surface border border-border rounded-card p-5 space-y-5">
      <div>
        <h2 className="text-[16px] font-semibold text-ink">2. Client brief (optional)</h2>
        <p className="text-[13px] text-muted">
          Leave anything blank or &ldquo;Not sure&rdquo; and the design engine will apply standard Mak Tech defaults.
        </p>
      </div>

      {/* Project-level chips */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <span className="text-[12px] font-medium text-muted">Pricing basis</span>
          <Chips
            size="sm"
            value={brief.pricingBasis || 'rc26-hafele'}
            onChange={(v) => patchBrief({ pricingBasis: v, tier: v === 'sleek-standard' ? 'standard' : 'premium' })}
            options={[
              { value: 'rc26-hafele', label: 'Rate Card 2026 Hafele' },
              { value: 'sleek-standard', label: 'Sleek Standard' },
            ]}
          />
        </div>

        <div className="space-y-1.5">
          <span className="text-[12px] font-medium text-muted">Property status</span>
          <Chips
            size="sm"
            value={brief.propertyStatus || 'new'}
            onChange={(v) => patchBrief({ propertyStatus: v })}
            options={[
              { value: 'new', label: 'New' },
              { value: 'renovation', label: 'Renovation' },
              { value: 'resale', label: 'Resale' },
              { value: 'unknown', label: 'Not sure' },
            ]}
          />
        </div>

        <div className="space-y-1.5">
          <span className="text-[12px] font-medium text-muted">Scope</span>
          <Chips
            size="sm"
            value={brief.scope || 'turnkey'}
            onChange={(v) => patchBrief({ scope: v })}
            options={[
              { value: 'kitchen', label: 'Kitchen only' },
              { value: 'furniture', label: 'Furniture only' },
              { value: 'turnkey', label: 'Full home turnkey' },
            ]}
          />
        </div>

        <div className="space-y-1.5">
          <span className="text-[12px] font-medium text-muted">Hardware</span>
          <Chips
            size="sm"
            value={brief.hardware || 'Hafele'}
            onChange={(v) => patchBrief({ hardware: v })}
            options={[
              { value: 'Hafele', label: 'Hafele' },
              { value: 'Hettich', label: 'Hettich' },
              { value: 'Sleek', label: 'Sleek' },
              { value: 'Ebco', label: 'Ebco' },
              { value: 'unknown', label: 'Not sure' },
            ]}
          />
        </div>

        <div className="space-y-1.5">
          <span className="text-[12px] font-medium text-muted">BHK &amp; Tier</span>
          <div className="flex gap-2">
            <Select
              aria-label="BHK"
              size="sm"
              value={brief.bhk || '3BHK'}
              onChange={(v) => patchBrief({ bhk: v })}
              options={['1BHK', '2BHK', '3BHK', '4BHK+']}
              className="w-28"
            />
            <Select
              aria-label="Tier"
              size="sm"
              value={brief.tier || 'premium'}
              onChange={(v) => patchBrief({ tier: v })}
              options={[
                { value: 'basic', label: 'Basic' },
                { value: 'standard', label: 'Standard' },
                { value: 'premium', label: 'Premium' },
              ]}
              className="flex-1"
            />
          </div>
        </div>

        <MeasureInput
          label="Ceiling height"
          size="sm"
          mode={mode}
          value={brief.ceilingFt ?? 10}
          showSteppers={false}
          onChange={(v) => patchBrief({ ceilingFt: v })}
        />
      </div>

      {/* Rooms to quote */}
      <div className="space-y-2 border-t border-border pt-4">
        <span className="block text-[12px] font-semibold uppercase tracking-wide text-muted">
          Rooms to quote
        </span>
        <Chips
          size="sm"
          multiple
          ariaLabel="Rooms to quote"
          value={selectedRooms}
          onChange={(next) => patchBrief({ selectedRooms: next })}
          options={BRIEF_ROOMS}
        />

        {/* Per-room collapsible options cards */}
        <div className="space-y-2 pt-2">
          {selectedRooms.map((rk) => {
            const meta = BRIEF_ROOMS.find((b) => b.value === rk);
            if (!meta || rk === 'civil') return null;
            const opts = roomOptions[rk] || {};
            const setCount = countOptionsSet(opts);
            const isOpen = Boolean(openRoomCards[rk]);
            const draft = customDrafts[rk] || { name: '', qty: '1', unit: 'nos' };

            return (
              <div key={rk} className="border border-border rounded-[12px] bg-canvas/40 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenRoomCards((p) => ({ ...p, [rk]: !p[rk] }))}
                  className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-canvas cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    {isOpen ? <ChevronDown className="w-4 h-4 text-muted" /> : <ChevronRight className="w-4 h-4 text-muted" />}
                    <span className="text-[14px] font-medium text-ink">{meta.label} options</span>
                  </div>
                  <Badge variant={setCount > 0 ? 'brand' : 'neutral'}>
                    {setCount > 0 ? `${setCount} set` : 'Auto'}
                  </Badge>
                </button>

                {isOpen && (
                  <div className="px-4 pb-4 pt-2 border-t border-border space-y-3 bg-surface">
                    {rk === 'kitchen' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        <Select
                          label="Layout"
                          size="sm"
                          value={opts.layout || 'auto'}
                          onChange={(v) => patchRoomOpt(rk, { layout: v === 'auto' ? undefined : v })}
                          options={[
                            { value: 'auto', label: 'Auto (from plan)' },
                            { value: 'straight', label: 'Straight' },
                            { value: 'L', label: 'L-Shape' },
                            { value: 'U', label: 'U-Shape' },
                            { value: 'parallel', label: 'Parallel' },
                            { value: 'island', label: 'Island' },
                          ]}
                        />
                        <Select
                          label="Countertop stone"
                          size="sm"
                          value={opts.countertopStone || 'unknown'}
                          onChange={(v) => patchRoomOpt(rk, { countertopStone: v })}
                          options={[
                            { value: 'unknown', label: 'Not sure' },
                            { value: 'quartz', label: 'Quartz' },
                            { value: 'granite', label: 'Granite' },
                            { value: 'client', label: 'Client arranges' },
                          ]}
                        />
                        <div className="flex items-center gap-3 pt-4">
                          <Toggle
                            checked={opts.loft !== false}
                            onChange={(v) => patchRoomOpt(rk, { loft: v })}
                            label="Overhead loft"
                          />
                        </div>
                        <Stepper
                          label="Baskets"
                          value={opts.baskets ?? 2}
                          min={0}
                          max={4}
                          onChange={(n) => patchRoomOpt(rk, { baskets: n })}
                        />
                        <Stepper
                          label="Profile shutters"
                          value={opts.profileShutters ?? 2}
                          min={0}
                          max={6}
                          onChange={(n) => patchRoomOpt(rk, { profileShutters: n })}
                        />
                        <Stepper
                          label="Drawers"
                          value={opts.drawers ?? 5}
                          min={2}
                          max={12}
                          onChange={(n) => patchRoomOpt(rk, { drawers: n })}
                        />
                      </div>
                    )}

                    {['master', 'bedroom', 'kids'].includes(rk) && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        <Select
                          label="Wardrobe shape"
                          size="sm"
                          value={opts.layout || 'straight'}
                          onChange={(v) => patchRoomOpt(rk, { layout: v })}
                          options={[
                            { value: 'straight', label: 'Straight' },
                            { value: 'L', label: 'L-Shape (-2 ft corner)' },
                            { value: 'U', label: 'U-Shape' },
                          ]}
                        />
                        <Select
                          label="Wardrobe doors"
                          size="sm"
                          value={opts.wardrobeDoors || 'hinged'}
                          onChange={(v) => patchRoomOpt(rk, { wardrobeDoors: v })}
                          options={[
                            { value: 'hinged', label: 'Hinged' },
                            { value: 'sliding', label: 'Sliding' },
                          ]}
                        />
                        <Select
                          label="Bed size"
                          size="sm"
                          value={opts.bedSize || (rk === 'master' ? 'king' : 'queen')}
                          onChange={(v) => patchRoomOpt(rk, { bedSize: v })}
                          options={[
                            { value: 'king', label: 'King (6×6.5)' },
                            { value: 'queen', label: 'Queen (5×6.5)' },
                            { value: 'single', label: 'Single (3×6.5)' },
                          ]}
                        />
                        <Toggle
                          checked={opts.loft !== false}
                          onChange={(v) => patchRoomOpt(rk, { loft: v })}
                          label="Wardrobe loft"
                        />
                        <Toggle
                          checked={Boolean(opts.studyTable)}
                          onChange={(v) => patchRoomOpt(rk, { studyTable: v })}
                          label="Study table"
                        />
                        <Toggle
                          checked={Boolean(opts.dresser)}
                          onChange={(v) => patchRoomOpt(rk, { dresser: v })}
                          label="Dresser unit"
                        />
                      </div>
                    )}

                    {/* Custom items mini-builder for every room */}
                    <div className="space-y-2 border-t border-border pt-2.5">
                      <span className="text-[12px] font-medium text-muted">Custom items for {meta.label}</span>
                      {(opts.customItems || []).map((ci) => (
                        <div key={ci.id} className="flex items-center justify-between gap-2 text-[13px] bg-canvas px-2.5 py-1.5 rounded-[8px]">
                          <span>{ci.name} ({ci.qty} {ci.unit})</span>
                          <button
                            type="button"
                            onClick={() =>
                              patchRoomOpt(rk, {
                                customItems: (opts.customItems || []).filter((x) => x.id !== ci.id),
                              })
                            }
                            className="text-muted hover:text-danger cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={draft.name}
                          onChange={(e) =>
                            setCustomDrafts((p) => ({ ...p, [rk]: { ...draft, name: e.target.value } }))
                          }
                          placeholder="Custom item name"
                          className="flex-1 min-w-[160px] h-9 px-2.5 bg-surface border border-border rounded-input text-[13px]"
                        />
                        <input
                          type="text"
                          value={draft.qty}
                          onChange={(e) =>
                            setCustomDrafts((p) => ({ ...p, [rk]: { ...draft, qty: e.target.value } }))
                          }
                          placeholder="Qty / size"
                          className="w-24 h-9 px-2.5 bg-surface border border-border rounded-input text-[13px]"
                        />
                        <Select
                          size="sm"
                          value={draft.unit}
                          onChange={(unit) => setCustomDrafts((p) => ({ ...p, [rk]: { ...draft, unit } }))}
                          options={['nos', 'sqft', 'rft', 'lumpsum']}
                          className="w-24"
                        />
                        <Button size="sm" variant="secondary" onClick={() => handleAddCustomItem(rk)}>
                          <Plus className="w-3.5 h-3.5" /> Add
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Client Notes + Speech Mic + AI Extract Preview */}
      <div className="space-y-2 border-t border-border pt-4">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="pl-notes" className="text-[12px] font-semibold uppercase tracking-wide text-muted">
            Client notes / WhatsApp requirements
          </label>
          <div className="flex items-center gap-2">
            {speechSupported && (
              <Button size="sm" variant={listening ? 'danger' : 'secondary'} onClick={handleToggleMic}>
                {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                {listening ? 'Stop Mic' : 'Mic'}
              </Button>
            )}
            <Button
              size="sm"
              variant="secondary"
              loading={extracting}
              disabled={!String(brief.notes || '').trim()}
              onClick={handleExtractNotes}
            >
              <Sparkles className="w-3.5 h-3.5" /> Fill the brief from my notes
            </Button>
          </div>
        </div>
        <textarea
          id="pl-notes"
          rows={3}
          value={brief.notes || ''}
          onChange={(e) => patchBrief({ notes: e.target.value })}
          placeholder="Paste WhatsApp message or dictate notes, e.g. '3BHK resale flat, Hafele hardware, L-shape kitchen with quartz countertop, sliding wardrobe in master bedroom'"
          className="w-full p-3 bg-surface border border-border rounded-input text-[14px] focus:outline-none focus:ring-2 focus:ring-brand"
        />
      </div>

      {/* AI Brief Preview Modal (never auto-applied!) */}
      <Modal
        open={Boolean(extractModal)}
        onClose={() => setExtractModal(null)}
        title="Review extracted brief suggestions"
        description="Tick the suggestions you want to apply. Nothing changes until you click Accept."
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setExtractModal(null)}>Discard</Button>
            <Button variant="primary" onClick={applyExtractedSuggestions}>Accept selected</Button>
          </>
        }
      >
        <div className="space-y-2.5">
          {(extractModal || []).map((s, idx) => (
            <label key={idx} className="flex items-start gap-2.5 p-3 bg-canvas border border-border rounded-[10px] cursor-pointer">
              <input
                type="checkbox"
                checked={s.checked}
                onChange={(e) =>
                  setExtractModal(
                    extractModal.map((x, i) => (i === idx ? { ...x, checked: e.target.checked } : x))
                  )
                }
                className="w-4 h-4 mt-0.5 accent-brand"
              />
              <div className="min-w-0 text-[13px]">
                <div className="font-semibold text-ink">
                  {s.label}: <span className="text-brand">{String(s.value)}</span>
                </div>
                {s.evidence && (
                  <div className="text-[12px] text-muted italic mt-0.5">&ldquo;{s.evidence}&rdquo;</div>
                )}
              </div>
            </label>
          ))}
        </div>
      </Modal>
    </section>
  );
}

export default BriefCard;
