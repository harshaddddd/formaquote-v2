// scripts/test-data.js — S1 Data Layer unit tests (clean, SaveQueue, parallel quote counter, actionLock, seeds).
import { clean } from '../src/data/clean.js';
import { createSaveQueue } from '../src/data/saveQueue.js';
import { createLocalStorageAdapter, createMemoryKV, ConflictError } from '../src/data/storage.js';
import { withActionLock } from '../src/data/actionLock.js';
import { RATE_CARD_2026_ITEMS, applyBulkAdjust, roundCatalogRate } from '../src/data/seeds.js';
import { createProject } from '../src/data/factories.js';
import { convertLegacyBackup } from '../src/data/legacyImport.js';

let pass = 0;
let fail = 0;
const eq = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  ok ? pass++ : fail++;
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '  got ' + JSON.stringify(got) + ' want ' + JSON.stringify(want)));
};

// 1. clean() tests
const d = new Date('2026-04-01T10:00:00.000Z');
const cleaned = clean({ a: 1, b: undefined, c: NaN, d: Infinity, e: d, nested: { x: undefined, y: 'ok' }, arr: [1, undefined, NaN] });
eq('clean strips undefined, NaN->0, Date->ISO', cleaned, {
  a: 1,
  c: 0,
  d: 0,
  e: '2026-04-01T10:00:00.000Z',
  nested: { y: 'ok' },
  arr: [1, 0],
});

let threwNested = false;
try {
  clean({ bad: [[1, 2]] });
} catch {
  threwNested = true;
}
eq('clean rejects nested arrays', threwNested, true);

let warned = false;
clean({ big: 'x'.repeat(200) }, { warnBytes: 100, onWarn: () => { warned = true; } });
eq('clean warns above size limit', warned, true);

// 2. SaveQueue tests
const statuses = [];
const savedLog = [];
let failTimes = 2;
let mirrored = 0;
let cleared = 0;

const q = createSaveQueue({
  debounceMs: 20,
  maxRetries: 3,
  baseBackoffMs: 10,
  mirrorFn: () => { mirrored++; },
  clearMirrorFn: () => { cleared++; },
  onStatus: (s) => statuses.push(s),
  saveFn: async (doc) => {
    if (failTimes > 0) {
      failTimes--;
      throw new Error('transient');
    }
    savedLog.push(doc.v);
    return doc;
  },
});

eq('SaveQueue ignores enqueue before markLoaded', q.enqueue({ v: 1 }), false);
q.markLoaded();
q.enqueue({ v: 1 });
q.enqueue({ v: 2 }); // debounces v:1 into v:2
await new Promise((r) => setTimeout(r, 140));
eq('SaveQueue debounced and retried to success', savedLog, [2]);
eq('SaveQueue mirrored twice and cleared once', [mirrored, cleared], [2, 1]);
eq('SaveQueue reported retrying then saved', [statuses.includes('retrying'), statuses[statuses.length - 1]], [true, 'saved']);

// SaveQueue serialization under overlapping flush
let active = 0;
let maxConcurrent = 0;
const serialLog = [];
const q2 = createSaveQueue({
  debounceMs: 5,
  maxRetries: 0,
  baseBackoffMs: 5,
  saveFn: async (doc) => {
    active++;
    maxConcurrent = Math.max(maxConcurrent, active);
    await new Promise((r) => setTimeout(r, 20));
    serialLog.push(doc.v);
    active--;
    return doc;
  },
});
q2.markLoaded();
q2.enqueue({ v: 'A' });
const pFlush = q2.flush();
q2.enqueue({ v: 'B' });
await pFlush;
await q2.flush();
eq('SaveQueue never runs two saves concurrently', maxConcurrent, 1);
eq('SaveQueue saves latest queued payload after in-flight finishes', serialLog, ['A', 'B']);

// 3. Sequential quote counter under parallel calls
const storage = createLocalStorageAdapter(createMemoryKV());
const [q1, q2No, q3] = await Promise.all([
  storage.nextQuoteNo(2026),
  storage.nextQuoteNo(2026),
  storage.nextQuoteNo(2026),
]);
eq('Parallel counter calls return sequential unique numbers', [q1, q2No, q3], ['FQ-2026-0001', 'FQ-2026-0002', 'FQ-2026-0003']);

// 4. Conflict detection + Export/Import round-trip
const p = createProject({ client: { name: 'Asha Patil' }, quoteNo: q1 });
const saved1 = await storage.saveProject(p);
const saved2 = await storage.saveProject(saved1, { expectedRevision: saved1.revision });
let conflictCaught = false;
try {
  await storage.saveProject(saved1, { expectedRevision: saved1.revision });
} catch (err) {
  conflictCaught = err instanceof ConflictError;
}
eq('Stale revision triggers ConflictError', conflictCaught, true);
eq('Saved revision incremented to 2', saved2.revision, 2);

const backup = await storage.exportAllData();
const storage2 = createLocalStorageAdapter(createMemoryKV());
await storage2.importAllData(backup);
const restored = await storage2.listProjects();
eq('Export -> Import JSON round-trips project', restored[0].client.name, 'Asha Patil');

// 5. Action lock collapses parallel double-clicks
let runs = 0;
const [r1, r2] = await Promise.all([
  withActionLock('create-prj', async () => {
    runs++;
    await new Promise((r) => setTimeout(r, 20));
    return 'one';
  }),
  withActionLock('create-prj', async () => {
    runs++;
    return 'two';
  }),
]);
eq('withActionLock prevents duplicate parallel runs', [runs, r1, r2], [1, 'one', 'one']);

// 6. Appendix B Rate Card 2026 sanity check
const priced = RATE_CARD_2026_ITEMS.filter((i) => i.rate > 0);
const sumRates = priced.reduce((a, i) => a + i.rate, 0);
eq('Rate Card 2026 has 35 items (31 priced)', [RATE_CARD_2026_ITEMS.length, priced.length], [35, 31]);
eq('31 priced items sum to Rs 2,81,654', sumRates, 281654);
eq('Appendix B.1 rounding rule (<100, 100-4999, >=5000, 0)', [roundCatalogRate(79.4), roundCatalogRate(79.5), roundCatalogRate(852.5), roundCatalogRate(5025), roundCatalogRate(0)], [79, 80, 855, 5050, 0]);
eq('applyBulkAdjust +10% on 1000 -> 1100', applyBulkAdjust(1000, 10), 1100);

// 7. S9 Legacy FormaQuote JSON import
const legacy = convertLegacyBackup({
  quotations: [
    {
      quoteNo: 'FQ-2025-0042',
      clientName: 'Old Client',
      rooms: [
        { name: 'Modular Kitchen', roomType: 'modular_kitchen', items: [{ title: 'Shutter', unit: 'sqft', length: 10, height: 2.5, rate: 800 }] },
        { name: 'Pooja Area', roomType: 'pooja', items: [] },
        { name: 'Free Upgrade', roomType: 'free_upgrade', items: [{ title: 'Cleaning', unit: 'lumpsum', nos: 1, rate: 0 }] },
      ],
    },
  ],
  catalog: [{ title: 'Old Wardrobe', section: 'Master Bedroom', unit: 'sqft', rate: 1600 }],
  planStudies: [{ id: 'old-ps-1' }, { id: 'old-ps-2' }],
});
eq('Legacy import maps room types into 15 clean types', legacy.projects[0].rooms.map((r) => r.type), ['kitchen', 'puja', 'gifts']);
eq('Legacy items become manual lines', legacy.projects[0].rooms[0].items[0].source, 'manual');
eq('Legacy catalog sections map to 5 clean groups', legacy.catalog[0].group, 'Bedrooms');
eq('Legacy planStudies are ignored', legacy.ignoredPlanStudies, 2);

console.log('\n' + (fail ? fail + ' FAILED' : 'ALL ' + pass + ' PASSED'));
process.exit(fail ? 1 : 0);
