// src/data/clean.js — Firestore-safe document sanitizer (§0.6 rule 3).

const DEFAULT_WARN_BYTES = 800 * 1024;

function sanitizeValue(val, path, inArray) {
  if (val === undefined) return undefined;
  if (val === null) return null;
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : 0;
  }
  if (typeof val === 'boolean' || typeof val === 'string') return val;
  if (val instanceof Date) return val.toISOString();
  if (typeof val === 'function' || typeof val === 'symbol') return undefined;

  if (Array.isArray(val)) {
    if (inArray) {
      throw new Error(`Nested arrays are not allowed in Firestore documents at "${path}"`);
    }
    const out = [];
    for (let i = 0; i < val.length; i++) {
      const item = val[i];
      if (Array.isArray(item)) {
        throw new Error(`Nested arrays are not allowed in Firestore documents at "${path}[${i}]"`);
      }
      const cleaned = sanitizeValue(item, `${path}[${i}]`, true);
      if (cleaned !== undefined) out.push(cleaned);
    }
    return out;
  }

  if (typeof val === 'object') {
    const out = {};
    for (const key of Object.keys(val)) {
      const cleaned = sanitizeValue(val[key], path ? `${path}.${key}` : key, false);
      if (cleaned !== undefined) out[key] = cleaned;
    }
    return out;
  }

  return undefined;
}

export function estimateBytes(obj) {
  try {
    const json = JSON.stringify(obj);
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(json).length;
    }
    return json.length;
  } catch {
    return 0;
  }
}

export function clean(value, options = {}) {
  const warnBytes = options.warnBytes === undefined ? DEFAULT_WARN_BYTES : options.warnBytes;
  const onWarn = options.onWarn || ((msg) => console.warn(msg));
  const result = sanitizeValue(value, '', false);
  if (warnBytes > 0 && result !== undefined) {
    const bytes = estimateBytes(result);
    if (bytes > warnBytes) {
      onWarn(
        `Firestore document size warning: ${Math.round(bytes / 1024)} KB exceeds ${Math.round(
          warnBytes / 1024
        )} KB limit.`
      );
    }
  }
  return result;
}
