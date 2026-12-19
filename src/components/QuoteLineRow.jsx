// src/components/QuoteLineRow.jsx — Single quote line row with inline edit, Rate Breakdown popover, expand panel, and drag handle (§10.2).
import React, { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import {
  ChevronDown,
  ChevronRight,
  GripVertical,
  Copy,
  Trash2,
  ArrowRightLeft,
  Unlink,
  RotateCcw,
} from 'lucide-react';
import { computeItemQuantity, computeItemAmount, formatINR, roundRupee } from '../core/money.js';
import { parseLength, parseSize } from '../core/measure.js';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { Select } from '../ui/Select.jsx';
import { KebabMenu } from '../ui/KebabMenu.jsx';
import { Popover } from '../ui/Popover.jsx';

const UNITS = [
  { value: 'sqft', label: 'sq.ft' },
  { value: 'sqm', label: 'sq.m' },
  { value: 'rft', label: 'r.ft' },
  { value: 'nos', label: 'nos' },
  { value: 'set', label: 'set' },
  { value: 'lumpsum', label: 'lumpsum' },
];

function formatSizeDisplay(item) {
  if (item.source === 'design' && item.sizeExpr) return item.sizeExpr;
  if (item.unit === 'nos' || item.unit === 'set' || item.unit === 'lumpsum') return '—';
  const L = Number(item.dims?.length) || 0;
  const H = Number(item.dims?.height) || 0;
  if (item.unit === 'rft') return L ? String(L) : '';
  if (L && H && H !== 1) return `${L} x ${H}`;
  if (L) return String(L);
  return '';
}

export function QuoteLineRow({
  item,
  roomIsFreeGift,
  selected,
  autoFocusTitle,
  catalogItem,
  roomSpec,
  onToggleSelect,
  onUpdate,
  onDuplicate,
  onDelete,
  onMovePrompt,
  onCopyRoomsPrompt,
  onDetachPrompt,
  onInspectDesign,
  onEnterNewRow,
  onResetTemplate,
  onDragStart,
  onDragOver,
  onDrop,
}) {
  const [expanded, setExpanded] = useState(false);
  const [ratePopOpen, setRatePopOpen] = useState(false);
  const rateDotRef = useRef(null);
  const titleRef = useRef(null);

  const [titleText, setTitleText] = useState(item.title || '');
  const [sizeText, setSizeText] = useState(() => formatSizeDisplay(item));
  const [nosText, setNosText] = useState(String(item.nos ?? 1));
  const [rateText, setRateText] = useState(String(item.rate ?? 0));
  const [discText, setDiscText] = useState(String(item.discount ?? 0));
  const [costText, setCostText] = useState(String(item.costRate ?? 0));

  const titleFocused = useRef(false);
  const sizeFocused = useRef(false);
  const nosFocused = useRef(false);
  const rateFocused = useRef(false);

  useEffect(() => {
    if (!titleFocused.current) setTitleText(item.title || '');
  }, [item.title]);
  useEffect(() => {
    if (!sizeFocused.current) setSizeText(formatSizeDisplay(item));
  }, [item.dims?.length, item.dims?.height, item.sizeExpr, item.unit, item.source]);
  useEffect(() => {
    if (!nosFocused.current) setNosText(String(item.nos ?? 1));
  }, [item.nos]);
  useEffect(() => {
    if (!rateFocused.current) setRateText(String(item.rate ?? 0));
  }, [item.rate]);
  useEffect(() => {
    setDiscText(String(item.discount ?? 0));
    setCostText(String(item.costRate ?? 0));
  }, [item.discount, item.costRate]);

  useEffect(() => {
    if (autoFocusTitle && titleRef.current) {
      titleRef.current.focus();
      titleRef.current.select();
    }
  }, [autoFocusTitle]);

  const qty = computeItemQuantity(item);
  const amount = computeItemAmount(item);
  const isDesign = item.source === 'design';
  const isGift = roomIsFreeGift || item.isFreeGift;
  const needsPrice = !isGift && !item.isOptional && roundRupee(item.rate) <= 0;
  const rateModified = Boolean(item.rateOverridden || (item.specAdjustPct && item.specAdjustPct !== 0));

  const commitTitle = () => {
    titleFocused.current = false;
    if (titleText !== item.title) onUpdate({ title: titleText });
  };

  const commitSize = () => {
    sizeFocused.current = false;
    if (isDesign) return;
    const raw = sizeText.trim();
    if (!raw || raw === '—') {
      onUpdate({ dims: { length: 0, height: 1, depth: 0 }, sizeExpr: '' });
      return;
    }
    const sz = parseSize(raw);
    if (sz) {
      onUpdate({
        dims: { length: sz[0], height: sz[1], depth: sz[2] || 0 },
        sizeExpr: raw,
      });
      return;
    }
    const len = parseLength(raw);
    if (len.ok) {
      onUpdate({
        dims: { length: len.ft, height: 1, depth: 0 },
        sizeExpr: raw,
      });
      return;
    }
    setSizeText(formatSizeDisplay(item));
  };

  const commitNos = () => {
    nosFocused.current = false;
    if (isDesign) return;
    const n = Number(nosText);
    if (!Number.isFinite(n) || n < 0) {
      setNosText(String(item.nos ?? 1));
      return;
    }
    if (n !== item.nos) onUpdate({ nos: n });
  };

  const commitRate = () => {
    rateFocused.current = false;
    const n = Number(String(rateText).replace(/[₹,\s]/g, ''));
    if (!Number.isFinite(n) || n < 0) {
      setRateText(String(item.rate ?? 0));
      return;
    }
    const rounded = roundRupee(n);
    setRateText(String(rounded));
    if (rounded !== item.rate) {
      onUpdate({ rate: rounded, rateOverridden: true });
    }
  };

  const resetRateToCatalog = () => {
    const base = Number(catalogItem?.rate ?? item.baseRate ?? 0);
    const pct = Number(item.specAdjustPct || 0);
    const resolved = roundRupee(base * (1 + pct / 100));
    onUpdate({ rate: resolved, baseRate: base, rateOverridden: false });
    setRatePopOpen(false);
  };

  const sizeDisabled = item.unit === 'nos' || item.unit === 'set' || item.unit === 'lumpsum';

  return (
    <>
      <tr
        draggable
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDrop={onDrop}
        className={clsx(
          'border-b border-border transition-colors duration-150 align-middle',
          selected ? 'bg-brand-soft/30' : 'hover:bg-canvas/60',
          item.isOptional && 'opacity-70'
        )}
      >
        {/* Select */}
        <td className="pl-2.5 pr-1 py-1.5 w-8">
          <input
            type="checkbox"
            aria-label={`Select ${item.title || 'row'}`}
            checked={selected}
            onChange={onToggleSelect}
            className="w-4 h-4 accent-brand cursor-pointer"
          />
        </td>

        {/* Drag handle + Expand */}
        <td className="px-1 py-1.5 w-12">
          <div className="inline-flex items-center gap-0.5">
            <span
              title="Drag to reorder"
              className="text-muted hover:text-ink cursor-grab active:cursor-grabbing p-0.5"
            >
              <GripVertical className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
            <button
              type="button"
              aria-label={expanded ? 'Collapse details' : 'Expand details'}
              onClick={() => setExpanded((v) => !v)}
              className="p-1 rounded hover:bg-black/5 text-muted hover:text-ink cursor-pointer"
            >
              {expanded ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </td>

        {/* Title + Badges */}
        <td className="px-2 py-1.5 min-w-[210px]">
          <div className="flex flex-col gap-1">
            <input
              ref={titleRef}
              type="text"
              aria-label="Item title"
              value={titleText}
              placeholder="Item title…"
              onFocus={() => {
                titleFocused.current = true;
              }}
              onChange={(e) => setTitleText(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur();
                if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
                  e.preventDefault();
                  onDuplicate();
                }
              }}
              className="w-full h-8 px-2 bg-transparent border border-transparent hover:border-border focus:bg-surface focus:border-brand rounded-[8px] text-[14px] font-medium text-ink focus:outline-none"
            />
            <div className="flex flex-wrap items-center gap-1 px-2">
              <Badge variant={isDesign ? 'brand' : 'neutral'}>
                {isDesign ? 'Design' : 'Manual'}
              </Badge>
              {item.status === 'default' && <Badge variant="neutral">Default</Badge>}
              {item.status === 'suggested' && <Badge variant="info">Suggested</Badge>}
              {item.isOptional && <Badge variant="neutral">Optional</Badge>}
              {isGift && <Badge variant="success">Free gift</Badge>}
              {needsPrice && <Badge variant="warning">Add price</Badge>}
              {item.needsVerify && <Badge variant="warning" dot>Estimated</Badge>}
              {isDesign && onInspectDesign && (
                <button
                  type="button"
                  onClick={() => onInspectDesign(item)}
                  className="text-[11px] font-medium text-brand hover:underline ml-1 cursor-pointer"
                >
                  Why?
                </button>
              )}
            </div>
          </div>
        </td>

        {/* Size */}
        <td className="px-2 py-1.5 w-32">
          {isDesign ? (
            <button
              type="button"
              title="Derived from Design — click to detach if you want to override manually"
              onClick={onDetachPrompt}
              className="w-full h-8 px-2 text-left text-[13px] text-muted bg-canvas border border-border rounded-[8px] tabular-nums truncate cursor-pointer hover:border-brand"
            >
              {sizeText || 'Design'}
            </button>
          ) : (
            <input
              type="text"
              aria-label="Size"
              disabled={sizeDisabled}
              value={sizeDisabled ? '—' : sizeText}
              placeholder="10'6 x 7"
              onFocus={(e) => {
                sizeFocused.current = true;
                e.target.select();
              }}
              onChange={(e) => setSizeText(e.target.value)}
              onBlur={commitSize}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur();
              }}
              className={clsx(
                'w-full h-8 px-2 rounded-[8px] text-[13px] tabular-nums focus:outline-none',
                sizeDisabled
                  ? 'bg-transparent text-muted cursor-not-allowed'
                  : 'bg-transparent border border-transparent hover:border-border focus:bg-surface focus:border-brand'
              )}
            />
          )}
        </td>

        {/* Nos */}
        <td className="px-2 py-1.5 w-16">
          {isDesign ? (
            <button
              type="button"
              onClick={onDetachPrompt}
              className="w-full h-8 px-2 text-right text-[13px] text-muted tabular-nums cursor-pointer hover:text-brand"
            >
              {item.nos ?? 1}
            </button>
          ) : (
            <input
              type="text"
              inputMode="decimal"
              aria-label="Nos"
              value={nosText}
              onFocus={(e) => {
                nosFocused.current = true;
                e.target.select();
              }}
              onChange={(e) => setNosText(e.target.value)}
              onBlur={commitNos}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur();
              }}
              className="w-full h-8 px-2 text-right bg-transparent border border-transparent hover:border-border focus:bg-surface focus:border-brand rounded-[8px] text-[13px] tabular-nums focus:outline-none"
            />
          )}
        </td>

        {/* Qty computed badge */}
        <td className="px-2 py-1.5 w-24 text-right">
          <button
            type="button"
            disabled={!isDesign}
            onClick={() => isDesign && onInspectDesign && onInspectDesign(item)}
            className={clsx(
              'inline-flex items-center px-2 py-0.5 rounded-full text-[12px] font-medium tabular-nums',
              isDesign
                ? 'bg-brand-soft text-brand cursor-pointer hover:brightness-95'
                : 'bg-canvas text-ink cursor-default'
            )}
          >
            {qty} {item.unit}
          </button>
        </td>

        {/* Rate + Blue breakdown dot */}
        <td className="px-2 py-1.5 w-28">
          <div className="flex items-center justify-end gap-1">
            {rateModified && (
              <button
                ref={rateDotRef}
                type="button"
                aria-label="Rate breakdown"
                title="Rate modified — click for breakdown"
                onClick={() => setRatePopOpen((v) => !v)}
                className="w-4 h-4 inline-flex items-center justify-center rounded-full hover:bg-black/5 cursor-pointer shrink-0"
              >
                <span className="w-2 h-2 rounded-full bg-info" />
              </button>
            )}
            <input
              type="text"
              inputMode="decimal"
              aria-label="Rate"
              value={rateText}
              onFocus={(e) => {
                rateFocused.current = true;
                e.target.select();
              }}
              onChange={(e) => setRateText(e.target.value)}
              onBlur={commitRate}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitRate();
                  if (onEnterNewRow) onEnterNewRow();
                }
              }}
              className={clsx(
                'w-24 h-8 px-2 text-right bg-transparent border rounded-[8px] text-[14px] tabular-nums focus:bg-surface focus:border-brand focus:outline-none',
                needsPrice ? 'border-warning bg-[#FEF4E4]/50' : 'border-transparent hover:border-border'
              )}
            />
          </div>
          <Popover
            open={ratePopOpen}
            onClose={() => setRatePopOpen(false)}
            anchorRef={rateDotRef}
            preferredSide="left"
            width={240}
          >
            <div className="p-3 space-y-2 text-[13px] tabular-nums">
              <div className="font-semibold text-ink">Rate breakdown</div>
              <div className="flex justify-between text-muted">
                <span>Base rate</span>
                <span>₹{formatINR(catalogItem?.rate ?? item.baseRate ?? item.rate)}</span>
              </div>
              <div className="flex justify-between text-muted">
                <span>Spec adjust</span>
                <span>{item.specAdjustPct ? `${item.specAdjustPct > 0 ? '+' : ''}${item.specAdjustPct}%` : '0%'}</span>
              </div>
              <div className="flex justify-between font-medium text-ink border-t border-border pt-1.5">
                <span>Current rate</span>
                <span>₹{formatINR(item.rate)}</span>
              </div>
              <Button size="sm" variant="secondary" className="w-full" onClick={resetRateToCatalog}>
                <RotateCcw className="w-3.5 h-3.5" /> Reset rate
              </Button>
            </div>
          </Popover>
        </td>

        {/* Amount */}
        <td className="px-2 py-1.5 w-28 text-right tabular-nums font-semibold text-[14px]">
          {isGift && amount === 0 ? (
            <span className="text-success">Free</span>
          ) : (
            <span className={clsx(item.isOptional && 'line-through text-muted')}>
              ₹{formatINR(amount)}
            </span>
          )}
        </td>

        {/* Row Kebab Menu */}
        <td className="pr-2.5 pl-1 py-1.5 w-10 text-right">
          <KebabMenu
            label={`Actions for ${item.title || 'line'}`}
            size="sm"
            items={[
              {
                label: 'Duplicate',
                icon: <Copy className="w-4 h-4" />,
                shortcut: 'Ctrl+D',
                onClick: onDuplicate,
              },
              {
                label: 'Move to another room',
                icon: <ArrowRightLeft className="w-4 h-4" />,
                onClick: onMovePrompt,
              },
              {
                label: 'Copy to other rooms',
                icon: <Copy className="w-4 h-4" />,
                onClick: onCopyRoomsPrompt,
              },
              {
                label: item.isOptional ? 'Unmark optional' : 'Mark optional',
                onClick: () => onUpdate({ isOptional: !item.isOptional }),
              },
              {
                label: item.isFreeGift ? 'Unmark free gift' : 'Mark as free gift',
                onClick: () => onUpdate({ isFreeGift: !item.isFreeGift }),
              },
              ...(isDesign
                ? [
                    {
                      label: 'Detach from design',
                      icon: <Unlink className="w-4 h-4" />,
                      onClick: onDetachPrompt,
                    },
                  ]
                : []),
              { divider: true },
              {
                label: 'Delete',
                icon: <Trash2 className="w-4 h-4" />,
                danger: true,
                onClick: onDelete,
              },
            ]}
          />
        </td>
      </tr>

      {/* Expanded Details Panel (§10.2) */}
      {expanded && (
        <tr className="bg-[#FAF8F5] border-b border-border">
          <td colSpan={9} className="px-4 py-3">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="md:col-span-2 space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-[12px] font-medium text-muted">
                    Description / bullets (prints on estimate)
                  </label>
                  {catalogItem?.description && (
                    <button
                      type="button"
                      onClick={() => onResetTemplate(catalogItem.description, roomSpec)}
                      className="text-[12px] text-brand hover:underline cursor-pointer"
                    >
                      Reset to catalog template
                    </button>
                  )}
                </div>
                <textarea
                  rows={2}
                  value={item.description || ''}
                  onChange={(e) => onUpdate({ description: e.target.value, descriptionEdited: true })}
                  className="w-full p-2 bg-surface border border-border rounded-input text-[13px]"
                />
              </div>

              <div className="space-y-2">
                <Select
                  label="Unit"
                  size="sm"
                  value={item.unit || 'sqft'}
                  onChange={(unit) => onUpdate({ unit })}
                  options={UNITS}
                />
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex flex-col gap-0.5">
                    <label className="text-[11px] font-medium text-muted">Line discount (₹)</label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={discText}
                      onChange={(e) => setDiscText(e.target.value)}
                      onBlur={() => {
                        const n = Number(discText);
                        onUpdate({ discount: Number.isFinite(n) && n >= 0 ? roundRupee(n) : 0 });
                      }}
                      className="h-9 px-2 bg-surface border border-border rounded-input text-[13px] text-right tabular-nums"
                    />
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <label className="text-[11px] font-medium text-muted">Cost rate (₹)</label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={costText}
                      onChange={(e) => setCostText(e.target.value)}
                      onBlur={() => {
                        const n = Number(costText);
                        onUpdate({ costRate: Number.isFinite(n) && n >= 0 ? roundRupee(n) : 0 });
                      }}
                      className="h-9 px-2 bg-surface border border-border rounded-input text-[13px] text-right tabular-nums"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-medium text-muted">Client remark (prints)</label>
                <input
                  type="text"
                  value={item.clientRemark || ''}
                  onChange={(e) => onUpdate({ clientRemark: e.target.value })}
                  placeholder="Optional note visible to client"
                  className="h-9 px-2.5 bg-surface border border-border rounded-input text-[13px]"
                />
              </div>
              <div className="md:col-span-2 flex flex-col gap-1">
                <label className="text-[12px] font-medium text-muted">Internal note (never prints)</label>
                <input
                  type="text"
                  value={item.internalNote || ''}
                  onChange={(e) => onUpdate({ internalNote: e.target.value })}
                  placeholder="Vendor / site note for your team only"
                  className="h-9 px-2.5 bg-surface border border-border rounded-input text-[13px]"
                />
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

export default QuoteLineRow;
