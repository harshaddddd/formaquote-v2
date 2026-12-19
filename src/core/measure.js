// src/core/measure.js  — lengths are ALWAYS stored as decimal FEET. Parse on input, format on display.
export const r2 = (x) => Math.round((x + Number.EPSILON) * 100) / 100;
export const snapTo = (v, step = 0.25) => r2(Math.round(v / step) * step);

const NUM = '(\\d+(?:\\.\\d+)?)';
const RE_FT = new RegExp('^' + NUM + "\\s*(?:'|ft|feet|foot)\\s*[-\\s]?\\s*(?:" + NUM + '(?:\\s+(\\d+)\\s*\\/\\s*(\\d+))?\\s*(?:"|in|inch|inches)?)?$');
const RE_IN = new RegExp('^' + NUM + '\\s*(?:"|in|inch|inches)$');
const RE_MM = new RegExp('^' + NUM + '\\s*mm$');
const RE_CM = new RegExp('^' + NUM + '\\s*cm$');
const RE_M = new RegExp('^' + NUM + '\\s*(?:m|mtr|meter|metre|meters|metres)$');
const RE_PLAIN = new RegExp('^' + NUM + '$');

function parseTerm(raw) {
  const s = String(raw).toLowerCase().trim()
    .replace(/[\u2032\u2019\u2018`]/g, "'").replace(/[\u2033\u201D\u201C]/g, '"').replace(/,/g, '');
  if (!s) return null;
  let m;
  if ((m = s.match(RE_FT))) {
    const frac = m[3] && m[4] && Number(m[4]) ? Number(m[3]) / Number(m[4]) : 0;
    return r2(parseFloat(m[1]) + ((m[2] ? parseFloat(m[2]) : 0) + frac) / 12);
  }
  if ((m = s.match(RE_IN))) return r2(parseFloat(m[1]) / 12);
  if ((m = s.match(RE_MM))) return r2(parseFloat(m[1]) / 304.8);
  if ((m = s.match(RE_CM))) return r2(parseFloat(m[1]) / 30.48);
  if ((m = s.match(RE_M))) return r2(parseFloat(m[1]) * 3.28084);
  if ((m = s.match(RE_PLAIN))) return r2(parseFloat(m[1]));
  return null;
}

// "+" always adds. "-" subtracts ONLY when surrounded by spaces (so 10'-6" stays feet-inches).
function splitTerms(s) {
  const out = []; let cur = ''; let sign = 1;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '+') { out.push([sign, cur]); cur = ''; sign = 1; }
    else if (c === '-' && s[i - 1] === ' ' && s[i + 1] === ' ') { out.push([sign, cur]); cur = ''; sign = -1; }
    else cur += c;
  }
  out.push([sign, cur]);
  return out;
}

// parseLength("10'6 + 8' - 2'") -> { ok:true, ft:16.5 }
export function parseLength(input) {
  const s = String(input === null || input === undefined ? '' : input).trim();
  if (!s) return { ok: false, ft: 0, error: 'Enter a length' };
  let total = 0;
  for (const [sign, t] of splitTerms(s)) {
    const v = parseTerm(t);
    if (v === null) return { ok: false, ft: 0, error: 'Cannot read "' + t.trim() + '"' };
    total += sign * v;
  }
  if (total < 0) return { ok: false, ft: 0, error: 'Length cannot be negative' };
  return { ok: true, ft: r2(total) };
}

// parseSize("10'6 x 7") -> [10.5, 7]   parseSize("3200 x 2100mm") -> [10.5, 6.89]   parseSize("8 x 7 x 2") -> [8,7,2]
export function parseSize(input) {
  const parts = String(input || '').toLowerCase().split(/\s*(?:x|\u00d7|\*|\bby\b)\s*/).filter((p) => p.trim() !== '');
  if (parts.length < 2 || parts.length > 3) return null;
  const unit = (parts[parts.length - 1].match(/(mm|cm|m)$/) || [])[1];
  const vals = [];
  for (let i = 0; i < parts.length; i++) {
    let p = parts[i].trim();
    if (unit && i < parts.length - 1 && /^\d+(\.\d+)?$/.test(p)) p += unit;
    const r = parseLength(p);
    if (!r.ok) return null;
    vals.push(r.ft);
  }
  return vals;
}

// 10.5 -> 10'-6"   10 -> 10'   0.5 -> 6"   2.3333 -> 2'-4"   (rounds to the nearest 1/4 inch)
export function formatLength(ft, mode = 'ftin') {
  const v = Number(ft) || 0;
  if (mode === 'dec') return String(r2(v)) + ' ft';
  if (mode === 'mm') return String(Math.round(v * 304.8)) + ' mm';
  const q = Math.round(v * 12 * 4) / 4;
  const feet = Math.floor(q / 12 + 1e-9);
  const inchesRaw = r2(q - feet * 12);
  const whole = Math.floor(inchesRaw + 1e-9);
  const frac = Math.round((inchesRaw - whole) * 4);
  const fracTxt = frac === 1 ? ' 1/4' : frac === 2 ? ' 1/2' : frac === 3 ? ' 3/4' : '';
  const inchTxt = whole === 0 && frac === 0 ? '' : String(whole) + fracTxt;
  if (feet === 0) return (inchTxt || '0') + '"';
  return inchTxt ? feet + "'-" + inchTxt + '"' : feet + "'";
}
