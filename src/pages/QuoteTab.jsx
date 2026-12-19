// src/pages/QuoteTab.jsx — Live Quotation Tab (rooms grouped in 5 categories, material strip, lines table, bulk bar, sticky totals) (§10).
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import {
  Plus,
  Ruler,
  X,
  ArrowLeft,
  ArrowRight,
  Copy,
  Trash2,
  Pencil,
  Gift,
  Layers,
  Tag,
  SlidersHorizontal,
} from 'lucide-react';
import {
  useProjectStore,
  computeSpecAdjustPct,
  renderSpecTemplate,
} from '../store/projectStore.js';
import { useAppStore } from '../store/appStore.js';
import { useStudioStore } from '../store/studioStore.js';
import { toast } from '../store/toastStore.js';
import { groupRoomsByCategory, isWoodworkRoom } from '../core/roomTypes.js';
import { computeTotals, formatINR, roundRupee } from '../core/money.js';
import { generateDesignForRoom } from '../design/designActions.js';
import { syncDesignLines } from '../core/billingBridge.js';
import { Button } from '../ui/Button.jsx';
import { Badge } from '../ui/Badge.jsx';
import { Select } from '../ui/Select.jsx';
import { Modal } from '../ui/Modal.jsx';
import { ConfirmDialog } from '../ui/ConfirmDialog.jsx';
import { KebabMenu } from '../ui/KebabMenu.jsx';
import { Chips } from '../ui/Chips.jsx';
import { AddRoomModal } from '../components/AddRoomModal.jsx';
import { CatalogQuickSearch } from '../components/CatalogQuickSearch.jsx';
import { QuoteLineRow } from '../components/QuoteLineRow.jsx';

const CORE_SPECS = [
  { key: 'carcass', label: 'Carcass' },
  { key: 'shutter', label: 'Shutter' },
  { key: 'handles', label: 'Handles' },
  { key: 'hardware', label: 'Hardware' },
];
const OPTIONAL_SPECS = [
  { key: 'countertop', label: 'Countertop' },
  { key: 'backsplash', label: 'Backsplash' },
  { key: 'lighting', label: 'Lighting' },
];

export function QuoteTab({ onOpenAdjustments }) {
  const navigate = useNavigate();
  const project = useProjectStore((s) => s.project);
  const activeRoomId = useProjectStore((s) => s.activeRoomId);
  const setActiveRoomId = useProjectStore((s) => s.setActiveRoomId);
  const addRoom = useProjectStore((s) => s.addRoom);
  const updateRoom = useProjectStore((s) => s.updateRoom);
  const moveRoom = useProjectStore((s) => s.moveRoom);
  const duplicateRoom = useProjectStore((s) => s.duplicateRoom);
  const deleteRoom = useProjectStore((s) => s.deleteRoom);
  const restoreRoom = useProjectStore((s) => s.restoreRoom);
  const setRoomSpec = useProjectStore((s) => s.setRoomSpec);
  const addLine = useProjectStore((s) => s.addLine);
  const updateLine = useProjectStore((s) => s.updateLine);
  const deleteLines = useProjectStore((s) => s.deleteLines);
  const duplicateLine = useProjectStore((s) => s.duplicateLine);
  const reorderLines = useProjectStore((s) => s.reorderLines);
  const moveLinesToRoom = useProjectStore((s) => s.moveLinesToRoom);
  const copyLineToRooms = useProjectStore((s) => s.copyLineToRooms);
  const bulkToggleOptional = useProjectStore((s) => s.bulkToggleOptional);
  const bulkAdjustRatePct = useProjectStore((s) => s.bulkAdjustRatePct);
  const detachDesignLine = useProjectStore((s) => s.detachDesignLine);
  const mutate = useProjectStore((s) => s.mutate);

  const catalog = useAppStore((s) => s.catalog);
  const specOptions = useAppStore((s) => s.specOptions);
  const settings = useAppStore((s) => s.settings);

  const [addRoomOpen, setAddRoomOpen] = useState(false);
  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [focusLineId, setFocusLineId] = useState(null);
  const [dragIdx, setDragIdx] = useState(null);
  const [confirmDefaultAction, setConfirmDefaultAction] = useState(null); // { line, action: 'delete'|'optional' }

  // Room action modals (rename, lumpsum, room discount)
  const [roomPrompt, setRoomPrompt] = useState(null); // { mode: 'rename'|'lumpsum'|'discount', room, value }
  const [roomCtx, setRoomCtx] = useState(null); // { room, x, y }
  // Line modals (move, copy to rooms, detach)
  const [moveModal, setMoveModal] = useState(null); // { lineIds, targetRoomId }
  const [copyModal, setCopyModal] = useState(null); // { lineId, targetRoomIds }
  const [detachTarget, setDetachTarget] = useState(null); // lineId
  // Bulk adjust %
  const [bulkPct, setBulkPct] = useState('10');

  // Inline Discount % in sticky totals bar (kept as string while typing without losing focus)
  const discountFocused = useRef(false);
  const [discountInput, setDiscountInput] = useState(
    String(project?.adjustments?.discountValue ?? 0)
  );

  useEffect(() => {
    if (!discountFocused.current) {
      setDiscountInput(String(project?.adjustments?.discountValue ?? 0));
    }
  }, [project?.adjustments?.discountValue]);

  // Clear row selection on room change
  useEffect(() => {
    setSelectedIds([]);
  }, [activeRoomId]);

  useEffect(() => {
    if (!roomCtx) return;
    const close = () => setRoomCtx(null);
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    window.addEventListener('mousedown', close);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', close);
      window.removeEventListener('keydown', onKey);
    };
  }, [roomCtx]);

  const rooms = project?.rooms || [];
  const activeRoom = rooms.find((r) => r.id === activeRoomId) || rooms[0] || null;
  const groupedRooms = useMemo(() => groupRoomsByCategory(rooms), [rooms]);
  const totals = useMemo(() => (project ? computeTotals(project) : null), [project]);
  const roomTotalsMap = useMemo(
    () => new Map((totals?.rooms || []).map((r) => [r.id, r])),
    [totals]
  );
  const catalogById = useMemo(() => new Map(catalog.map((c) => [c.id, c])), [catalog]);

  if (!project || !activeRoom || !totals) return null;

  const isWoodwork = isWoodworkRoom(activeRoom.type);
  const activeOptionalSpecs = OPTIONAL_SPECS.filter(
    (s) => activeRoom.spec && activeRoom.spec[s.key] !== undefined
  );
  const addableOptionalSpecs = OPTIONAL_SPECS.filter(
    (s) => !activeRoom.spec || activeRoom.spec[s.key] === undefined
  );
  const activeRoomSummary = roomTotalsMap.get(activeRoom.id) || { total: 0, optional: 0 };

  const handleSelectCatalogItem = (catItem) => {
    const spec = isWoodwork ? activeRoom.spec || {} : {};
    const adjPct = isWoodwork ? computeSpecAdjustPct(spec, specOptions) : 0;
    const baseRate = Number(catItem.rate) || 0;
    const rate = baseRate > 0 ? roundRupee(baseRate * (1 + adjPct / 100)) : 0;
    const desc = renderSpecTemplate(catItem.description || '', spec);
    const added = addLine(activeRoom.id, {
      title: catItem.title,
      description: desc,
      unit: catItem.unit || 'sqft',
      dims: { length: catItem.unit === 'sqft' || catItem.unit === 'rft' ? 0 : 0, height: 1, depth: 0 },
      nos: 1,
      rate,
      baseRate,
      specAdjustPct: adjPct,
      costRate: Number(catItem.costRate) || 0,
      catalogId: catItem.id,
      isOptional: Boolean(catItem.optionalByDefault),
      isFreeGift: Boolean(activeRoom.isFreeGift),
      status: 'client',
    });
    setFocusLineId(added.id);
  };

  const handleAddBlank = (insertAfterId = null) => {
    const added = addLine(
      activeRoom.id,
      {
        title: '',
        unit: 'sqft',
        dims: { length: 0, height: 1, depth: 0 },
        nos: 1,
        rate: 0,
        isFreeGift: Boolean(activeRoom.isFreeGift),
      },
      insertAfterId
    );
    setFocusLineId(added.id);
  };

  const designEnv = useMemo(
    () => ({
      catalog,
      specOptions,
      tier: project?.brief?.tier || 'premium',
      catalogMapping: settings?.catalogMapping || {},
      designRules: settings?.designRules || {},
      propertyStatus: project?.client?.propertyStatus || 'new',
    }),
    [catalog, specOptions, project?.brief?.tier, project?.client?.propertyStatus, settings]
  );

  const dismissedDefaults = activeRoom?.options?.dismissedDefaults || [];

  const handleResetDefaults = () => {
    if (!activeRoom) return;
    updateRoom(activeRoom.id, (r) => {
      const next = { ...r, options: { ...(r.options || {}), dismissedDefaults: [] } };
      return { ...next, items: syncDesignLines(next, catalog, designEnv) };
    });
    toast.success('Restored mandatory default items');
  };

  const handleDeleteLine = (lineIds, bypassDefaultCheck = false) => {
    const ids = Array.isArray(lineIds) ? lineIds : [lineIds];
    if (!bypassDefaultCheck && ids.length === 1) {
      const target = (activeRoom.items || []).find((i) => i.id === ids[0]);
      if (target && target.status === 'default') {
        setConfirmDefaultAction({ line: target, action: 'delete' });
        return;
      }
    }
    const snapshot = activeRoom.items;
    const removed = deleteLines(activeRoom.id, ids);
    setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
    if (removed.length > 0) {
      toast.info(
        removed.length === 1
          ? `Deleted "${removed[0].title || 'line'}"`
          : `Deleted ${removed.length} lines`,
        {
          actionLabel: 'Undo',
          onAction: () => {
            updateRoom(activeRoom.id, { items: snapshot });
            toast.success('Restored deleted lines');
          },
        }
      );
    }
  };

  const handleDeleteRoom = (room) => {
    if (rooms.length <= 1) {
      toast.warning('Cannot delete the last remaining room.');
      return;
    }
    const res = deleteRoom(room.id);
    if (res) {
      toast.info(`Deleted room "${res.room.name}"`, {
        actionLabel: 'Undo',
        onAction: () => {
          restoreRoom(res.room, res.index);
          toast.success(`Restored "${res.room.name}"`);
        },
      });
    }
  };

  const buildRoomMenuItems = (room) => {
    const idx = rooms.findIndex((r) => r.id === room.id);
    return [
      {
        label: 'Move left',
        icon: <ArrowLeft className="w-4 h-4" />,
        disabled: idx <= 0,
        onClick: () => moveRoom(room.id, -1),
      },
      {
        label: 'Move right',
        icon: <ArrowRight className="w-4 h-4" />,
        disabled: idx >= rooms.length - 1,
        onClick: () => moveRoom(room.id, 1),
      },
      { divider: true },
      {
        label: 'Rename',
        icon: <Pencil className="w-4 h-4" />,
        onClick: () => setRoomPrompt({ mode: 'rename', room, value: room.name }),
      },
      {
        label: 'Duplicate',
        icon: <Copy className="w-4 h-4" />,
        onClick: () => {
          duplicateRoom(room.id);
          toast.success(`Duplicated "${room.name}"`);
        },
      },
      {
        label: 'Duplicate as alternative',
        icon: <Layers className="w-4 h-4" />,
        onClick: () => {
          duplicateRoom(room.id, { asAlternative: true });
          toast.success(`Added alternative option for "${room.name}"`);
        },
      },
      {
        label: room.isFreeGift ? 'Unmark Free Gifts' : 'Mark as Free Gifts',
        icon: <Gift className="w-4 h-4" />,
        onClick: () =>
          updateRoom(room.id, (r) => ({
            ...r,
            isFreeGift: !r.isFreeGift,
            flags: { ...(r.flags || {}), isFreeGift: !r.isFreeGift },
          })),
      },
      {
        label: 'Add section',
        icon: <Plus className="w-4 h-4" />,
        onClick: () => {
          setActiveRoomId(room.id);
          const added = addLine(room.id, { title: 'Section heading', unit: 'lumpsum', nos: 1, rate: 0, isOptional: true });
          setFocusLineId(added.id);
        },
      },
      {
        label: 'Lumpsum override',
        icon: <Tag className="w-4 h-4" />,
        onClick: () =>
          setRoomPrompt({
            mode: 'lumpsum',
            room,
            value: room.lumpsumOverride === null || room.lumpsumOverride === undefined ? '' : String(room.lumpsumOverride),
          }),
      },
      {
        label: 'Room discount (₹)',
        icon: <Tag className="w-4 h-4" />,
        onClick: () =>
          setRoomPrompt({ mode: 'discount', room, value: String(room.discount || 0) }),
      },
      { divider: true },
      {
        label: 'Delete room',
        icon: <Trash2 className="w-4 h-4" />,
        danger: true,
        disabled: rooms.length <= 1,
        onClick: () => handleDeleteRoom(room),
      },
    ];
  };

  const handleRoomPromptSave = () => {
    if (!roomPrompt) return;
    const { mode, room, value } = roomPrompt;
    if (mode === 'rename') {
      const trimmed = value.trim();
      if (trimmed) updateRoom(room.id, { name: trimmed });
    } else if (mode === 'lumpsum') {
      const trimmed = value.trim();
      if (trimmed === '') {
        updateRoom(room.id, { lumpsumOverride: null });
      } else {
        const n = Number(trimmed);
        if (Number.isFinite(n) && n >= 0) updateRoom(room.id, { lumpsumOverride: roundRupee(n) });
      }
    } else if (mode === 'discount') {
      const n = Number(value);
      updateRoom(room.id, { discount: Number.isFinite(n) && n >= 0 ? roundRupee(n) : 0 });
    }
    setRoomPrompt(null);
  };

  const handleDiscountInputChange = (raw) => {
    setDiscountInput(raw);
    const n = Number(raw);
    if (raw.trim() === '') {
      mutate(
        (p) => ({
          ...p,
          adjustments: { ...(p.adjustments || {}), discountType: 'percent', discountValue: 0 },
        }),
        { recordHistory: false }
      );
      return;
    }
    if (Number.isFinite(n) && n >= 0) {
      mutate(
        (p) => ({
          ...p,
          adjustments: { ...(p.adjustments || {}), discountType: 'percent', discountValue: n },
        }),
        { recordHistory: false }
      );
    }
  };

  const allTicked =
    activeRoom.items.length > 0 && activeRoom.items.every((it) => selectedIds.includes(it.id));

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-5 space-y-4 pb-28">
        {/* Grouped Room Tabs (§10.1) */}
        <div className="bg-surface border border-border rounded-card p-3 space-y-2.5">
          <div className="flex flex-wrap items-start gap-4">
            {groupedRooms.map(({ group, rooms: groupRooms }) => (
              <div key={group} className="space-y-1">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-muted px-1">
                  {group}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {groupRooms.map((room) => {
                    const active = room.id === activeRoom.id;
                    const rtTotal = roomTotalsMap.get(room.id)?.total || 0;
                    return (
                      <div
                        key={room.id}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          setActiveRoomId(room.id);
                          setRoomCtx({
                            room,
                            x: Math.min(e.clientX, window.innerWidth - 220),
                            y: Math.min(e.clientY, window.innerHeight - 320),
                          });
                        }}
                        className={clsx(
                          'inline-flex items-center rounded-input border transition-colors duration-150',
                          active
                            ? 'bg-brand-soft border-brand text-brand'
                            : room.isAlternative
                            ? 'bg-[#F3F4F6] border-dashed border-[#B8C0CC] text-ink hover:bg-canvas'
                            : room.isFreeGift
                            ? 'bg-[#E6F4EC]/60 border-[#C2E3CF] text-[#1F5C39] hover:bg-[#E6F4EC]'
                            : 'bg-surface border-border text-ink hover:bg-canvas'
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => setActiveRoomId(room.id)}
                          className="pl-3 pr-1.5 py-2 text-[13px] font-medium flex items-center gap-2 cursor-pointer"
                        >
                          <span>{room.name}</span>
                          <span className="text-[12px] opacity-80 tabular-nums">
                            ₹{formatINR(rtTotal)}
                          </span>
                          {room.isAlternative && <Badge variant="info">Alt</Badge>}
                          {room.isFreeGift && <Badge variant="success">Gift</Badge>}
                        </button>
                        <KebabMenu
                          label={`Room options for ${room.name}`}
                          size="sm"
                          items={buildRoomMenuItems(room)}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}

            <div className="self-end pb-0.5">
              <Button variant="secondary" size="sm" onClick={() => setAddRoomOpen(true)}>
                <Plus className="w-4 h-4" /> Add room
              </Button>
            </div>
          </div>
        </div>

        {/* Material Strip — Woodwork rooms ONLY (§4, §10.1) */}
        {isWoodwork && (
          <div className="bg-surface border border-border rounded-card px-4 py-3 flex flex-wrap items-end gap-3">
            {CORE_SPECS.map(({ key, label }) => {
              const opts = (specOptions?.[key] || []).map((o) => ({
                value: o.label,
                label: o.adjustPct ? `${o.label} (${o.adjustPct > 0 ? '+' : ''}${o.adjustPct}%)` : o.label,
              }));
              const curVal = activeRoom.spec?.[key] || '';
              if (curVal && !opts.some((o) => o.value === curVal)) {
                opts.unshift({ value: curVal, label: curVal });
              }
              return (
                <Select
                  key={key}
                  label={label}
                  size="sm"
                  value={curVal}
                  onChange={(val) => setRoomSpec(activeRoom.id, key, val, specOptions, catalog)}
                  options={opts}
                  className="min-w-[140px]"
                />
              );
            })}

            {activeOptionalSpecs.map(({ key, label }) => {
              const opts = (specOptions?.[key] || []).map((o) => ({
                value: o.label,
                label: o.adjustPct ? `${o.label} (${o.adjustPct > 0 ? '+' : ''}${o.adjustPct}%)` : o.label,
              }));
              const curVal = activeRoom.spec?.[key] || '';
              return (
                <div key={key} className="inline-flex items-end gap-1">
                  <Select
                    label={label}
                    size="sm"
                    value={curVal}
                    onChange={(val) => setRoomSpec(activeRoom.id, key, val, specOptions, catalog)}
                    options={opts}
                    className="min-w-[130px]"
                  />
                  <button
                    type="button"
                    aria-label={`Remove ${label} specification`}
                    onClick={() => setRoomSpec(activeRoom.id, key, null, specOptions, catalog)}
                    className="h-9 w-8 inline-flex items-center justify-center rounded-input text-muted hover:text-danger hover:bg-[#FDECEC] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}

            {addableOptionalSpecs.length > 0 && (
              <Select
                aria-label="Add optional material"
                size="sm"
                value=""
                placeholder="+ Add material"
                onChange={(key) => {
                  if (!key) return;
                  const first = specOptions?.[key]?.[0]?.label || '';
                  setRoomSpec(activeRoom.id, key, first, specOptions, catalog);
                }}
                options={addableOptionalSpecs.map((s) => ({ value: s.key, label: s.label }))}
                className="w-36"
              />
            )}
          </div>
        )}

        {/* Room Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary" onClick={() => setQuickSearchOpen(true)}>
              <Plus className="w-4 h-4" /> Add item
            </Button>
            <Button variant="secondary" onClick={() => handleAddBlank()}>
              + Blank row
            </Button>
            <Button
              variant="secondary"
              onClick={() => navigate(`/project/${project.id}/design`)}
            >
              <Ruler className="w-4 h-4" /> Open in Design
            </Button>
            {dismissedDefaults.length > 0 && (
              <Button variant="ghost" size="sm" onClick={handleResetDefaults}>
                Reset defaults ({dismissedDefaults.length})
              </Button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[13px] tabular-nums">
            {activeRoom.lumpsumOverride !== null && activeRoom.lumpsumOverride !== undefined && (
              <Badge variant="info">
                Lumpsum override: ₹{formatINR(activeRoom.lumpsumOverride)}
              </Badge>
            )}
            {Number(activeRoom.discount) > 0 && (
              <Badge variant="success">
                Room discount: -₹{formatINR(activeRoom.discount)}
              </Badge>
            )}
            <span className="text-muted">
              Room total:{' '}
              <strong className="text-ink text-[15px]">₹{formatINR(activeRoomSummary.total)}</strong>
            </span>
          </div>
        </div>

        {/* Bulk Action Bar (visible when >=1 row ticked) */}
        {selectedIds.length > 0 && (
          <div className="bg-brand-soft/60 border border-brand/30 rounded-card px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[13px] font-semibold text-brand">
              {selectedIds.length} row{selectedIds.length === 1 ? '' : 's'} selected
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  bulkToggleOptional(activeRoom.id, selectedIds);
                  toast.success('Toggled optional flag');
                }}
              >
                Toggle optional
              </Button>
              <div className="inline-flex items-center gap-1">
                <input
                  type="text"
                  inputMode="decimal"
                  aria-label="Bulk rate adjust percent"
                  value={bulkPct}
                  onChange={(e) => setBulkPct(e.target.value)}
                  className="w-16 h-9 px-2 bg-surface border border-border rounded-input text-[13px] text-right tabular-nums"
                />
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    const n = Number(bulkPct);
                    if (!Number.isFinite(n)) return;
                    bulkAdjustRatePct(activeRoom.id, selectedIds, n);
                    toast.success(`Adjusted ${selectedIds.length} lines by ${n > 0 ? '+' : ''}${n}%`);
                  }}
                >
                  Adjust %
                </Button>
              </div>
              {rooms.length > 1 && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    const other = rooms.find((r) => r.id !== activeRoom.id);
                    setMoveModal({ lineIds: selectedIds, targetRoomId: other?.id || '' });
                  }}
                >
                  Move to room
                </Button>
              )}
              <Button
                size="sm"
                variant="danger"
                onClick={() => handleDeleteLine(selectedIds)}
              >
                Delete
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setSelectedIds([])}>
                Clear
              </Button>
            </div>
          </div>
        )}

        {/* Lines Table (§10.2) */}
        <div className="bg-surface border border-border rounded-card overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead className="bg-[#FAF8F5] border-b border-border text-[12px] font-semibold text-muted uppercase tracking-wide">
              <tr>
                <th className="pl-2.5 pr-1 py-2.5 w-8">
                  <input
                    type="checkbox"
                    aria-label="Select all rows"
                    checked={allTicked}
                    onChange={(e) =>
                      setSelectedIds(e.target.checked ? activeRoom.items.map((i) => i.id) : [])
                    }
                    className="w-4 h-4 accent-brand cursor-pointer"
                  />
                </th>
                <th className="px-1 py-2.5 w-12" />
                <th className="px-2 py-2.5">Title</th>
                <th className="px-2 py-2.5 w-32">Size</th>
                <th className="px-2 py-2.5 w-16 text-right">Nos</th>
                <th className="px-2 py-2.5 w-24 text-right">Qty</th>
                <th className="px-2 py-2.5 w-28 text-right">Rate (₹)</th>
                <th className="px-2 py-2.5 w-28 text-right">Amount</th>
                <th className="pr-2.5 pl-1 py-2.5 w-10" />
              </tr>
            </thead>
            <tbody>
              {(activeRoom.items || []).map((item, idx) => (
                <QuoteLineRow
                  key={item.id}
                  item={item}
                  roomIsFreeGift={Boolean(activeRoom.isFreeGift)}
                  selected={selectedIds.includes(item.id)}
                  autoFocusTitle={focusLineId === item.id}
                  catalogItem={item.catalogId ? catalogById.get(item.catalogId) : null}
                  roomSpec={activeRoom.spec}
                  onToggleSelect={() =>
                    setSelectedIds((prev) =>
                      prev.includes(item.id)
                        ? prev.filter((x) => x !== item.id)
                        : [...prev, item.id]
                    )
                  }
                  onUpdate={(patch) => {
                    if (
                      item.status === 'default' &&
                      patch.isOptional === true &&
                      !item.isOptional
                    ) {
                      setConfirmDefaultAction({ line: item, action: 'optional' });
                      return;
                    }
                    updateLine(activeRoom.id, item.id, patch);
                  }}
                  onDuplicate={() => {
                    const copy = duplicateLine(activeRoom.id, item.id);
                    if (copy) setFocusLineId(copy.id);
                  }}
                  onDelete={() => handleDeleteLine(item.id)}
                  onMovePrompt={() => {
                    const other = rooms.find((r) => r.id !== activeRoom.id);
                    if (!other) {
                      toast.info('Add another room first to move items.');
                      return;
                    }
                    setMoveModal({ lineIds: [item.id], targetRoomId: other.id });
                  }}
                  onCopyRoomsPrompt={() => {
                    const others = rooms.filter((r) => r.id !== activeRoom.id);
                    if (!others.length) {
                      toast.info('Add another room first to copy items.');
                      return;
                    }
                    setCopyModal({ lineId: item.id, targetRoomIds: [] });
                  }}
                  onDetachPrompt={() => setDetachTarget(item.id)}
                  onInspectDesign={(lineItem) => {
                    if (lineItem?.contrib?.length) {
                      useStudioStore.getState().setHighlightedIds(lineItem.contrib);
                    }
                    navigate(`/project/${project.id}/design`);
                  }}
                  onEnterNewRow={() => handleAddBlank(item.id)}
                  onResetTemplate={(tpl, spec) =>
                    updateLine(activeRoom.id, item.id, {
                      description: renderSpecTemplate(tpl, spec),
                      descriptionEdited: false,
                    })
                  }
                  onDragStart={() => setDragIdx(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragIdx !== null && dragIdx !== idx) {
                      reorderLines(activeRoom.id, dragIdx, idx);
                    }
                    setDragIdx(null);
                  }}
                />
              ))}
              {activeRoom.items.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-[14px] text-muted">
                    No items in <strong>{activeRoom.name}</strong> yet. Click{' '}
                    <button
                      type="button"
                      onClick={() => setQuickSearchOpen(true)}
                      className="text-brand font-medium hover:underline cursor-pointer"
                    >
                      + Add item
                    </button>{' '}
                    or design this room in the Design tab.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Sticky Totals Bar (§10.1) */}
      <div className="sticky bottom-0 z-30 bg-surface border-t border-border shadow-md px-4 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 text-[13px] tabular-nums">
            <button
              type="button"
              onClick={onOpenAdjustments}
              className="text-left hover:text-brand transition-colors cursor-pointer"
            >
              <div className="text-[11px] uppercase text-muted font-medium">Room</div>
              <div className="font-semibold">₹{formatINR(activeRoomSummary.total)}</div>
            </button>

            <button
              type="button"
              onClick={onOpenAdjustments}
              className="text-left hover:text-brand transition-colors cursor-pointer"
            >
              <div className="text-[11px] uppercase text-muted font-medium">Subtotal</div>
              <div className="font-semibold">₹{formatINR(totals.subtotal)}</div>
            </button>

            {totals.freeGiftsTotal > 0 && (
              <button
                type="button"
                onClick={onOpenAdjustments}
                className="text-left cursor-pointer"
              >
                <div className="text-[11px] uppercase text-muted font-medium">Free gifts</div>
                <div className="font-semibold text-success">₹{formatINR(totals.freeGiftsTotal)}</div>
              </button>
            )}

            {totals.alternativeTotal > 0 && (
              <button
                type="button"
                onClick={onOpenAdjustments}
                className="text-left cursor-pointer"
              >
                <div className="text-[11px] uppercase text-muted font-medium">Alt total</div>
                <div className="font-semibold text-muted">₹{formatINR(totals.alternativeTotal)}</div>
              </button>
            )}

            {/* Inline live Discount % (does not lose focus on keystroke!) */}
            <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
              <label htmlFor="qt-disc-pct" className="text-[12px] text-muted font-medium">
                Discount %
              </label>
              <input
                id="qt-disc-pct"
                type="text"
                inputMode="decimal"
                value={discountInput}
                onFocus={(e) => {
                  discountFocused.current = true;
                  e.target.select();
                }}
                onChange={(e) => handleDiscountInputChange(e.target.value)}
                onBlur={() => {
                  discountFocused.current = false;
                  setDiscountInput(String(project.adjustments?.discountValue ?? 0));
                }}
                className="w-16 h-9 px-2 bg-canvas border border-border rounded-[8px] text-[13px] text-right font-medium tabular-nums focus:bg-surface focus:outline-none focus:ring-2 focus:ring-brand"
              />
              {totals.discountAmount > 0 && (
                <span className="text-[12px] text-success font-medium">
                  (-₹{formatINR(totals.discountAmount)})
                </span>
              )}
            </div>

            {project.adjustments?.gstEnabled && (
              <button
                type="button"
                onClick={onOpenAdjustments}
                className="text-left cursor-pointer"
              >
                <div className="text-[11px] uppercase text-muted font-medium">
                  GST ({project.adjustments.gstPercent || 18}%)
                </div>
                <div className="font-semibold">₹{formatINR(totals.gstAmount)}</div>
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            {totals.totalSavings > 0 && (
              <Badge variant="success">Big savings ₹{formatINR(totals.totalSavings)}</Badge>
            )}
            <button
              type="button"
              onClick={onOpenAdjustments}
              className="flex items-center gap-2.5 px-3.5 py-1.5 rounded-input bg-brand-soft/50 hover:bg-brand-soft border border-brand/25 transition-colors cursor-pointer"
            >
              <div className="text-right tabular-nums">
                <div className="text-[11px] uppercase font-medium text-brand">Grand total</div>
                <div className="text-[18px] font-semibold text-brand leading-tight">
                  ₹{formatINR(totals.grandTotal)}
                </div>
              </div>
              <SlidersHorizontal className="w-4 h-4 text-brand" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Right-click room context menu */}
      {roomCtx && (
        <div
          role="menu"
          style={{ position: 'fixed', top: roomCtx.y, left: roomCtx.x }}
          onMouseDown={(e) => e.stopPropagation()}
          className="z-50 min-w-[205px] bg-surface border border-border rounded-card shadow-xl py-1.5"
        >
          {buildRoomMenuItems(roomCtx.room).map((item, idx) =>
            item.divider ? (
              <div key={'d-' + idx} className="my-1 border-t border-border" />
            ) : (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={() => {
                  setRoomCtx(null);
                  if (!item.disabled && item.onClick) item.onClick();
                }}
                className={clsx(
                  'w-full px-3.5 py-2 text-left text-[14px] flex items-center gap-2.5 transition-colors duration-150',
                  item.danger ? 'text-danger hover:bg-[#FDECEC]' : 'text-ink hover:bg-canvas',
                  item.disabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'
                )}
              >
                {item.icon && <span className="w-4 h-4 shrink-0">{item.icon}</span>}
                <span>{item.label}</span>
              </button>
            )
          )}
        </div>
      )}

      {/* Modals */}
      <AddRoomModal
        open={addRoomOpen}
        onClose={() => setAddRoomOpen(false)}
        onSelectType={(typeId) => {
          const r = addRoom(typeId);
          if (r) {
            const { room: generated } = generateDesignForRoom(r, designEnv, {}, project);
            updateRoom(r.id, generated);
            toast.success(`Added ${r.name}`);
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmDefaultAction)}
        onClose={() => setConfirmDefaultAction(null)}
        onConfirm={() => {
          const { line, action } = confirmDefaultAction;
          setConfirmDefaultAction(null);
          const dismissKey =
            line.logical === 'stoneInstallQuartz' || line.logical === 'stoneInstallGranite'
              ? 'stoneInstall'
              : line.logical;
          if (action === 'delete') {
            if (dismissKey) {
              updateRoom(activeRoom.id, (r) => ({
                ...r,
                options: {
                  ...(r.options || {}),
                  dismissedDefaults: [...new Set([...(r.options?.dismissedDefaults || []), dismissKey])],
                },
              }));
            }
            handleDeleteLine(line.id, true);
          } else if (action === 'optional') {
            updateLine(activeRoom.id, line.id, { isOptional: true });
          }
        }}
        danger={confirmDefaultAction?.action === 'delete'}
        title="Remove mandatory default item?"
        message={
          confirmDefaultAction
            ? `"${confirmDefaultAction.line.title}" is a standard default item. You can restore it anytime using Reset defaults.`
            : ''
        }
        confirmLabel={confirmDefaultAction?.action === 'delete' ? 'Remove default' : 'Mark optional'}
      />

      <CatalogQuickSearch
        open={quickSearchOpen}
        roomType={activeRoom.type}
        catalog={catalog}
        onClose={() => setQuickSearchOpen(false)}
        onSelectCatalogItem={handleSelectCatalogItem}
        onAddBlank={() => handleAddBlank()}
      />

      {/* Room Rename / Lumpsum / Discount Modal */}
      <Modal
        open={Boolean(roomPrompt)}
        onClose={() => setRoomPrompt(null)}
        title={
          roomPrompt?.mode === 'rename'
            ? 'Rename room'
            : roomPrompt?.mode === 'lumpsum'
            ? 'Room lumpsum override'
            : 'Room discount (₹)'
        }
        description={
          roomPrompt?.mode === 'lumpsum'
            ? 'Leave empty to clear override and sum item lines normally.'
            : undefined
        }
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRoomPrompt(null)}>Cancel</Button>
            <Button variant="primary" onClick={handleRoomPromptSave}>Save</Button>
          </>
        }
      >
        {roomPrompt && (
          <input
            type="text"
            autoFocus
            value={roomPrompt.value}
            onChange={(e) => setRoomPrompt({ ...roomPrompt, value: e.target.value })}
            onKeyDown={(e) => e.key === 'Enter' && handleRoomPromptSave()}
            className="w-full h-11 px-3 bg-surface border border-border rounded-input text-[14px]"
          />
        )}
      </Modal>

      {/* Move to another room Modal */}
      <Modal
        open={Boolean(moveModal)}
        onClose={() => setMoveModal(null)}
        title={`Move ${moveModal?.lineIds.length || 0} item(s) to room`}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setMoveModal(null)}>Cancel</Button>
            <Button
              variant="primary"
              disabled={!moveModal?.targetRoomId}
              onClick={() => {
                moveLinesToRoom(activeRoom.id, moveModal.targetRoomId, moveModal.lineIds);
                setSelectedIds([]);
                setMoveModal(null);
                toast.success('Moved item(s)');
              }}
            >
              Move
            </Button>
          </>
        }
      >
        {moveModal && (
          <Select
            label="Destination room"
            value={moveModal.targetRoomId}
            onChange={(v) => setMoveModal({ ...moveModal, targetRoomId: v })}
            options={rooms
              .filter((r) => r.id !== activeRoom.id)
              .map((r) => ({ value: r.id, label: r.name }))}
          />
        )}
      </Modal>

      {/* Copy to other rooms Modal */}
      <Modal
        open={Boolean(copyModal)}
        onClose={() => setCopyModal(null)}
        title="Copy item to other rooms"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCopyModal(null)}>Cancel</Button>
            <Button
              variant="primary"
              disabled={!copyModal?.targetRoomIds?.length}
              onClick={() => {
                copyLineToRooms(activeRoom.id, copyModal.lineId, copyModal.targetRoomIds);
                setCopyModal(null);
                toast.success(`Copied to ${copyModal.targetRoomIds.length} room(s)`);
              }}
            >
              Copy
            </Button>
          </>
        }
      >
        {copyModal && (
          <Chips
            ariaLabel="Target rooms"
            multiple
            value={copyModal.targetRoomIds}
            onChange={(ids) => setCopyModal({ ...copyModal, targetRoomIds: ids })}
            options={rooms
              .filter((r) => r.id !== activeRoom.id)
              .map((r) => ({ value: r.id, label: r.name }))}
          />
        )}
      </Modal>

      {/* Detach Design Line Confirm */}
      <ConfirmDialog
        open={Boolean(detachTarget)}
        onClose={() => setDetachTarget(null)}
        onConfirm={() => {
          detachDesignLine(activeRoom.id, detachTarget);
          setDetachTarget(null);
          toast.info('Detached from design — you can now edit size and quantity manually.');
        }}
        title="Detach this line from the design?"
        message="This line's quantity is currently calculated from your room modules. Detaching converts it to a manual line that will no longer auto-update when you edit the design."
        confirmLabel="Detach to manual"
      />
    </div>
  );
}

export default QuoteTab;
