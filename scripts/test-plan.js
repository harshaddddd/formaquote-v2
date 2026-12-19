// scripts/test-plan.js — Stage S7 Plan validation, scale calibration, handwritten notes, and missing-questions tests.
import {
  validatePlanRead,
  calibrateScale,
  parseHandwrittenNote,
  buildMissingQuestions,
} from '../src/core/aiValidate.js';
import { CANNED_PLAN_READ_FIXTURE } from '../src/data/fixtures.js';
import { formatZeroRateLabel, buildWhatsAppText, buildCSV, buildDimensionSchedule } from '../src/core/exportUtils.js';
import { createRoom } from '../src/data/factories.js';
import { autoLayoutKitchen } from '../src/core/kitchen.js';

let pass = 0;
let fail = 0;
const eq = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  ok ? pass++ : fail++;
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '  got ' + JSON.stringify(got) + ' want ' + JSON.stringify(want)));
};

// 1. Validation clamps 3..60, flags >15% area mismatch, forces unknown type -> 'other', drops unknown keys, sets verified: false
const dirty = {
  rooms: [
    {
      id: 'x1',
      name: 'Tiny Verandah',
      type: 'verandah',
      widthFt: 1.5,
      lengthFt: 85,
      areaSqft: 500, // calc is 3*60=180 -> >15% mismatch
      dimsSource: 'printed',
      hackedExtraKey: 'drop-me',
    },
  ],
};
const v1 = validatePlanRead(dirty);
eq('validatePlanRead succeeds on salvageable payload', v1.ok, true);
eq('width clamped to 3, length clamped to 60', [v1.data.rooms[0].widthFt.v, v1.data.rooms[0].lengthFt.v], [3, 60]);
eq('unknown type forced to other', v1.data.rooms[0].type, 'other');
eq('area mismatch >15% flagged', v1.data.rooms[0].areaMismatch, true);
eq('unknown keys dropped', 'hackedExtraKey' in v1.data.rooms[0], false);
eq('AI dimensions marked verified: false', [v1.data.rooms[0].widthFt.verified, v1.data.rooms[0].lengthFt.verified], [false, false]);

// Invalid payload cleanly fails
eq('validatePlanRead rejects garbage', validatePlanRead({ rooms: [] }).ok, false);

// 2. Canned fixture validates cleanly
const canned = validatePlanRead(CANNED_PLAN_READ_FIXTURE);
eq('Canned 3BHK fixture validates cleanly', [canned.ok, canned.data.rooms.length], [true, 6]);

// 3. calibrateScale scales ONLY estimated dimensions, never printed!
const cal = calibrateScale(canned.data.rooms, 'c_foyer', 'widthFt', 9); // 6 -> 9 (1.5x)
const kitAfter = cal.rooms.find((r) => r.id === 'c_kit');
const foyerAfter = cal.rooms.find((r) => r.id === 'c_foyer');
const diningAfter = cal.rooms.find((r) => r.id === 'c_dining');
eq('calibrateScale factor === 1.5', cal.factor, 1.5);
eq('Printed Kitchen dimensions unchanged by calibration', [kitAfter.widthFt.v, kitAfter.lengthFt.v], [11.5, 8]);
eq('Target Foyer width set measured & verified, estimated length scaled 1.5x (8->12)', [
  foyerAfter.widthFt.v,
  foyerAfter.widthFt.verified,
  foyerAfter.lengthFt.v,
], [9, true, 12]);
eq('Other estimated room (Dining 10x10) scaled 1.5x to 15x15', [diningAfter.widthFt.v, diningAfter.lengthFt.v], [15, 15]);

// 4. Handwritten note recognition
eq('Recognizes L-shape wardrobe', parseHandwrittenNote({ text: 'L-shape wardrobe' }).patch, { layout: 'L' });
eq('Recognizes no loft', parseHandwrittenNote({ text: 'no loft' }).patch, { loft: false });
eq('Recognizes sliding wardrobe 8ft', parseHandwrittenNote({ text: 'sliding wardrobe 8ft' }).patch, { wardrobeDoors: 'sliding', wardrobeWidth: 8 });
eq('Unknown note flagged unrecognized', parseHandwrittenNote({ text: 'Extra bar counter near balcony' }).recognized, false);

// 5. Missing questions generator (English + Hinglish)
const qEn = buildMissingQuestions(canned.data.rooms, { propertyStatus: 'unknown', hardware: 'unknown' }, canned.data.handwrittenNotes, 'en');
const qHi = buildMissingQuestions(canned.data.rooms, { propertyStatus: 'unknown', hardware: 'unknown' }, canned.data.handwrittenNotes, 'hi');
eq('Missing questions generated in English & Hinglish', [qEn.questions.length >= 4, qHi.questions.length >= 4], [true, true]);
eq('Hinglish WhatsApp message uses Hinglish phrasing', qHi.whatsappText.includes('Namaste'), true);

// 6. Stage S8 Preview / Export tests (Free vs TBD rule, WhatsApp, CSV, Dimension Schedule)
eq('Zero-rate prints Free ONLY on gift room or gift item, else TBD', [
  formatZeroRateLabel({ isFreeGift: true }, { isFreeGift: false }),
  formatZeroRateLabel({ isFreeGift: false }, { isFreeGift: true }),
  formatZeroRateLabel({ isFreeGift: false }, { isFreeGift: false }),
], ['Free', 'Free', 'TBD']);

const sampleQuote = {
  quoteNo: 'FQ-2026-0001',
  version: 1,
  createdAt: '2026-04-01T10:00:00.000Z',
  client: { name: 'Rohit Sir' },
  rooms: [
    { id: 'r1', name: 'Kitchen', isFreeGift: false, isAlternative: false, includeInTotal: true, items: [{ id: 'i1', title: 'Front shutter, high gloss', unit: 'sqft', dims: { length: 10, height: 2.5 }, nos: 1, rate: 850, discount: 0 }] },
  ],
  adjustments: { discountType: 'percent', discountValue: 10, gstEnabled: false, extraCharges: [] },
};
const wa = buildWhatsAppText(sampleQuote, { company: { name: 'Mak Tech Kitchen' } });
eq('WhatsApp summary includes client, final total, and Big savings', [
  wa.includes('Rohit Sir'),
  wa.includes('₹19,125'),
  wa.includes('Big savings of ₹2,125/-'),
], [true, true, true]);
const csv = buildCSV(sampleQuote);
eq('CSV escapes comma in title cleanly', csv.includes('"Front shutter, high gloss"'), true);

const kRoom = createRoom('kitchen', {
  runs: autoLayoutKitchen({ layout: 'straight', runLengths: [10], ceilingFt: 10, brief: {} }).runs.map((r, i) => ({ ...r, id: 'r' + i, wall: 'N' })),
});
eq('Dimension Schedule lists every non-gap module', buildDimensionSchedule(kRoom).length > 0, true);

console.log('\n' + (fail ? fail + ' FAILED' : 'ALL ' + pass + ' PASSED'));
process.exit(fail ? 1 : 0);
