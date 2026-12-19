// src/pages/UiGalleryPage.jsx
import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  Trash2,
  Copy,
  SlidersHorizontal,
  ArrowLeft,
  Ruler,
  FolderOpen,
} from 'lucide-react';
import { Button } from '../ui/Button.jsx';
import { IconButton } from '../ui/IconButton.jsx';
import { MeasureInput } from '../ui/MeasureInput.jsx';
import { Stepper } from '../ui/Stepper.jsx';
import { Select } from '../ui/Select.jsx';
import { Chips } from '../ui/Chips.jsx';
import { Segmented } from '../ui/Segmented.jsx';
import { Tabs } from '../ui/Tabs.jsx';
import { Modal } from '../ui/Modal.jsx';
import { ConfirmDialog } from '../ui/ConfirmDialog.jsx';
import { Popover } from '../ui/Popover.jsx';
import { BottomSheet } from '../ui/BottomSheet.jsx';
import { Badge } from '../ui/Badge.jsx';
import { Skeleton, SkeletonText, SkeletonCard } from '../ui/Skeleton.jsx';
import { EmptyState } from '../ui/EmptyState.jsx';
import { KebabMenu } from '../ui/KebabMenu.jsx';
import { Toggle } from '../ui/Toggle.jsx';
import {
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeaderCell,
  TableCell,
} from '../ui/Table.jsx';
import { toast } from '../store/toastStore.js';
import { formatLength } from '../core/measure.js';

function Section({ title, subtitle, children }) {
  return (
    <section className="bg-surface border border-border rounded-card p-5 space-y-4">
      <div>
        <h2 className="text-[16px] font-semibold text-ink">{title}</h2>
        {subtitle && <p className="text-[13px] text-muted mt-0.5">{subtitle}</p>}
      </div>
      {children}
    </section>
  );
}

export function UiGalleryPage() {
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [loadingClicks, setLoadingClicks] = useState(0);

  const [lengthFt, setLengthFt] = useState(10.5);
  const [unitMode, setUnitMode] = useState('ftin');
  const [verified, setVerified] = useState(false);

  const [stepCount, setStepCount] = useState(3);
  const [selectVal, setSelectVal] = useState('hafele');
  const [singleChip, setSingleChip] = useState('balanced');
  const [multiChips, setMultiChips] = useState(['kitchen', 'master']);
  const [segView, setSegView] = useState('elevation');
  const [tabVal, setTabVal] = useState('selected');
  const [toggleOn, setToggleOn] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [lastAction, setLastAction] = useState('None yet');

  const [openPop, setOpenPop] = useState(null);
  const popTL = useRef(null);
  const popTR = useRef(null);
  const popBL = useRef(null);
  const popBR = useRef(null);

  const triggerLoading = () => {
    setLoadingClicks((c) => c + 1);
    setLoadingDemo(true);
    setTimeout(() => setLoadingDemo(false), 1800);
  };

  return (
    <div className="min-h-screen bg-canvas text-ink pb-24">
      <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              to="/projects"
              className="inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-ink mb-1"
            >
              <ArrowLeft className="w-4 h-4" /> Back to Projects
            </Link>
            <h1 className="text-[28px] font-semibold leading-tight">FormaQuote v2 UI Kit</h1>
            <p className="text-[14px] text-muted">
              Calm design system gallery — every component, every state. Last action:{' '}
              <span className="font-medium text-ink">{lastAction}</span>
            </p>
          </div>
          <Badge variant="brand">Stage S0 Gallery (#/ui)</Badge>
        </div>

        {/* MeasureInput */}
        <Section
          title="MeasureInput (Universal Length Input)"
          subtitle="Try typing 10'6 + 8' - 2' (commits 16'-6&quot;), 3200mm, abc (red error), Arrow Up/Down (+3&quot;), Shift+Arrow (+1'), Alt+Arrow (+1&quot;)."
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Segmented
              ariaLabel="Display unit"
              value={unitMode}
              onChange={setUnitMode}
              options={[
                { value: 'ftin', label: "Feet-Inch (10'-6\")" },
                { value: 'dec', label: 'Decimal (10.5 ft)' },
                { value: 'mm', label: 'Metric (3200 mm)' },
              ]}
            />
            <span className="text-[13px] text-muted tabular-nums">
              Stored decimal ft: <strong className="text-ink">{lengthFt}</strong> (
              {formatLength(lengthFt, unitMode)})
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <MeasureInput
              label="Cabinet / Wall Width"
              value={lengthFt}
              onChange={(v) => {
                setLengthFt(v);
                setLastAction('Width changed to ' + formatLength(v, unitMode));
              }}
              mode={unitMode}
              min={1.25}
              max={15}
              presets={[1.25, 1.5, 2, 2.5, 3]}
              provenance={{ src: 'estimated', verified }}
              onToggleVerified={(next) => {
                setVerified(next);
                setLastAction(next ? 'Marked verified' : 'Marked unverified');
              }}
            />
            <MeasureInput
              label="Disabled MeasureInput"
              value={7}
              mode={unitMode}
              disabled
            />
          </div>
        </Section>

        {/* Buttons & IconButtons */}
        <Section
          title="Buttons & IconButtons"
          subtitle="Hover, focus-visible ring, disabled, and loading states. Loading ignores repeat clicks."
        >
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary" onClick={() => setLastAction('Primary clicked')}>
              <Plus className="w-4 h-4" /> Primary (md)
            </Button>
            <Button variant="secondary" onClick={() => setLastAction('Secondary clicked')}>
              Secondary (md)
            </Button>
            <Button variant="ghost" onClick={() => setLastAction('Ghost clicked')}>
              Ghost (md)
            </Button>
            <Button variant="danger" onClick={() => setLastAction('Danger clicked')}>
              <Trash2 className="w-4 h-4" /> Danger (md)
            </Button>
            <Button variant="primary" size="lg" onClick={() => setLastAction('Large clicked')}>
              Primary (lg)
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setLastAction('Small clicked')}>
              Table (sm)
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button variant="primary" disabled>
              Disabled primary
            </Button>
            <Button variant="secondary" disabled>
              Disabled secondary
            </Button>
            <Button variant="primary" loading={loadingDemo} onClick={triggerLoading}>
              {loadingDemo ? 'Saving…' : `Test Loading (clicks: ${loadingClicks})`}
            </Button>
            <IconButton
              aria-label="Duplicate module"
              variant="secondary"
              onClick={() => setLastAction('IconButton duplicate')}
            >
              <Copy className="w-4 h-4" />
            </IconButton>
            <IconButton
              aria-label="Filter options"
              variant="ghost"
              onClick={() => setLastAction('IconButton filter')}
            >
              <SlidersHorizontal className="w-4 h-4" />
            </IconButton>
            <IconButton aria-label="Delete item" variant="danger" disabled>
              <Trash2 className="w-4 h-4" />
            </IconButton>
          </div>
        </Section>

        {/* Overlays: Modal, ConfirmDialog, Toast, BottomSheet, KebabMenu */}
        <Section
          title="Overlays, Toasts, BottomSheet & KebabMenu"
          subtitle="All dialogs close on Esc, backdrop click, and Cancel. Toast supports Undo."
        >
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="secondary" onClick={() => setModalOpen(true)}>
              Open Modal
            </Button>
            <Button variant="danger" onClick={() => setConfirmOpen(true)}>
              Open ConfirmDialog
            </Button>
            <Button
              variant="secondary"
              onClick={() =>
                toast.success('Module cleared to free space', {
                  actionLabel: 'Undo',
                  onAction: () => setLastAction('Toast Undo executed'),
                })
              }
            >
              Show Toast with Undo
            </Button>
            <Button variant="secondary" onClick={() => setSheetOpen(true)}>
              Open BottomSheet
            </Button>
            <KebabMenu
              label="Sample row actions"
              items={[
                { label: 'Duplicate', icon: <Copy className="w-4 h-4" />, shortcut: 'Ctrl+D', onClick: () => setLastAction('Kebab Duplicate') },
                { label: 'Measure', icon: <Ruler className="w-4 h-4" />, onClick: () => setLastAction('Kebab Measure') },
                { divider: true },
                { label: 'Delete', icon: <Trash2 className="w-4 h-4" />, danger: true, onClick: () => setLastAction('Kebab Delete') },
              ]}
            />
          </div>
        </Section>

        {/* Edge-flipping Popovers */}
        <Section
          title="Anchored Popover (Edge-Flip Test)"
          subtitle="Click any edge trigger below; the 320px Popover flips side automatically to stay fully inside the viewport."
        >
          <div className="grid grid-cols-2 gap-4">
            <div className="flex justify-start">
              <Button ref={popTL} variant="secondary" onClick={() => setOpenPop(openPop === 'tl' ? null : 'tl')}>
                Top-Left Trigger
              </Button>
            </div>
            <div className="flex justify-end">
              <Button ref={popTR} variant="secondary" onClick={() => setOpenPop(openPop === 'tr' ? null : 'tr')}>
                Top-Right Trigger
              </Button>
            </div>
            <div className="flex justify-start">
              <Button ref={popBL} variant="secondary" onClick={() => setOpenPop(openPop === 'bl' ? null : 'bl')}>
                Bottom-Left Trigger
              </Button>
            </div>
            <div className="flex justify-end">
              <Button ref={popBR} variant="secondary" onClick={() => setOpenPop(openPop === 'br' ? null : 'br')}>
                Bottom-Right Trigger
              </Button>
            </div>
          </div>

          <Popover
            open={openPop === 'tl'}
            onClose={() => setOpenPop(null)}
            anchorRef={popTL}
            preferredSide="left"
          >
            <div className="p-4 space-y-2">
              <h3 className="font-semibold text-[14px]">Top-Left Popover</h3>
              <p className="text-[13px] text-muted">Requested left, flipped right to stay on screen.</p>
              <Button size="sm" variant="primary" onClick={() => setOpenPop(null)}>Close</Button>
            </div>
          </Popover>
          <Popover
            open={openPop === 'tr'}
            onClose={() => setOpenPop(null)}
            anchorRef={popTR}
            preferredSide="right"
          >
            <div className="p-4 space-y-2">
              <h3 className="font-semibold text-[14px]">Top-Right Popover</h3>
              <p className="text-[13px] text-muted">Requested right, flipped left to stay on screen.</p>
              <Button size="sm" variant="primary" onClick={() => setOpenPop(null)}>Close</Button>
            </div>
          </Popover>
          <Popover
            open={openPop === 'bl'}
            onClose={() => setOpenPop(null)}
            anchorRef={popBL}
            preferredSide="bottom"
          >
            <div className="p-4 space-y-2">
              <h3 className="font-semibold text-[14px]">Bottom-Left Popover</h3>
              <p className="text-[13px] text-muted">Stays clamped cleanly inside viewport edges.</p>
              <Button size="sm" variant="primary" onClick={() => setOpenPop(null)}>Close</Button>
            </div>
          </Popover>
          <Popover
            open={openPop === 'br'}
            onClose={() => setOpenPop(null)}
            anchorRef={popBR}
            preferredSide="right"
          >
            <div className="p-4 space-y-2">
              <h3 className="font-semibold text-[14px]">Bottom-Right Popover</h3>
              <p className="text-[13px] text-muted">Flips left and clamps vertically inside viewport.</p>
              <Button size="sm" variant="primary" onClick={() => setOpenPop(null)}>Close</Button>
            </div>
          </Popover>
        </Section>

        {/* Controls: Stepper, Select, Chips, Segmented, Tabs, Toggle, Badges */}
        <Section title="Form Controls, Navigation & Status">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-3">
              <Stepper label="Drawers" value={stepCount} onChange={setStepCount} min={1} max={4} />
              <Select
                label="Hardware brand"
                value={selectVal}
                onChange={setSelectVal}
                options={[
                  { value: 'hafele', label: 'Hafele Soft-Close' },
                  { value: 'hettich', label: 'Hettich' },
                  { value: 'sleek', label: 'Sleek' },
                  { value: 'ebco', label: 'Ebco' },
                ]}
              />
              <Toggle
                checked={toggleOn}
                onChange={setToggleOn}
                label="Include GST (18%)"
                description="Applied on taxable amount after discount"
              />
            </div>

            <div className="space-y-3">
              <div>
                <span className="block text-[12px] font-medium text-muted mb-1.5">Single-select Chips</span>
                <Chips
                  ariaLabel="Design style"
                  value={singleChip}
                  onChange={setSingleChip}
                  options={[
                    { value: 'budget', label: 'Budget' },
                    { value: 'balanced', label: 'Balanced' },
                    { value: 'premium', label: 'Premium' },
                  ]}
                />
              </div>
              <div>
                <span className="block text-[12px] font-medium text-muted mb-1.5">Multi-select Chips</span>
                <Chips
                  ariaLabel="Rooms to quote"
                  multiple
                  value={multiChips}
                  onChange={setMultiChips}
                  options={[
                    { value: 'kitchen', label: 'Kitchen', count: 1 },
                    { value: 'master', label: 'Master Bedroom', count: 1 },
                    { value: 'living', label: 'Living / TV' },
                    { value: 'foyer', label: 'Foyer' },
                  ]}
                />
              </div>
              <div>
                <span className="block text-[12px] font-medium text-muted mb-1.5">Segmented Control</span>
                <Segmented
                  ariaLabel="Studio view"
                  value={segView}
                  onChange={setSegView}
                  options={[
                    { value: 'elevation', label: 'Elevation' },
                    { value: 'plan', label: 'Plan' },
                    { value: '3d', label: '3D' },
                  ]}
                />
              </div>
            </div>
          </div>

          <div className="pt-2">
            <Tabs
              ariaLabel="Inspector tabs"
              value={tabVal}
              onChange={setTabVal}
              items={[
                { value: 'selected', label: 'Selected' },
                { value: 'add', label: 'Add', badge: 14 },
                { value: 'room', label: 'Room' },
              ]}
            />
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <Badge variant="neutral">Manual</Badge>
            <Badge variant="brand">Design</Badge>
            <Badge variant="success" dot>Verified</Badge>
            <Badge variant="warning" dot>Estimated</Badge>
            <Badge variant="danger">Row 3&quot; too long</Badge>
            <Badge variant="info">v2</Badge>
          </div>
        </Section>

        {/* Table, Skeleton, EmptyState */}
        <Section title="Table, Skeleton & EmptyState">
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>Item</TableHeaderCell>
                <TableHeaderCell>Size</TableHeaderCell>
                <TableHeaderCell align="right">Qty</TableHeaderCell>
                <TableHeaderCell align="right">Rate</TableHeaderCell>
                <TableHeaderCell align="right">Amount</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              <TableRow interactive>
                <TableCell>Front shutter, high gloss laminate</TableCell>
                <TableCell numeric>15.5*2.5</TableCell>
                <TableCell align="right" numeric>38.75 sqft</TableCell>
                <TableCell align="right" numeric>₹850</TableCell>
                <TableCell align="right" numeric className="font-medium">₹32,938</TableCell>
              </TableRow>
              <TableRow interactive>
                <TableCell>Matrixbox Premium Soft Close (Hafele)</TableCell>
                <TableCell numeric>—</TableCell>
                <TableCell align="right" numeric>5 nos</TableCell>
                <TableCell align="right" numeric>₹7,700</TableCell>
                <TableCell align="right" numeric className="font-medium">₹38,500</TableCell>
              </TableRow>
            </TableBody>
          </Table>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <SkeletonCard />
            <EmptyState
              icon={<FolderOpen className="w-6 h-6" />}
              title="No quotations yet"
              description="Start from a floor plan or create a blank project to build your first estimate."
              actionLabel="New project"
              onAction={() => setLastAction('EmptyState action clicked')}
            />
          </div>
          <div className="pt-1">
            <SkeletonText lines={2} />
          </div>
        </Section>
      </div>

      {/* Overlays */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Sample Modal"
        description="Press Escape, click outside, or press Cancel to close."
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setModalOpen(false);
                setLastAction('Modal saved');
              }}
            >
              Done
            </Button>
          </>
        }
      >
        <p className="text-[14px] text-ink">
          Calm modal content with generous padding and one primary action.
        </p>
      </Modal>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          setLastAction('Confirmed deletion');
          toast.info('Item deleted', {
            actionLabel: 'Undo',
            onAction: () => setLastAction('Deletion undone'),
          });
        }}
        title="Delete room?"
        message="This removes the room and its lines from the quotation. You can undo right after."
        confirmLabel="Delete"
        danger
      />

      <BottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Base drawer unit (Drawer wala cabinet)"
      >
        <div className="space-y-4">
          <MeasureInput
            label="Width"
            value={lengthFt}
            onChange={setLengthFt}
            mode={unitMode}
            presets={[1.25, 1.5, 2, 2.5, 3]}
          />
          <Stepper label="Drawers" value={stepCount} onChange={setStepCount} min={1} max={4} />
          <div className="flex justify-end">
            <Button variant="primary" onClick={() => setSheetOpen(false)}>
              Done
            </Button>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}

export default UiGalleryPage;
