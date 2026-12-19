// src/core/aiValidate.js — Strict AI output validation, scale calibration, handwritten-note parser, and missing questions (§11.4–11.6). PURE.
import { r2 } from './measure.js';

const ALLOWED_TYPES = new Set([
  'kitchen',
  'master',
  'bedroom',
  'kids',
  'guest',
  'living',
  'dining',
  'foyer',
  'puja',
  'study',
  'bathroom',
  'balcony',
  'utility',
  'other',
]);

const ALLOWED_SIDES = new Set(['N', 'E', 'S', 'W']);
const ALLOWED_OPENINGS = new Set(['door', 'window', 'arch', 'balcony-door']);
const ALLOWED_LAYOUTS = new Set(['straight', 'L', 'U', 'parallel', 'island', 'unknown']);

const clampFt = (v, fallback = 10) => {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return r2(Math.min(60, Math.max(3, n)));
};

export function validatePlanRead(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.rooms) || raw.rooms.length === 0) {
    return {
      ok: false,
      error: 'Could not read this plan reliably. You can add or edit rooms manually below.',
      data: null,
    };
  }

  const warnings = Array.isArray(raw.warnings)
    ? raw.warnings.map((w) => String(w)).filter(Boolean)
    : [];

  const rooms = raw.rooms.map((rm, idx) => {
    const type = ALLOWED_TYPES.has(rm?.type) ? rm.type : 'other';
    const rawW = Number(rm?.widthFt);
    const rawL = Number(rm?.lengthFt);
    const widthFt = clampFt(rawW, 10);
    const lengthFt = clampFt(rawL, 12);

    if (Number.isFinite(rawW) && (rawW < 3 || rawW > 60)) {
      warnings.push(`${rm?.name || 'Room'} width (${rawW} ft) was clamped to ${widthFt} ft.`);
    }
    if (Number.isFinite(rawL) && (rawL < 3 || rawL > 60)) {
      warnings.push(`${rm?.name || 'Room'} length (${rawL} ft) was clamped to ${lengthFt} ft.`);
    }

    const calcArea = r2(widthFt * lengthFt);
    const reportedArea = Number(rm?.areaSqft);
    let areaMismatch = false;
    if (Number.isFinite(reportedArea) && reportedArea > 0) {
      const ratio = Math.abs(reportedArea - calcArea) / calcArea;
      if (ratio > 0.15) {
        areaMismatch = true;
        warnings.push(
          `${rm?.name || 'Room'} printed area (${reportedArea} sq.ft) differs from ${widthFt}×${lengthFt} (${calcArea} sq.ft) by more than 15%.`
        );
      }
    }

    const src = rm?.dimsSource === 'printed' ? 'printed' : 'estimated';
    const confidence = ['high', 'medium', 'low'].includes(rm?.confidence)
      ? rm.confidence
      : src === 'printed'
      ? 'high'
      : 'low';

    // Strict wall & opening allowlist (drop unknown keys, force verified: false)
    const rawWalls = Array.isArray(rm?.walls) ? rm.walls : [];
    const bySide = new Map();
    for (const w of rawWalls) {
      if (!ALLOWED_SIDES.has(w?.side)) continue;
      const openings = Array.isArray(w.openings)
        ? w.openings
            .filter((o) => o && ALLOWED_OPENINGS.has(o.kind))
            .map((o, oi) => ({
              id: `op_${idx}_${w.side}_${oi}`,
              kind: o.kind,
              offsetFt: { v: r2(Math.max(0, Number(o.offsetFt) || 0)), src, verified: false },
              widthFt: { v: r2(Math.min(12, Math.max(1.5, Number(o.widthFt) || 3))), src, verified: false },
              heightFt: {
                v: o.kind === 'window' ? 4 : 7,
                src: 'estimated',
                verified: false,
              },
              sillFt: o.kind === 'window' ? 3 : 0,
            }))
        : [];
      bySide.set(w.side, {
        side: w.side,
        lengthFt: {
          v: clampFt(w.lengthFt, w.side === 'N' || w.side === 'S' ? widthFt : lengthFt),
          src,
          verified: false,
        },
        openings,
      });
    }

    const walls = ['N', 'E', 'S', 'W'].map(
      (side) =>
        bySide.get(side) || {
          side,
          lengthFt: {
            v: side === 'N' || side === 'S' ? widthFt : lengthFt,
            src,
            verified: false,
          },
          openings: [],
        }
    );

    const kitchen =
      type === 'kitchen' && rm?.kitchen && typeof rm.kitchen === 'object'
        ? {
            layoutGuess: ALLOWED_LAYOUTS.has(rm.kitchen.layoutGuess)
              ? rm.kitchen.layoutGuess
              : 'L',
            runs: Array.isArray(rm.kitchen.runs)
              ? rm.kitchen.runs.map((run, ri) => ({
                  id: `krun_${ri}`,
                  label: String(run.label || String.fromCharCode(65 + ri)),
                  side: ALLOWED_SIDES.has(run.side) ? run.side : ri === 0 ? 'N' : 'E',
                  lengthFt: clampFt(run.lengthFt, 8),
                  originalLengthFt: clampFt(run.lengthFt, 8),
                  fridgeReserved: false,
                }))
              : [],
          }
        : null;

    return {
      id: String(rm?.id || `ai_r_${idx + 1}`),
      include: true,
      name: String(rm?.name || `Room ${idx + 1}`).trim(),
      type,
      widthFt: { v: widthFt, src, verified: false },
      lengthFt: { v: lengthFt, src, verified: false },
      ceilingFt: {
        v: Number.isFinite(Number(rm?.ceilingHeightFt)) && Number(rm.ceilingHeightFt) >= 7
          ? r2(Number(rm.ceilingHeightFt))
          : 10,
        src: rm?.ceilingHeightFt ? src : 'estimated',
        verified: false,
      },
      dimsSource: src,
      confidence,
      areaMismatch,
      walls,
      kitchen,
      notes: String(rm?.notes || ''),
    };
  });

  const handwrittenNotes = Array.isArray(raw.handwrittenNotes)
    ? raw.handwrittenNotes
        .filter((n) => n && String(n.text || '').trim())
        .map((n, i) => ({
          id: `hn_${i}`,
          text: String(n.text).trim(),
          target: String(n.target || '').trim(),
          status: 'pending', // 'pending' | 'accepted' | 'custom' | 'ignored'
        }))
    : [];

  return {
    ok: true,
    error: '',
    data: {
      visualTranscription: String(raw.visualTranscription || '').trim(),
      handwrittenNotes,
      planInfo: {
        units: ['ft', 'm', 'mm', 'unknown'].includes(raw.planInfo?.units)
          ? raw.planInfo.units
          : 'unknown',
        bhkGuess: String(raw.planInfo?.bhkGuess || '').trim(),
        overallConfidence: ['high', 'medium', 'low'].includes(raw.planInfo?.overallConfidence)
          ? raw.planInfo.overallConfidence
          : 'medium',
      },
      rooms,
      warnings,
    },
  };
}

// §11.5 Scale Calibration: scales ONLY `estimated` dimensions proportionally; `printed` and `typed` never change!
export function calibrateScale(rooms = [], targetRoomId, field = 'widthFt', realLengthFt) {
  const real = Number(realLengthFt);
  if (!Number.isFinite(real) || real < 1) return { rooms, factor: 1 };
  const target = rooms.find((r) => r.id === targetRoomId);
  if (!target) return { rooms, factor: 1 };

  const currentVal = Number(target[field]?.v ?? 0);
  if (!currentVal || currentVal <= 0) return { rooms, factor: 1 };
  const factor = real / currentVal;

  const scaleDim = (dim) => {
    if (!dim || dim.src !== 'estimated') return dim;
    return { ...dim, v: clampFt(dim.v * factor, dim.v), verified: false };
  };

  const nextRooms = rooms.map((r) => {
    const isTarget = r.id === targetRoomId;
    const widthFt =
      isTarget && field === 'widthFt'
        ? { v: r2(real), src: 'measured', verified: true }
        : scaleDim(r.widthFt);
    const lengthFt =
      isTarget && field === 'lengthFt'
        ? { v: r2(real), src: 'measured', verified: true }
        : scaleDim(r.lengthFt);

    const walls = (r.walls || []).map((w) => ({
      ...w,
      lengthFt:
        isTarget && field === 'widthFt' && (w.side === 'N' || w.side === 'S')
          ? { v: r2(real), src: 'measured', verified: true }
          : isTarget && field === 'lengthFt' && (w.side === 'E' || w.side === 'W')
          ? { v: r2(real), src: 'measured', verified: true }
          : scaleDim(w.lengthFt),
      openings: (w.openings || []).map((op) => ({
        ...op,
        offsetFt: scaleDim(op.offsetFt),
        widthFt: scaleDim(op.widthFt),
      })),
    }));

    const kitchen = r.kitchen
      ? {
          ...r.kitchen,
          runs: (r.kitchen.runs || []).map((run) =>
            r.dimsSource === 'estimated'
              ? {
                  ...run,
                  lengthFt: clampFt(run.lengthFt * factor, run.lengthFt),
                  originalLengthFt: clampFt(run.originalLengthFt * factor, run.originalLengthFt),
                }
              : run
          ),
        }
      : null;

    return { ...r, widthFt, lengthFt, walls, kitchen };
  });

  return { rooms: nextRooms, factor: r2(factor) };
}

// Recognize common handwritten notes (§11.5)
export function parseHandwrittenNote(note) {
  const txt = String(note?.text || '').toLowerCase();
  if (/no\s+loft/.test(txt)) {
    return { recognized: true, label: 'Disable overhead loft', patch: { loft: false } };
  }
  if (/l[\s-]*shape\s+wardrobe/.test(txt)) {
    return { recognized: true, label: 'Set L-shape wardrobe', patch: { layout: 'L' } };
  }
  if (/u[\s-]*shape\s+wardrobe/.test(txt)) {
    return { recognized: true, label: 'Set U-shape wardrobe', patch: { layout: 'U' } };
  }
  const slidingMatch = txt.match(/sliding\s+wardrobe(?:\s+(\d+(?:\.\d+)?)\s*(?:ft|')?)?/);
  if (slidingMatch) {
    const w = slidingMatch[1] ? Number(slidingMatch[1]) : undefined;
    return {
      recognized: true,
      label: w ? `Sliding wardrobe (${w} ft)` : 'Sliding wardrobe doors',
      patch: { wardrobeDoors: 'sliding', ...(w ? { wardrobeWidth: w } : {}) },
    };
  }
  if (/king\s+bed/.test(txt)) {
    return { recognized: true, label: 'King bed', patch: { bedSize: 'king' } };
  }
  if (/queen\s+bed/.test(txt)) {
    return { recognized: true, label: 'Queen bed', patch: { bedSize: 'queen' } };
  }
  if (/breakfast\s+counter/.test(txt)) {
    return { recognized: true, label: 'Add breakfast counter', patch: { breakfastCounter: true } };
  }
  if (/quartz/.test(txt)) {
    return { recognized: true, label: 'Quartz countertop', patch: { countertopStone: 'quartz' } };
  }
  if (/granite/.test(txt)) {
    return { recognized: true, label: 'Granite countertop', patch: { countertopStone: 'granite' } };
  }
  return { recognized: false, label: '', patch: null };
}

// §11.6 Missing Questions Generator (English & Hinglish)
export function buildMissingQuestions(verifiedRooms = [], brief = {}, handwrittenNotes = [], lang = 'en') {
  const qs = [];
  const isHi = lang === 'hi';

  const estRooms = verifiedRooms.filter((r) => r.include && (r.dimsSource === 'estimated' || r.confidence === 'low'));
  if (estRooms.length > 0) {
    const names = estRooms.map((r) => r.name).join(', ');
    qs.push(
      isHi
        ? `In rooms ke exact measurements confirm kar dijiye: ${names}.`
        : `Please confirm exact wall dimensions for: ${names}.`
    );
  }

  if (!brief.propertyStatus || brief.propertyStatus === 'unknown') {
    qs.push(
      isHi
        ? 'Flat naya possession hai ya old renovation / resale (old kitchen platform todna padega kya)?'
        : 'Is this a new possession or renovation/resale (do we need old platform demolition)?'
    );
  }

  if (!brief.hardware || brief.hardware === 'unknown') {
    qs.push(
      isHi
        ? 'Kitchen aur wardrobe hardware kis brand ka chahiye — Hafele, Hettich, ya Sleek?'
        : 'Which hardware brand do you prefer — Hafele, Hettich, or Sleek?'
    );
  }

  const kitchenOpts = brief.roomOptions?.kitchen || {};
  if (!kitchenOpts.countertopStone || kitchenOpts.countertopStone === 'unknown') {
    qs.push(
      isHi
        ? 'Kitchen platform ke liye Quartz ya Granite install karwana hai, ya aap khud arrange karenge?'
        : 'For the kitchen countertop, do you want Quartz or Granite installation, or will you arrange stone separately?'
    );
  }

  if (!brief.ceilingFt) {
    qs.push(
      isHi
        ? 'Flat ki ceiling height kitni hai (loft 9 ft se upar ban sakta hai)?'
        : 'What is the floor-to-ceiling height (needed to plan overhead lofts)?'
    );
  }

  const pendingNotes = (handwrittenNotes || []).filter((n) => n.status === 'pending');
  for (const n of pendingNotes) {
    qs.push(
      isHi
        ? `Plan par likha note "${n.text}" confirm kar dijiye.`
        : `Please clarify the note on the plan: "${n.text}".`
    );
  }

  const header = isHi
    ? 'Namaste! Aapka exact interior quotation banane ke liye kuch chhoti details confirm karni thi:'
    : 'Hello! To prepare an accurate quotation for your home, could you please confirm a few quick details:';

  const whatsappText =
    qs.length > 0
      ? [header, '', ...qs.map((q, i) => `${i + 1}. ${q}`), '', '— Mak Tech Kitchen'].join('\n')
      : isHi
      ? 'Sabhi details complete hain — quotation ready hai!'
      : 'All required details are confirmed!';

  return { questions: qs, whatsappText };
}

export const COMMONLY_FORGOTTEN_ITEMS = [
  { id: 'fg-dado', title: 'Kitchen dado / backsplash tiles installation', unit: 'sqft', dims: { length: 30, height: 1 }, nos: 1, rate: 0, targetRoom: 'kitchen' },
  { id: 'fg-led', title: 'Under-cabinet LED profile strip light with driver', unit: 'rft', dims: { length: 12, height: 1 }, nos: 1, rate: 0, targetRoom: 'kitchen' },
  { id: 'fg-gprof', title: 'G-profile aluminium handles upgrade', unit: 'lumpsum', dims: { length: 0, height: 1 }, nos: 1, rate: 0, targetRoom: 'kitchen' },
  { id: 'fg-ward-acc', title: 'Wardrobe internal accessories (trouser pull-out / jewellery tray)', unit: 'nos', dims: { length: 0, height: 1 }, nos: 1, rate: 0, targetRoom: 'master' },
  { id: 'fg-fc', title: 'False ceiling (gypsum)', unit: 'sqft', dims: { length: 840, height: 1 }, nos: 1, rate: 79, targetRoom: 'civil' },
  { id: 'fg-elec', title: 'Extra electrical switchboard / appliance points', unit: 'nos', dims: { length: 0, height: 1 }, nos: 6, rate: 850, targetRoom: 'civil' },
];
