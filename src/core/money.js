// src/core/money.js — whole-rupee money engine. PURE. No React, no Firebase.
export const roundRupee = (x) => Math.round((Number(x) || 0) + 1e-9);
const r2 = (x) => Math.round((x + Number.EPSILON) * 100) / 100;

// 1231591 -> "12,31,591"
export function formatINR(n) {
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(roundRupee(n));
}

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
const below100 = (n) => (n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : ''));
const below1000 = (n) => {
  const h = Math.floor(n / 100); const r = n % 100;
  return (h ? ONES[h] + ' Hundred' + (r ? ' ' : '') : '') + (r ? below100(r) : '');
};
// 1231591 -> "Rupees Twelve Lakh Thirty One Thousand Five Hundred Ninety One Only"
export function amountInWords(amount) {
  let n = roundRupee(amount);
  if (n <= 0) return 'Rupees Zero Only';
  const parts = [];
  const crore = Math.floor(n / 1e7); n %= 1e7;
  const lakh = Math.floor(n / 1e5); n %= 1e5;
  const thousand = Math.floor(n / 1e3); n %= 1e3;
  if (crore) parts.push(below1000(crore) + ' Crore');
  if (lakh) parts.push(below100(lakh) + ' Lakh');
  if (thousand) parts.push(below100(thousand) + ' Thousand');
  if (n) parts.push(below1000(n));
  return 'Rupees ' + parts.join(' ') + ' Only';
}

// Item: { unit, dims:{length,height,depth}, nos, rate, costRate, discount, isOptional, isFreeGift, includeInTotal }
export function computeItemQuantity(item) {
  const d = item.dims || {};
  const L = Number(d.length) || 0; const H = Number(d.height) || 0;
  const nos = item.nos === undefined || item.nos === null ? 1 : Number(item.nos) || 0;
  switch (item.unit) {
    case 'sqft': return r2(L * (H || 1) * nos);
    case 'sqm': return r2(L * (H || 1) * 0.09290304 * nos);
    case 'rft': return r2(L * nos);
    default: return r2(nos); // nos, set, lumpsum
  }
}
export const computeItemAmount = (item) =>
  Math.max(0, roundRupee(computeItemQuantity(item) * roundRupee(item.rate)) - roundRupee(item.discount || 0));

// Quote: { rooms:[{ id, name, items[], discount, lumpsumOverride, includeInTotal, isAlternative, isFreeGift }],
//          adjustments:{ discountType, discountValue, gstEnabled, gstPercent, extraCharges:[{amount}] }, client:{carpetAreaSqft} }
export function computeTotals(quote) {
  const adj = quote.adjustments || {};
  let subtotal = 0; let freeGiftsTotal = 0; let alternativeTotal = 0; let optionalTotal = 0; let totalCost = 0;
  const rooms = (quote.rooms || []).map((room) => {
    let base = 0; let gifts = 0; let optional = 0; let cost = 0;
    for (const it of room.items || []) {
      const amt = computeItemAmount(it);
      if (it.includeInTotal === false) continue;
      if (it.isOptional) { optional += amt; continue; }
      if (room.isFreeGift || it.isFreeGift) { gifts += amt; continue; }
      base += amt;
      cost += computeItemQuantity(it) * (Number(it.costRate) || 0);
    }
    const hasOverride = room.lumpsumOverride !== null && room.lumpsumOverride !== undefined;
    const roomBase = hasOverride ? roundRupee(room.lumpsumOverride) : base;
    const total = Math.max(0, roomBase - roundRupee(room.discount || 0));
    const kind = room.isFreeGift ? 'gift' : room.isAlternative || room.includeInTotal === false ? 'alternative' : 'included';
    if (kind === 'included') { subtotal += total; totalCost += cost; }
    else if (kind === 'alternative') alternativeTotal += total;
    if (kind !== 'alternative') { freeGiftsTotal += gifts; optionalTotal += optional; } // alternative rooms never leak into totals
    return { id: room.id, name: room.name, kind, total: kind === 'gift' ? gifts : total, optional };
  });
  const discountAmount = adj.discountType === 'fixed'
    ? Math.min(subtotal, roundRupee(adj.discountValue))
    : roundRupee((subtotal * (Number(adj.discountValue) || 0)) / 100);
  const extraChargesTotal = (adj.extraCharges || []).reduce((a, c) => a + roundRupee(c.amount), 0);
  const taxable = Math.max(0, subtotal - discountAmount) + extraChargesTotal;
  const gstAmount = adj.gstEnabled ? roundRupee((taxable * (Number(adj.gstPercent) || 0)) / 100) : 0;
  const grandTotal = roundRupee(taxable + gstAmount);
  const netProfit = taxable - roundRupee(totalCost);
  const area = Number(quote.client && quote.client.carpetAreaSqft) || 0;
  return {
    rooms, subtotal, freeGiftsTotal, alternativeTotal, optionalTotal, discountAmount, extraChargesTotal, taxable, gstAmount, grandTotal,
    totalSavings: discountAmount + freeGiftsTotal,
    totalCost: roundRupee(totalCost), netProfit, marginPercent: taxable > 0 ? Math.round((netProfit / taxable) * 1000) / 10 : 0,
    perSqft: area > 0 ? roundRupee(grandTotal / area) : 0,
  };
}

// Milestones add up to the exact grand total: the last one absorbs the rounding difference when percents sum to 100.
export function paymentMilestones(grandTotal, schedule) {
  const total = (schedule || []).reduce((a, m) => a + (Number(m.percent) || 0), 0);
  let running = 0;
  return (schedule || []).map((m, i) => {
    const isLast = i === schedule.length - 1;
    const amount = isLast && total === 100 ? grandTotal - running : roundRupee((grandTotal * (Number(m.percent) || 0)) / 100);
    running += amount;
    return { label: m.label, percent: m.percent, amount };
  });
}

// Pre-send audit. Returns [{ type, roomId, itemId, message }]
export function auditQuotation(quote) {
  const out = [];
  for (const room of quote.rooms || []) {
    if (room.includeInTotal === false || room.isAlternative) continue;
    for (const it of room.items || []) {
      if (it.includeInTotal === false) continue;
      if (!room.isFreeGift && !it.isFreeGift && !it.isOptional && roundRupee(it.rate) <= 0) out.push({ type: 'zero_rate', roomId: room.id, itemId: it.id, message: (it.title || 'Item') + ' has no rate' });
      if (computeItemQuantity(it) <= 0) out.push({ type: 'zero_qty', roomId: room.id, itemId: it.id, message: (it.title || 'Item') + ' has zero quantity' });
      if (it.needsVerify) out.push({ type: 'needs_verify', roomId: room.id, itemId: it.id, message: (it.title || 'Item') + ' is estimated, please verify' });
    }
    // Check unverified room / wall / opening measurements (§6.6, §10.4)
    const dims = [room.widthFt, room.lengthFt, room.ceilingFt];
    for (const w of room.walls || []) {
      dims.push(w.lengthFt);
      for (const op of w.openings || []) dims.push(op.offsetFt, op.widthFt, op.heightFt);
    }
    const unverifiedDims = dims.filter((d) => d && typeof d === 'object' && d.verified === false).length;
    if (unverifiedDims > 0) {
      out.push({ type: 'unverified_measurements', roomId: room.id, message: (room.name || 'Room') + ' has ' + unverifiedDims + ' unverified measurement(s)' });
    }
  }
  const sched = quote.paymentSchedule || [];
  if (sched.length && sched.reduce((a, m) => a + (Number(m.percent) || 0), 0) !== 100) out.push({ type: 'payment_schedule', message: 'Payment schedule does not add up to 100%' });
  return out;
}
