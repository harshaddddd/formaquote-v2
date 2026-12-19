// src/core/exportUtils.js — WhatsApp text builder, CSV exporter, Free/TBD printing rule, Dimension Schedule (§12). PURE.
import {
  computeTotals,
  computeItemQuantity,
  computeItemAmount,
  formatINR,
  roundRupee,
} from './money.js';
import { formatLength, r2 } from './measure.js';
import { getModuleDef } from './moduleCatalog.js';

// §12 Printing rule: zero-rate line prints "Free" ONLY if room or line is a free gift, otherwise "TBD".
export function formatZeroRateLabel(room, item) {
  if (room?.isFreeGift || item?.isFreeGift) return 'Free';
  return 'TBD';
}

export function formatValidityDate(createdAtIso, validityDays = 15) {
  const base = Date.parse(createdAtIso || '') || Date.now();
  const d = new Date(base + (Number(validityDays) || 15) * 86400 * 1000);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function buildWhatsAppText(project, settings = {}) {
  const t = computeTotals(project);
  const company = settings.company || {};
  const defaults = settings.defaults || {};
  const validUntil = formatValidityDate(project.createdAt, defaults.validityDays ?? 15);

  const lines = [
    `Hello ${project.client?.name || 'Sir / Madam'},`,
    `Here is the interior estimate (${project.quoteNo}${
      project.version > 1 ? ` v${project.version}` : ''
    }) from ${company.name || 'Mak Tech Kitchen'}:`,
    '',
  ];

  for (const r of t.rooms.filter((x) => x.kind === 'included')) {
    lines.push(`• ${r.name}: ₹${formatINR(r.total)}`);
  }

  if (t.freeGiftsTotal > 0) {
    lines.push('', `Complimentary Free Gifts worth: ₹${formatINR(t.freeGiftsTotal)}`);
  }
  if (t.discountAmount > 0) {
    lines.push(`Discount: -₹${formatINR(t.discountAmount)}`);
  }
  if (t.extraChargesTotal > 0) {
    lines.push(`Extra charges: ₹${formatINR(t.extraChargesTotal)}`);
  }
  if (project.adjustments?.gstEnabled && t.gstAmount > 0) {
    lines.push(`GST (${project.adjustments.gstPercent || 18}%): ₹${formatINR(t.gstAmount)}`);
  }

  lines.push('', `Final Estimate: ₹${formatINR(t.grandTotal)}/-`);
  if (t.totalSavings > 0) {
    lines.push(`Big savings of ₹${formatINR(t.totalSavings)}/-`);
  }
  lines.push(`Valid until: ${validUntil}`);

  const contact = [company.name || 'Mak Tech Kitchen', company.phone, company.address]
    .filter(Boolean)
    .join(' · ');
  if (contact) lines.push('', contact);

  return lines.join('\n');
}

function csvEscape(val) {
  const s = String(val === null || val === undefined ? '' : val);
  if (/[",\r\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}

export function buildCSV(project) {
  const header = ['Room', 'Title', 'Size', 'Qty', 'Unit', 'Rate', 'Amount', 'Status'];
  const rows = [header.join(',')];

  for (const room of project?.rooms || []) {
    for (const item of room.items || []) {
      const qty = computeItemQuantity(item);
      const amt = computeItemAmount(item);
      const rate = roundRupee(item.rate);
      const status =
        room.isFreeGift || item.isFreeGift
          ? 'Free Gift'
          : room.isAlternative
          ? 'Alternative'
          : item.isOptional
          ? 'Optional'
          : 'Included';
      rows.push(
        [
          room.name,
          item.title,
          item.sizeExpr || (item.dims?.length ? `${item.dims.length}x${item.dims.height || 1}` : ''),
          qty,
          item.unit,
          rate,
          amt,
          status,
        ]
          .map(csvEscape)
          .join(',')
      );
    }
  }
  return rows.join('\r\n');
}

// Production-ready Dimension Schedule rows for a room (§12)
export function buildDimensionSchedule(room, mode = 'ftin') {
  const out = [];
  for (const run of room?.runs || []) {
    const wallLabel = `Wall ${run.wall || 'N'}`;
    for (const [rowName, mods] of Object.entries(run.rows || {})) {
      for (const m of mods || []) {
        if (!m || m.kind === 'gap') continue;
        const def = getModuleDef(m.kind);
        const W = Number(m.width ?? def.w) || 0;
        const H = Number(m.height ?? def.h) || 0;
        const D = Number(m.depth ?? def.d) || 0;
        const area = r2(W * (def.billing?.bedArea ? D : def.billing?.billingHeight || H));
        const partsSummary = [];
        if (m.parts?.drawers) partsSummary.push(`${m.parts.drawers} drawers`);
        if (m.parts?.baskets) partsSummary.push(`${m.parts.baskets} baskets`);
        if (m.parts?.doors) partsSummary.push(`${m.parts.doors} doors`);
        if (m.parts?.glassDoors) partsSummary.push(`${m.parts.glassDoors} glass doors`);
        out.push({
          id: m.id,
          wall: wallLabel,
          row: rowName,
          name: def.name,
          sizeLabel: `${formatLength(W, mode)} × ${formatLength(H, mode)} × ${formatLength(D, mode)}`,
          billedLabel:
            def.billing?.type === 'none'
              ? 'Visual only'
              : def.billing?.count
              ? '1 nos'
              : `${area} sq.ft`,
          partsLabel: partsSummary.join(', ') || '—',
        });
      }
    }
  }
  return out;
}
