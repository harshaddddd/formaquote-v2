// scripts/test-money.js
import { computeItemQuantity, computeItemAmount, computeTotals, paymentMilestones, auditQuotation, formatINR, amountInWords, roundRupee } from '../src/core/money.js';

let pass = 0; let fail = 0;
const eq = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); ok ? pass++ : fail++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '  got ' + JSON.stringify(got) + ' want ' + JSON.stringify(want))); };

const I = (title, unit, qty, rate, extra) => ({ id: title, title, unit, dims: unit === 'sqft' ? { length: qty, height: 1, depth: 0 } : {}, nos: unit === 'sqft' ? 1 : qty, rate, costRate: 0, discount: 0, ...(extra || {}) });
const room = (id, name, items, extra) => ({ id, name, items, discount: 0, lumpsumOverride: null, includeInTotal: true, isAlternative: false, isFreeGift: false, ...(extra || {}) });

// --- Dhanori 3BHK at Rate Card 2026 (whole-rupee rounding on every line) ---
const dhanori = {
  rooms: [
    room('liv', 'Living / Lobby', [I('safety door', 'nos', 1, 42950), I('paneling', 'sqft', 36, 850), I('shoe rack', 'sqft', 17.5, 1415), I('seating', 'sqft', 4, 1415), I('tv', 'sqft', 63, 1300), I('hidden door', 'nos', 1, 40700)]),
    room('kit', 'Modular Kitchen (Hafele)', [I('matrixbox', 'nos', 5, 7700), I('gallery', 'nos', 4, 1355), I('cutlery', 'nos', 1, 1695), I('carcass', 'sqft', 72, 960), I('shutter', 'sqft', 45, 850), I('top', 'sqft', 38, 1415), I('loft', 'sqft', 31.5, 960), I('profile', 'nos', 2, 4745), I('wicker', 'nos', 2, 5100), I('quartz', 'lumpsum', 1, 37300), I('demolition', 'lumpsum', 1, 10150)]),
    room('ext', 'Kitchen extras', [I('plumbing', 'lumpsum', 1, 5100), I('crockery', 'sqft', 18.2, 1415), I('glass door', 'nos', 1, 7900), I('breakfast', 'sqft', 8, 1525)]),
    room('mb', 'M. Bedroom', [I('wardrobe', 'sqft', 42, 1750), I('loft', 'sqft', 20, 850), I('bed', 'sqft', 39, 1185), I('side', 'nos', 1, 7700), I('headboard', 'sqft', 28, 1175), I('study', 'sqft', 14, 1415), I('shelves', 'lumpsum', 1, 5100)]),
    room('gr', 'Guest Room', [I('wardrobe', 'sqft', 28, 1750), I('loft', 'sqft', 24, 850), I('bed', 'sqft', 39, 1185), I('side', 'nos', 2, 7700)]),
    room('br', 'Bedroom', [I('wardrobe', 'sqft', 28, 1750), I('loft', 'sqft', 15, 850), I('bed', 'sqft', 18, 1185), I('side', 'nos', 1, 7700)]),
    room('civ', 'Painting, Light Point, False Ceiling', [I('painting', 'lumpsum', 1, 84750), I('false ceiling', 'sqft', 840, 79), I('light point', 'nos', 88, 850)]),
    room('free', 'Free Upgrade', [I('fabric laminate', 'lumpsum', 1, 0), I('deep cleaning', 'lumpsum', 1, 0)], { isFreeGift: true }),
  ],
  adjustments: { discountType: 'percent', discountValue: 0, gstEnabled: false, gstPercent: 18, extraCharges: [] },
  client: { carpetAreaSqft: 1050 },
};
const t = computeTotals(dhanori);
const byId = Object.fromEntries(t.rooms.map((r) => [r.id, r.total]));
eq('Living', byId.liv, 226573);
eq('Kitchen', byId.kit, 304135);
eq('Kitchen extras', byId.ext, 50953);
eq('M. Bedroom', byId.mb, 202225);
eq('Guest Room', byId.gr, 131015);
eq('Bedroom', byId.br, 90780);
eq('Civil block', byId.civ, 225910);
eq('Grand total (no discount, no GST)', t.grandTotal, 1231591);
eq('Amount in words', amountInWords(t.grandTotal), 'Rupees Twelve Lakh Thirty One Thousand Five Hundred Ninety One Only');
eq('Indian grouping', formatINR(1231591), '12,31,591');
eq('Rs per sqft on 1050 sqft', t.perSqft, 1173);

const d2 = computeTotals({ ...dhanori, adjustments: { discountType: 'percent', discountValue: 10, gstEnabled: true, gstPercent: 18, extraCharges: [{ amount: 5000 }] } });
eq('10% discount', d2.discountAmount, 123159);
eq('taxable = subtotal - discount + extra', d2.taxable, 1231591 - 123159 + 5000);
eq('GST 18%', d2.gstAmount, 200418);
eq('Grand with discount+GST+extra', d2.grandTotal, 1113432 + 200418);
const ms = paymentMilestones(d2.grandTotal, [{ label: 'a', percent: 10 }, { label: 'b', percent: 40 }, { label: 'c', percent: 40 }, { label: 'd', percent: 10 }]);
eq('Milestones add up to grand total exactly', ms.reduce((a, m) => a + m.amount, 0), d2.grandTotal);
eq('fixed discount capped at subtotal', computeTotals({ ...dhanori, adjustments: { discountType: 'fixed', discountValue: 99999999 } }).discountAmount, 1231591);

// --- Rohit Sir sample: free gifts + 10% discount, no GST ---
const rohit = {
  rooms: [
    room('k', 'Modular Kitchen (Sleek brand)', [I('matrixbox', 'nos', 5, 6240), I('tandem carcass', 'sqft', 82, 326), I('hinge', 'nos', 38, 320), I('shutter', 'sqft', 44.5, 1020), I('top', 'sqft', 40, 1450), I('profile', 'nos', 2, 3500), I('loft', 'sqft', 35.5, 1150), I('handle', 'nos', 2, 1400), I('pantry', 'sqft', 14, 1550), I('wicker', 'nos', 2, 4500),
      I('chimney', 'nos', 1, 25000, { isFreeGift: true }), I('cutlery', 'nos', 1, 2250, { isFreeGift: true }), I('thali', 'nos', 2, 500, { isFreeGift: true })]),
    room('c', 'Civil work', [I('platform', 'lumpsum', 1, 21500), I('demolition', 'lumpsum', 1, 4500), I('balcony', 'lumpsum', 1, 20500)]),
  ],
  adjustments: { discountType: 'percent', discountValue: 10, gstEnabled: false, extraCharges: [] },
};
const r = computeTotals(rohit);
eq('Rohit kitchen (gifts excluded)', r.rooms[0].total, 254807);
eq('Rohit civil', r.rooms[1].total, 46500);
eq('Rohit subtotal', r.subtotal, 301307);
eq('Rohit free gifts', r.freeGiftsTotal, 28250);
eq('Rohit discount (whole rupee)', r.discountAmount, 30131);
eq('Rohit FINAL ESTIMATE', r.grandTotal, 271176);
eq('Rohit Big savings', r.totalSavings, 58381);

// --- items, optional, lumpsum override, audit ---
eq('sqft qty', computeItemQuantity({ unit: 'sqft', dims: { length: 11.5, height: 2.5 }, nos: 1 }), 28.75);
eq('single number sqft', computeItemQuantity({ unit: 'sqft', dims: { length: 38.75, height: 1 }, nos: 1 }), 38.75);
eq('rft qty', computeItemQuantity({ unit: 'rft', dims: { length: 10.5 }, nos: 2 }), 21);
eq('line amount minus line discount', computeItemAmount({ unit: 'nos', nos: 2, rate: 1000, discount: 500 }), 1500);
const opt = computeTotals({ rooms: [room('x', 'X', [I('a', 'nos', 1, 1000), I('b', 'nos', 1, 400, { isOptional: true })])], adjustments: {} });
eq('optional excluded from subtotal', [opt.subtotal, opt.optionalTotal], [1000, 400]);
eq('lumpsum override replaces room sum', computeTotals({ rooms: [room('x', 'X', [I('a', 'nos', 1, 1000)], { lumpsumOverride: 5000 })], adjustments: {} }).subtotal, 5000);
eq('alternative room excluded', computeTotals({ rooms: [room('x', 'X', [I('a', 'nos', 1, 1000)]), room('y', 'Y', [I('b', 'nos', 1, 9000)], { isAlternative: true })], adjustments: {} }).subtotal, 1000);
const alt = computeTotals({ rooms: [room('y', 'Y', [I('g', 'nos', 1, 500, { isFreeGift: true }), I('o', 'nos', 1, 300, { isOptional: true })], { isAlternative: true })], adjustments: {} });
eq('alternative room gifts and optionals do not leak', [alt.freeGiftsTotal, alt.optionalTotal], [0, 0]);
const au = auditQuotation({ rooms: [room('x', 'X', [I('zero', 'nos', 1, 0), I('noq', 'nos', 0, 100), I('ok', 'nos', 1, 100, { needsVerify: true })])], paymentSchedule: [{ percent: 60 }, { percent: 30 }] });
eq('audit finds zero_rate, zero_qty, needs_verify, payment_schedule', au.map((a) => a.type), ['zero_rate', 'zero_qty', 'needs_verify', 'payment_schedule']);
eq('words small', amountInWords(100), 'Rupees One Hundred Only');
eq('words crore', amountInWords(12345678), 'Rupees One Crore Twenty Three Lakh Forty Five Thousand Six Hundred Seventy Eight Only');
eq('words zero', amountInWords(0), 'Rupees Zero Only');
eq('roundRupee half up', roundRupee(24762.5), 24763);

console.log('\n' + (fail ? fail + ' FAILED' : 'ALL ' + pass + ' PASSED'));
process.exit(fail ? 1 : 0);
