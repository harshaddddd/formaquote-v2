// src/design/Inspector.jsx — Right 340px Inspector with Selected | Add | Room tabs (§9.1).
import React, { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { isWoodworkRoom } from '../core/roomTypes.js';
import { computeTotals, formatINR } from '../core/money.js';
import { Tabs } from '../ui/Tabs.jsx';
import { Chips } from '../ui/Chips.jsx';
import { Segmented } from '../ui/Segmented.jsx';
import { Select } from '../ui/Select.jsx';
import { Button } from '../ui/Button.jsx';
import { Toggle } from '../ui/Toggle.jsx';
import { Stepper } from '../ui/Stepper.jsx';
import { MeasureInput } from '../ui/MeasureInput.jsx';
import { ConfirmDialog } from '../ui/ConfirmDialog.jsx';
import { MeasureCardContent } from './MeasureCard.jsx';
import { ModulePalette } from './ModulePalette.jsx';

const KITCHEN_SHAPES = [
  { value: 'straight', label: 'Straight' },
  { value: 'L', label: 'L-Shape' },
  { value: 'U', label: 'U-Shape' },
  { value: 'parallel', label: 'Parallel' },
  { value: 'island', label: 'Island' },
];

const WARDROBE_SHAPES = [
  { value: 'straight', label: 'Straight' },
  { value: 'L', label: 'L-Shape' },
  { value: 'U', label: 'U-Shape' },
];

export function Inspector({
  room,
  project,
  inspectorTab,
  onTabChange,
  selection,
  catalog,
  specOptions,
  tier,
  catalogMapping,
  mode,
  placingKind,
  onUpdateModule,
  onModuleAction,
  onUpdateWall,
  onUpdateRoomDims,
  onSelectOpening,
  onJumpToQuoteLine,
  onAddPaletteModule,
  onStartPlace,
  onChangeLayout,
  onChangeStyle,
  onChangeRoomOptions,
  onRegenerateDesign,
  onChangeSpec,
}) {
  const [confirmRegen, setConfirmRegen] = useState(false);

  if (!room) return null;

  const woodwork = isWoodworkRoom(room.type);
  const shapes = room.type === 'kitchen' || room.type === 'utility' ? KITCHEN_SHAPES : WARDROBE_SHAPES;
  const roomTotals = computeTotals({ rooms: [room], adjustments: {} });
  const unpricedCount = (room.items || []).filter(
    (it) => !it.isFreeGift && !it.isOptional && it.includeInTotal !== false && (Number(it.rate) || 0) <= 0
  ).length;

  const triggerRegenerate = () => {
    if (room.options?.hasManualEdits) {
      setConfirmRegen(true);
    } else {
      onRegenerateDesign();
    }
  };

  return (
    <aside
      aria-label="Design inspector"
      className="hidden lg:flex lg:flex-col w-[340px] shrink-0 bg-surface border-l border-border overflow-hidden"
    >
      <Tabs
        ariaLabel="Inspector tabs"
        value={inspectorTab}
        onChange={onTabChange}
        items={[
          { value: 'selected', label: 'Selected' },
          { value: 'add', label: 'Add' },
          { value: 'room', label: 'Room' },
        ]}
        className="px-2"
      />

      <div className="flex-1 overflow-y-auto p-4">
        {inspectorTab === 'selected' && (
          <MeasureCardContent
            room={room}
            selection={selection}
            catalog={catalog}
            specOptions={specOptions}
            tier={tier}
            catalogMapping={catalogMapping}
            mode={mode}
            onUpdateModule={onUpdateModule}
            onModuleAction={onModuleAction}
            onUpdateWall={onUpdateWall}
            onUpdateRoomDims={onUpdateRoomDims}
            onSelectOpening={onSelectOpening}
            onJumpToQuoteLine={onJumpToQuoteLine}
          />
        )}

        {inspectorTab === 'add' && (
          <ModulePalette
            roomType={room.type}
            mode={mode}
            placingKind={placingKind}
            onClickModule={onAddPaletteModule}
            onStartPlace={onStartPlace}
          />
        )}

        {inspectorTab === 'room' && (
          <div className="space-y-5">
            {/* Dimensions */}
            <div className="space-y-2.5">
              <div className="text-[12px] font-semibold uppercase tracking-wide text-muted">
                Room dimensions
              </div>
              <div className="grid grid-cols-2 gap-2">
                <MeasureInput
                  label="Width"
                  size="sm"
                  mode={mode}
                  value={room.widthFt?.v || 10}
                  showSteppers={false}
                  provenance={room.widthFt}
                  onChange={(v) => onUpdateRoomDims({ widthFt: v })}
                />
                <MeasureInput
                  label="Length"
                  size="sm"
                  mode={mode}
                  value={room.lengthFt?.v || 12}
                  showSteppers={false}
                  provenance={room.lengthFt}
                  onChange={(v) => onUpdateRoomDims({ lengthFt: v })}
                />
              </div>
              <MeasureInput
                label="Ceiling height"
                size="sm"
                mode={mode}
                value={room.ceilingFt?.v || 10}
                showSteppers={false}
                provenance={room.ceilingFt}
                onChange={(v) => onUpdateRoomDims({ ceilingFt: v })}
              />
            </div>

            {/* Layout shape & Style Presets (§9.1) */}
            {room.type !== 'civil' && room.type !== 'gifts' && (
              <div className="space-y-3 border-t border-border pt-4">
                <div className="space-y-1.5">
                  <span className="block text-[12px] font-semibold uppercase tracking-wide text-muted">
                    Layout shape
                  </span>
                  <Chips
                    size="sm"
                    ariaLabel="Layout shape"
                    value={room.layout || 'straight'}
                    onChange={onChangeLayout}
                    options={shapes}
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="block text-[12px] font-semibold uppercase tracking-wide text-muted">
                    Style preset
                  </span>
                  <Segmented
                    size="sm"
                    ariaLabel="Design style"
                    value={room.style || 'balanced'}
                    onChange={onChangeStyle}
                    options={[
                      { value: 'budget', label: 'Budget' },
                      { value: 'balanced', label: 'Balanced' },
                      { value: 'premium', label: 'Premium' },
                    ]}
                  />
                </div>

                <Button variant="primary" className="w-full" onClick={triggerRegenerate}>
                  <RefreshCw className="w-4 h-4" /> Regenerate design
                </Button>
              </div>
            )}

            {/* Room-specific Quick Options (§7.2, §7.3, S6) */}
            {['master', 'bedroom', 'kids', 'guest'].includes(room.type) && onChangeRoomOptions && (
              <div className="space-y-2.5 border-t border-border pt-4">
                <div className="text-[12px] font-semibold uppercase tracking-wide text-muted">
                  Bedroom options
                </div>
                <Segmented
                  size="sm"
                  ariaLabel="Wardrobe doors"
                  value={room.options?.wardrobeDoors || 'hinged'}
                  onChange={(v) => onChangeRoomOptions({ wardrobeDoors: v })}
                  options={[
                    { value: 'hinged', label: 'Hinged' },
                    { value: 'sliding', label: 'Sliding' },
                  ]}
                />
                <MeasureInput
                  label="Wardrobe width (0 = Auto)"
                  size="sm"
                  mode={mode}
                  value={room.options?.wardrobeWidth || 0}
                  showSteppers={false}
                  onChange={(v) => onChangeRoomOptions({ wardrobeWidth: v })}
                />
                <Toggle
                  checked={room.options?.loft !== false}
                  onChange={(v) => onChangeRoomOptions({ loft: v })}
                  label="Wardrobe loft"
                />
                <Segmented
                  size="sm"
                  ariaLabel="Bed size"
                  value={room.options?.bedSize || (room.type === 'master' ? 'king' : 'queen')}
                  onChange={(v) => onChangeRoomOptions({ bedSize: v })}
                  options={[
                    { value: 'king', label: 'King' },
                    { value: 'queen', label: 'Queen' },
                    { value: 'single', label: 'Single' },
                  ]}
                />
                <div className="flex items-center justify-between gap-2">
                  <Toggle
                    checked={room.options?.headboard !== false}
                    onChange={(v) => onChangeRoomOptions({ headboard: v })}
                    label="Headboard"
                  />
                  <Stepper
                    label="Side tables"
                    value={room.options?.sideTables ?? (room.options?.bedSize === 'single' ? 1 : 2)}
                    min={0}
                    max={2}
                    onChange={(n) => onChangeRoomOptions({ sideTables: n })}
                  />
                </div>
              </div>
            )}

            {room.type === 'foyer' && onChangeRoomOptions && (
              <div className="space-y-2 border-t border-border pt-4">
                <div className="text-[12px] font-semibold uppercase tracking-wide text-muted">
                  Foyer shoe rack
                </div>
                <Chips
                  size="sm"
                  ariaLabel="Shoe rack width"
                  value={room.options?.shoeWidth || 2.5}
                  onChange={(v) => onChangeRoomOptions({ shoeWidth: v })}
                  options={[
                    { value: 2.5, label: "2'-6\" (Cabinet)" },
                    { value: 4, label: "4' (Cabinet + Bench + Mirror)" },
                    { value: 5, label: "5' (Wide)" },
                  ]}
                />
              </div>
            )}

            {room.type === 'living' && onChangeRoomOptions && (
              <div className="space-y-2 border-t border-border pt-4">
                <div className="text-[12px] font-semibold uppercase tracking-wide text-muted">
                  Living options
                </div>
                <Toggle
                  checked={Boolean(room.options?.sofaPaneling)}
                  onChange={(v) => onChangeRoomOptions({ sofaPaneling: v })}
                  label="Sofa back paneling"
                />
                <Toggle
                  checked={Boolean(room.options?.windowSeating)}
                  onChange={(v) => onChangeRoomOptions({ windowSeating: v })}
                  label="Window seating"
                />
              </div>
            )}

            {room.type === 'dining' && onChangeRoomOptions && (
              <div className="space-y-2 border-t border-border pt-4">
                <Toggle
                  checked={Boolean(room.options?.breakfastCounter)}
                  onChange={(v) => onChangeRoomOptions({ breakfastCounter: v })}
                  label="Breakfast counter"
                />
              </div>
            )}

            {/* Woodwork Material Specs */}
            {woodwork && (
              <div className="space-y-2.5 border-t border-border pt-4">
                <div className="text-[12px] font-semibold uppercase tracking-wide text-muted">
                  Finishes &amp; hardware
                </div>
                {['carcass', 'shutter', 'handles', 'hardware'].map((key) => {
                  const opts = (specOptions?.[key] || []).map((o) => ({
                    value: o.label,
                    label: o.label,
                  }));
                  return (
                    <Select
                      key={key}
                      label={key.charAt(0).toUpperCase() + key.slice(1)}
                      size="sm"
                      value={room.spec?.[key] || ''}
                      onChange={(val) => onChangeSpec(key, val)}
                      options={opts}
                    />
                  );
                })}
              </div>
            )}

            {/* Honest Live Estimate */}
            <div className="border-t border-border pt-4 space-y-1 tabular-nums">
              <div className="text-[12px] font-semibold uppercase tracking-wide text-muted">
                Room estimate
              </div>
              <div className="text-[20px] font-semibold text-brand">
                {roomTotals.subtotal > 0 ? `₹${formatINR(roomTotals.subtotal)}` : 'Add price in Quote'}
              </div>
              {unpricedCount > 0 && (
                <div className="text-[12px] text-warning font-medium">
                  {unpricedCount} line{unpricedCount === 1 ? '' : 's'} need a price
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmRegen}
        onClose={() => setConfirmRegen(false)}
        onConfirm={() => {
          setConfirmRegen(false);
          onRegenerateDesign();
        }}
        title="Regenerate room design?"
        message="You have manual edits in this room. Regenerating will replace the current modules with a fresh auto-layout."
        confirmLabel="Regenerate"
      />
    </aside>
  );
}

export default Inspector;
