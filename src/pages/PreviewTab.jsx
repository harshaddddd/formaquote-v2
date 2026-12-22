// src/pages/PreviewTab.jsx — Print-perfect A4 Estimate, Design Appendix, Dimension Schedule, Audit bar, WhatsApp & CSV (§12).
import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import {
  Printer,
  Copy,
  Download,
  GitBranch,
  Eye,
  EyeOff,
  FileSpreadsheet,
} from 'lucide-react';
import { useProjectStore } from '../store/projectStore.js';
import { useAppStore } from '../store/appStore.js';
import { toast } from '../store/toastStore.js';
import {
  computeTotals,
  computeItemQuantity,
  computeItemAmount,
  paymentMilestones,
  amountInWords,
  auditQuotation,
  formatINR,
  roundRupee,
} from '../core/money.js';
import { isWoodworkRoom } from '../core/roomTypes.js';
import {
  buildWhatsAppText,
  buildCSV,
  formatZeroRateLabel,
  formatValidityDate,
  buildDimensionSchedule,
} from '../core/exportUtils.js';
import { getCachedSnapshot } from '../design/snapshot3D.js';
import { validateSavedRoom } from '../design/geometryAdapter.js';
import { Button } from '../ui/Button.jsx';
import { Badge } from '../ui/Badge.jsx';
import { Segmented } from '../ui/Segmented.jsx';
import { KebabMenu } from '../ui/KebabMenu.jsx';
import { AuditBar } from '../components/AuditBar.jsx';
import { StaticElevationSvg } from '../components/StaticElevationSvg.jsx';

export function PreviewTab({ onOpenTerms }) {
  const navigate = useNavigate();
  const project = useProjectStore((s) => s.project);
  const updateRoom = useProjectStore((s) => s.updateRoom);
  const updateLine = useProjectStore((s) => s.updateLine);
  const setActiveRoomId = useProjectStore((s) => s.setActiveRoomId);
  const createRevision = useProjectStore((s) => s.createRevision);

  const allProjects = useAppStore((s) => s.projects);
  const settings = useAppStore((s) => s.settings);

  const [designInPdf, setDesignInPdf] = useState(true);
  const [designView, setDesignView] = useState('3d'); // '3d' | '2d'
  const [detailedSpecs, setDetailedSpecs] = useState(true);
  const [hideRates, setHideRates] = useState(false);

  const totals = useMemo(() => (project ? computeTotals(project) : null), [project]);
  const auditIssues = useMemo(() => {
    if (!project) return [];
    const base = auditQuotation(project);
    const designErrs = [];
    for (const r of project.rooms || []) {
      if (r.includeInTotal === false || r.isAlternative) continue;
      const v = validateSavedRoom(r);
      if (!v.ok) {
        designErrs.push({
          type: 'design_errors',
          roomId: r.id,
          message: `${r.name} has ${v.errors.length} design error(s) — fix in Design Studio before sending`,
        });
      }
    }
    return [...designErrs, ...base];
  }, [project]);

  const siblingRevisions = useMemo(() => {
    if (!project) return [];
    const rootId = project.parentId || project.id;
    return allProjects
      .filter((p) => p.id === rootId || p.parentId === rootId)
      .sort((a, b) => (a.version || 1) - (b.version || 1));
  }, [allProjects, project]);

  // Consolidated woodwork specs across included woodwork rooms (§12 item 3)
  const consolidatedSpecs = useMemo(() => {
    const wwRooms = (project?.rooms || []).filter(
      (r) => isWoodworkRoom(r.type) && !r.isAlternative && !r.isFreeGift && !r.flags?.hideInPdf
    );
    const keys = ['carcass', 'shutter', 'handles', 'hardware', 'countertop', 'backsplash', 'lighting'];
    const rows = [];
    for (const k of keys) {
      const vals = [...new Set(wwRooms.map((r) => r.spec?.[k]).filter(Boolean))];
      if (vals.length > 0) {
        rows.push({
          key: k,
          label: k.charAt(0).toUpperCase() + k.slice(1),
          value: vals.join(' / '),
        });
      }
    }
    return rows;
  }, [project?.rooms]);

  if (!project || !totals) return null;

  const company = settings?.company || {};
  const defaults = settings?.defaults || {};
  const mode = defaults.displayUnit || 'ftin';
  const rooms = project.rooms || [];
  const roomTotalsMap = new Map(totals.rooms.map((r) => [r.id, r]));
  const milestones = paymentMilestones(totals.grandTotal, project.paymentSchedule || []);
  const quoteDate = new Date(project.createdAt || Date.now()).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const validUntil = formatValidityDate(project.createdAt, defaults.validityDays ?? 15);

  const includedRooms = rooms.filter((r) => !r.isFreeGift && !r.isAlternative && r.includeInTotal !== false);
  const giftRooms = rooms.filter((r) => r.isFreeGift);
  const altRooms = rooms.filter((r) => !r.isFreeGift && (r.isAlternative || r.includeInTotal === false));
  const designAppendixRooms = rooms.filter(
    (r) => !r.flags?.hideInPdf && (r.runs || []).length > 0 && validateSavedRoom(r).ok
  );

  const handleCopyWhatsApp = async () => {
    const txt = buildWhatsAppText(project, settings);
    try {
      await navigator.clipboard.writeText(txt);
      toast.success('WhatsApp estimate summary copied');
    } catch {
      toast.error('Clipboard permission blocked');
    }
  };

  const handleExportCSV = () => {
    const csv = buildCSV(project);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.quoteNo || 'estimate'}-v${project.version || 1}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Exported quotation CSV');
  };

  const renderRoomTable = (room) => {
    const rt = roomTotalsMap.get(room.id) || { total: 0 };
    const hidden = Boolean(room.flags?.hideInPdf);
    const woodwork = isWoodworkRoom(room.type);
    let sr = 0;

    return (
      <div
        key={room.id}
        className={clsx(
          'space-y-2 transition-opacity',
          hidden && 'opacity-45 fq-print-hidden'
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-brand/25 pb-1">
          <div>
            <h3 className="text-[15px] font-semibold text-ink">
              {room.name}
              {room.isAlternative && (
                <span className="ml-2 text-[11px] font-medium text-muted uppercase">
                  (Alternative Option — Excluded from Final Estimate)
                </span>
              )}
              {room.isFreeGift && (
                <span className="ml-2 text-[11px] font-medium text-success uppercase">
                  (Complimentary)
                </span>
              )}
            </h3>
            {/* Woodwork specs NEVER print under Civil Work or Free Upgrade (§4, §12) */}
            {woodwork && room.spec && Object.keys(room.spec).length > 0 && (
              <div className="text-[11px] text-muted">
                {Object.entries(room.spec)
                  .filter(([, v]) => Boolean(v))
                  .map(([k, v]) => `${k.charAt(0).toUpperCase() + k.slice(1)}: ${v}`)
                  .join(' · ')}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() =>
              updateRoom(room.id, (r) => ({
                ...r,
                flags: { ...(r.flags || {}), hideInPdf: !r.flags?.hideInPdf },
              }))
            }
            className="no-print inline-flex items-center gap-1 px-2 py-1 rounded-[8px] border border-border bg-canvas hover:bg-surface text-[11px] font-medium text-ink cursor-pointer"
          >
            {hidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            {hidden ? 'Show in PDF' : 'Hide in PDF'}
          </button>
        </div>

        <table className="w-full border-collapse text-[12px]">
          <thead>
            <tr className="bg-[#FAF8F5] border-y border-border text-[11px] font-semibold uppercase text-muted">
              <th className="py-1.5 px-2 w-10 text-left">Sr.</th>
              <th className="py-1.5 px-2 text-left">Items</th>
              <th className="py-1.5 px-2 w-28 text-right">Sq.ft / Qty</th>
              {!hideRates && <th className="py-1.5 px-2 w-24 text-right">Rate</th>}
              {!hideRates && <th className="py-1.5 px-2 w-28 text-right">Total</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {(room.items || []).map((it) => {
              const qty = computeItemQuantity(it);
              const amt = computeItemAmount(it);
              const rate = roundRupee(it.rate);
              const isRealLine = it.includeInTotal !== false && !it.isOptional;
              if (isRealLine) sr += 1;

              return (
                <tr key={it.id} className={clsx('fq-avoid-break', it.isOptional && 'text-muted italic')}>
                  <td className="py-1.5 px-2 align-top tabular-nums text-muted">
                    {isRealLine ? sr : '—'}
                  </td>
                  <td className="py-1.5 px-2 align-top">
                    <div className="font-medium text-ink">
                      {it.title || 'Untitled item'}
                      {it.isOptional && <span className="ml-1.5 text-[10px] uppercase">(Optional)</span>}
                      {!room.isFreeGift && it.isFreeGift && (
                        <span className="ml-1.5 text-[10px] uppercase text-success font-semibold">(Free Gift)</span>
                      )}
                    </div>
                    {detailedSpecs && it.description && (
                      <div className="text-[11px] text-muted mt-0.5 whitespace-pre-line">
                        {it.description}
                      </div>
                    )}
                    {it.clientRemark && (
                      <div className="text-[11px] text-brand mt-0.5">Note: {it.clientRemark}</div>
                    )}
                  </td>
                  <td className="py-1.5 px-2 align-top text-right tabular-nums whitespace-nowrap">
                    <div>
                      {qty} {it.unit}
                    </div>
                    {it.sizeExpr && <div className="text-[10px] text-muted">{it.sizeExpr}</div>}
                  </td>
                  {!hideRates && (
                    <td className="py-1.5 px-2 align-top text-right tabular-nums whitespace-nowrap">
                      {rate <= 0 ? (
                        <span className={room.isFreeGift || it.isFreeGift ? 'text-success font-semibold' : 'text-warning font-semibold'}>
                          {formatZeroRateLabel(room, it)}
                        </span>
                      ) : (
                        `₹${formatINR(rate)}`
                      )}
                    </td>
                  )}
                  {!hideRates && (
                    <td className="py-1.5 px-2 align-top text-right tabular-nums font-medium whitespace-nowrap">
                      {rate <= 0 && amt === 0 ? (
                        <span className={room.isFreeGift || it.isFreeGift ? 'text-success font-semibold' : 'text-warning font-semibold'}>
                          {formatZeroRateLabel(room, it)}
                        </span>
                      ) : (
                        `₹${formatINR(amt)}`
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="bg-[#FAF8F5] border-t border-border font-semibold text-[12px]">
              <td colSpan={hideRates ? 2 : 4} className="py-1.5 px-2 text-right">
                {room.name} Subtotal
                {room.lumpsumOverride !== null && room.lumpsumOverride !== undefined ? ' (Lumpsum)' : ''}
                {Number(room.discount) > 0 ? ` (after ₹${formatINR(room.discount)} discount)` : ''}
              </td>
              <td className="py-1.5 px-2 text-right tabular-nums text-brand">
                {room.isFreeGift && rt.total === 0 ? 'Free' : `₹${formatINR(rt.total)}`}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    );
  };

  return (
    <div className="flex-1 bg-canvas pb-16">
      {/* Non-printing Toolbar (§12) */}
      <div className="no-print sticky top-0 z-20 bg-surface border-b border-border px-4 py-2.5">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={designInPdf ? 'primary' : 'secondary'}
              onClick={() => setDesignInPdf((v) => !v)}
            >
              Design in PDF: {designInPdf ? 'ON' : 'OFF'}
            </Button>

            {designInPdf && (
              <Segmented
                size="sm"
                ariaLabel="Design appendix view"
                value={designView}
                onChange={setDesignView}
                options={[
                  { value: '3d', label: 'View: 3D' },
                  { value: '2d', label: 'View: 2D' },
                ]}
              />
            )}

            <Button
              size="sm"
              variant="secondary"
              onClick={() => setDetailedSpecs((v) => !v)}
            >
              {detailedSpecs ? 'Detailed specs' : 'Compact specs'}
            </Button>

            <Button
              size="sm"
              variant={hideRates ? 'primary' : 'secondary'}
              onClick={() => setHideRates((v) => !v)}
            >
              {hideRates ? 'Show rates' : 'Hide rates'}
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="secondary" onClick={handleCopyWhatsApp}>
              <Copy className="w-4 h-4" /> Copy WhatsApp
            </Button>
            <Button size="sm" variant="primary" onClick={() => window.print()}>
              <Printer className="w-4 h-4" /> Print / PDF
            </Button>
            <KebabMenu
              label="More preview actions"
              size="sm"
              items={[
                {
                  label: 'Create revision (v' + ((project.version || 1) + 1) + ')',
                  icon: <GitBranch className="w-4 h-4" />,
                  onClick: async () => {
                    const rev = await createRevision();
                    if (rev) {
                      toast.success(`Created revision v${rev.version}`);
                      navigate(`/project/${rev.id}/quote`);
                    }
                  },
                },
                {
                  label: 'Export CSV',
                  icon: <FileSpreadsheet className="w-4 h-4" />,
                  onClick: handleExportCSV,
                },
              ]}
            />
          </div>
        </div>
      </div>

      {/* Non-printing Revision Switcher & Pre-Send Audit Bar */}
      <div className="no-print max-w-4xl mx-auto px-4 pt-4 space-y-3">
        {siblingRevisions.length > 1 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[12px] font-semibold uppercase text-muted">Revisions:</span>
            {siblingRevisions.map((rev) => {
              const active = rev.id === project.id;
              const revTotal = computeTotals(rev).grandTotal;
              return (
                <button
                  key={rev.id}
                  type="button"
                  onClick={() => navigate(`/project/${rev.id}/preview`)}
                  className={clsx(
                    'px-3 py-1 rounded-full text-[12px] font-medium border tabular-nums cursor-pointer transition-colors',
                    active
                      ? 'bg-brand text-white border-brand'
                      : 'bg-surface text-ink border-border hover:border-brand'
                  )}
                >
                  v{rev.version || 1} · ₹{formatINR(revTotal)}
                </button>
              );
            })}
          </div>
        )}

        <AuditBar
          issues={auditIssues}
          onFixRate={(roomId, itemId, rate) => {
            updateLine(roomId, itemId, { rate, rateOverridden: true });
            toast.success(`Updated rate to ₹${formatINR(rate)}`);
          }}
          onFixQty={(roomId, itemId, patch) => {
            updateLine(roomId, itemId, patch);
            toast.success('Updated quantity');
          }}
          onVerify={(roomId, itemId) => {
            updateLine(roomId, itemId, { needsVerify: false });
            toast.success('Verified item');
          }}
          onFixSchedule={onOpenTerms}
          onOpenDesign={(roomId) => {
            if (roomId) setActiveRoomId(roomId);
            navigate(`/project/${project.id}/design`);
          }}
        />
      </div>

      {/* Print-Perfect A4 Estimate Sheet (§12 items 1 to 8) */}
      <div className="max-w-4xl mx-auto px-4 py-6 print:p-0 print:max-w-none">
        <article className="fq-a4-sheet bg-surface border border-border rounded-card shadow-sm p-6 md:p-10 space-y-6 print:border-0 print:shadow-none print:rounded-none print:p-0">
          {/* 1. Studio Header & ESTIMATE Meta */}
          <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-brand pb-4">
            <div className="flex items-start gap-3">
              {company.logoDataUrl && (
                <img
                  src={company.logoDataUrl}
                  alt={company.name || 'Studio logo'}
                  className="h-14 w-auto object-contain"
                />
              )}
              <div>
                <h1 className="text-[22px] font-semibold text-brand leading-tight">
                  {company.name || 'Mak Tech Kitchen'}
                </h1>
                {company.tagline && <div className="text-[12px] text-muted">{company.tagline}</div>}
                <div className="text-[12px] text-ink mt-1">
                  {[company.address, company.phone, company.email].filter(Boolean).join(' · ')}
                </div>
                {company.gstin && (
                  <div className="text-[11px] text-muted font-medium">GSTIN: {company.gstin}</div>
                )}
              </div>
            </div>

            <div className="text-right tabular-nums">
              <div className="text-[20px] font-semibold tracking-wider text-ink">ESTIMATE</div>
              <div className="text-[13px] font-semibold text-brand">
                {project.quoteNo}
                {project.version > 1 ? ` (v${project.version})` : ''}
              </div>
              <div className="text-[12px] text-muted mt-0.5">Date: {quoteDate}</div>
              <div className="text-[12px] text-muted">Valid until: {validUntil}</div>
            </div>
          </header>

          {/* 2. Customer & Site Box */}
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#FAF8F5] border border-border rounded-[10px] p-4 text-[13px]">
            <div>
              <div className="text-[11px] font-semibold uppercase text-muted">Prepared for</div>
              <div className="text-[15px] font-semibold text-ink mt-0.5">
                {project.client?.name || 'Valued Client'}
              </div>
              {project.client?.phone && <div className="text-muted tabular-nums">{project.client.phone}</div>}
              {project.client?.email && <div className="text-muted">{project.client.email}</div>}
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase text-muted">Site &amp; Property</div>
              <div className="text-ink mt-0.5">
                {[project.client?.propertyType, project.client?.bhk, project.client?.carpetAreaSqft ? `${project.client.carpetAreaSqft} sq.ft` : '']
                  .filter(Boolean)
                  .join(' · ') || 'Residential Interior'}
              </div>
              {project.client?.address && <div className="text-muted">{project.client.address}</div>}
            </div>
          </section>

          {/* 3. Specifications & Brands Grid */}
          {consolidatedSpecs.length > 0 && (
            <section className="fq-avoid-break space-y-2">
              <h2 className="text-[13px] font-semibold uppercase tracking-wide text-muted">
                Material Specifications &amp; Brands
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[12px]">
                {consolidatedSpecs.map((sp) => (
                  <div key={sp.key} className="border border-border rounded-[8px] px-3 py-2 bg-white">
                    <div className="text-[10px] uppercase text-muted font-semibold">{sp.label}</div>
                    <div className="font-medium text-ink mt-0.5">{sp.value}</div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 4. Room Tables */}
          <section className="space-y-6">
            {includedRooms.map((room) => renderRoomTable(room))}
          </section>

          {/* 5. Complimentary / Free Gifts & Alternative Options */}
          {giftRooms.length > 0 && (
            <section className="space-y-4 pt-2">
              {giftRooms.map((room) => renderRoomTable(room))}
            </section>
          )}

          {altRooms.length > 0 && (
            <section className="space-y-4 pt-2 border-t border-dashed border-border">
              {altRooms.map((room) => renderRoomTable(room))}
            </section>
          )}

          {/* 6. Summary Grid + Amount in Words + Big Savings Banner */}
          <section className="fq-avoid-break border-t-2 border-brand pt-4 grid grid-cols-1 md:grid-cols-12 gap-5">
            <div className="md:col-span-7 space-y-3">
              <div className="text-[12px] font-semibold uppercase text-muted">Room-wise Summary</div>
              <div className="space-y-1 text-[13px] tabular-nums">
                {totals.rooms
                  .filter((r) => r.kind === 'included')
                  .map((r) => (
                    <div key={r.id} className="flex justify-between border-b border-border/50 pb-1">
                      <span>{r.name}</span>
                      <span className="font-medium">₹{formatINR(r.total)}</span>
                    </div>
                  ))}
              </div>

              <div className="bg-[#FAF8F5] border border-border rounded-[8px] p-3 text-[12px]">
                <span className="text-muted">Amount in words: </span>
                <strong className="text-ink">{amountInWords(totals.grandTotal)}</strong>
              </div>

              {totals.totalSavings > 0 && (
                <div className="bg-[#E6F4EC] border border-[#C2E3CF] text-[#1F5C39] rounded-[8px] px-3.5 py-2.5 text-[14px] font-semibold tabular-nums">
                  Big savings of ₹{formatINR(totals.totalSavings)}/-
                </div>
              )}
            </div>

            <div className="md:col-span-5 bg-[#FAF8F5] border border-border rounded-[10px] p-4 space-y-2 text-[13px] tabular-nums self-start">
              <div className="flex justify-between">
                <span className="text-muted">Subtotal</span>
                <span className="font-medium">₹{formatINR(totals.subtotal)}</span>
              </div>
              {totals.discountAmount > 0 && (
                <div className="flex justify-between text-success">
                  <span>
                    Discount
                    {project.adjustments?.discountType === 'percent'
                      ? ` (${project.adjustments.discountValue}%)`
                      : ''}
                  </span>
                  <span className="font-medium">- ₹{formatINR(totals.discountAmount)}</span>
                </div>
              )}
              {totals.extraChargesTotal > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted">Extra charges</span>
                  <span className="font-medium">+ ₹{formatINR(totals.extraChargesTotal)}</span>
                </div>
              )}
              {project.adjustments?.gstEnabled && (
                <div className="flex justify-between">
                  <span className="text-muted">GST ({project.adjustments.gstPercent || 18}%)</span>
                  <span className="font-medium">+ ₹{formatINR(totals.gstAmount)}</span>
                </div>
              )}
              <div className="border-t-2 border-brand pt-2 mt-2 flex justify-between items-baseline">
                <span className="text-[14px] font-semibold text-ink">Final Estimate</span>
                <span className="text-[20px] font-semibold text-brand">
                  ₹{formatINR(totals.grandTotal)}
                </span>
              </div>
              {totals.freeGiftsTotal > 0 && (
                <div className="flex justify-between text-[12px] text-success pt-1">
                  <span>Complimentary gifts included</span>
                  <span>₹{formatINR(totals.freeGiftsTotal)}</span>
                </div>
              )}
              {totals.alternativeTotal > 0 && (
                <div className="flex justify-between text-[12px] text-muted">
                  <span>Alternative options (excluded)</span>
                  <span>₹{formatINR(totals.alternativeTotal)}</span>
                </div>
              )}
            </div>
          </section>

          {/* 7. Payment Schedule (balanced to exact Final Estimate) */}
          {milestones.length > 0 && (
            <section className="fq-avoid-break space-y-2">
              <h2 className="text-[13px] font-semibold uppercase tracking-wide text-muted">
                Payment Schedule
              </h2>
              <table className="w-full border-collapse text-[12px] border border-border">
                <thead>
                  <tr className="bg-[#FAF8F5] border-b border-border text-[11px] uppercase text-muted">
                    <th className="py-1.5 px-3 text-left">Stage</th>
                    <th className="py-1.5 px-3 w-20 text-right">%</th>
                    <th className="py-1.5 px-3 w-32 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {milestones.map((m, idx) => (
                    <tr key={idx}>
                      <td className="py-1.5 px-3">{m.label}</td>
                      <td className="py-1.5 px-3 text-right tabular-nums">{m.percent}%</td>
                      <td className="py-1.5 px-3 text-right tabular-nums font-semibold">
                        ₹{formatINR(m.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {/* 8. Inclusions, Exclusions, Terms & Acceptance Signatory */}
          <section className="fq-avoid-break grid grid-cols-1 sm:grid-cols-2 gap-4 text-[12px]">
            <div className="border border-border rounded-[8px] p-3.5 space-y-1.5">
              <div className="font-semibold uppercase text-[11px] text-success">Inclusions</div>
              <ul className="list-disc list-inside space-y-1 text-ink">
                {(project.inclusions || []).map((inc, i) => (
                  <li key={i}>{inc}</li>
                ))}
              </ul>
            </div>
            <div className="border border-border rounded-[8px] p-3.5 space-y-1.5">
              <div className="font-semibold uppercase text-[11px] text-muted">Exclusions</div>
              <ul className="list-disc list-inside space-y-1 text-ink">
                {(project.exclusions || []).map((exc, i) => (
                  <li key={i}>{exc}</li>
                ))}
              </ul>
            </div>
          </section>

          {(project.terms || []).length > 0 && (
            <section className="fq-avoid-break space-y-1.5 text-[12px]">
              <div className="font-semibold uppercase text-[11px] text-muted">Terms &amp; Conditions</div>
              <ol className="list-decimal list-inside space-y-1 text-muted">
                {project.terms.map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ol>
            </section>
          )}

          <footer className="fq-avoid-break pt-6 mt-4 border-t border-border grid grid-cols-2 gap-8 text-[12px]">
            <div>
              <div className="h-12 border-b border-border" />
              <div className="mt-1.5 font-semibold text-ink">Client Acceptance</div>
              <div className="text-muted">{project.client?.name || ''}</div>
            </div>
            <div className="text-right">
              <div className="h-12 border-b border-border" />
              <div className="mt-1.5 font-semibold text-ink">Authorised Signatory</div>
              <div className="text-muted">{company.name || 'Mak Tech Kitchen'}</div>
            </div>
          </footer>

          {/* DESIGN APPENDIX & DIMENSION SCHEDULE (§12) */}
          {designInPdf && designAppendixRooms.length > 0 && (
            <section className="fq-page-break pt-6 space-y-8 border-t-2 border-brand">
              <div>
                <h2 className="text-[18px] font-semibold text-brand">
                  Design Concept Appendix &amp; Dimension Schedule
                </h2>
                <p className="text-[12px] text-muted">
                  Production-ready module measurements matching every billed line above.
                </p>
              </div>

              {designAppendixRooms.map((room) => {
                const snap3d = designView === '3d' ? getCachedSnapshot(room, 'iso') : null;
                const schedule = buildDimensionSchedule(room, mode);
                return (
                  <div key={room.id} className="space-y-4 pb-6 border-b border-border last:border-b-0">
                    <h3 className="text-[15px] font-semibold text-ink">{room.name}</h3>

                    {/* 3D Iso Snapshot (if View: 3D & cached) */}
                    {designView === '3d' && (
                      <div className="fq-avoid-break">
                        {snap3d ? (
                          <img
                            src={snap3d}
                            alt={`${room.name} 3D view`}
                            className="w-full max-h-80 object-contain rounded-[8px] border border-border bg-[#EAE6DF]"
                          />
                        ) : (
                          <div className="no-print text-[12px] text-muted bg-canvas border border-border rounded-[8px] px-3 py-2 flex items-center justify-between">
                            <span>Open {room.name} in 3D view once to embed its 3D snapshot here (showing 2D elevations below).</span>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setActiveRoomId(room.id);
                                navigate(`/project/${project.id}/design`);
                              }}
                            >
                              Open 3D
                            </Button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Front Elevation of Each Wall */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {(room.runs || []).map((run) => (
                        <div key={run.id} className="fq-avoid-break">
                          <StaticElevationSvg run={run} room={room} mode={mode} />
                        </div>
                      ))}
                    </div>

                    {/* Dimension Schedule Table */}
                    {schedule.length > 0 && (
                      <table className="w-full border-collapse text-[11px] border border-border">
                        <thead>
                          <tr className="bg-[#FAF8F5] border-b border-border text-[10px] uppercase text-muted">
                            <th className="py-1.5 px-2 text-left">Wall</th>
                            <th className="py-1.5 px-2 text-left">Row</th>
                            <th className="py-1.5 px-2 text-left">Module</th>
                            <th className="py-1.5 px-2 text-left">W × H × D</th>
                            <th className="py-1.5 px-2 text-left">Parts</th>
                            <th className="py-1.5 px-2 text-right">Billed</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {schedule.map((row) => (
                            <tr key={row.id} className="fq-avoid-break">
                              <td className="py-1 px-2 text-muted">{row.wall}</td>
                              <td className="py-1 px-2 capitalize text-muted">{row.row}</td>
                              <td className="py-1 px-2 font-medium text-ink">{row.name}</td>
                              <td className="py-1 px-2 tabular-nums">{row.sizeLabel}</td>
                              <td className="py-1 px-2 text-muted">{row.partsLabel}</td>
                              <td className="py-1 px-2 text-right tabular-nums font-medium">{row.billedLabel}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                );
              })}
            </section>
          )}
        </article>
      </div>
    </div>
  );
}

export default PreviewTab;
