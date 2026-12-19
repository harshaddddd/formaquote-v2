// src/data/storage.js — Unified Firestore (fq2_*) + localStorage adapter (§0.1, §0.6, §13.4).
import { clean } from './clean.js';
import { DEFAULT_SETTINGS, STARTER_SPEC_OPTIONS } from './seeds.js';

export const COLLECTIONS = {
  settings: 'fq2_settings',
  catalog: 'fq2_catalog',
  specOptions: 'fq2_specOptions',
  projects: 'fq2_projects',
  counters: 'fq2_counters',
  templates: 'fq2_templates',
};

const LS_PREFIX = 'fq2_local_';
const MIRROR_PREFIX = 'fq2_mirror_';

export class ConflictError extends Error {
  constructor(message, remoteDoc) {
    super(message);
    this.name = 'ConflictError';
    this.remoteDoc = remoteDoc;
  }
}

function getEnv(key) {
  try {
    return import.meta?.env?.[key] || '';
  } catch {
    return '';
  }
}

export function getFirebaseConfig() {
  const apiKey = getEnv('VITE_FIREBASE_API_KEY');
  const projectId = getEnv('VITE_FIREBASE_PROJECT_ID');
  if (!apiKey || !projectId) return null;
  return {
    apiKey,
    authDomain: getEnv('VITE_FIREBASE_AUTH_DOMAIN'),
    projectId,
    storageBucket: getEnv('VITE_FIREBASE_STORAGE_BUCKET'),
    messagingSenderId: getEnv('VITE_FIREBASE_MESSAGING_SENDER_ID'),
    appId: getEnv('VITE_FIREBASE_APP_ID'),
  };
}

// Create an in-memory KV store fallback when running under Node tests
export function createMemoryKV() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

function defaultKV() {
  if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  return createMemoryKV();
}

function readJson(kv, key, fallback) {
  try {
    const raw = kv.getItem(LS_PREFIX + key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(kv, key, val) {
  kv.setItem(LS_PREFIX + key, JSON.stringify(clean(val)));
}

// ---- Local Storage Backend ----
export function createLocalStorageAdapter(kv = defaultKV()) {
  // Serialize quote counter calls so parallel calls never collide
  let counterChain = Promise.resolve();

  const adapter = {
    mode: 'local',

    async listProjects() {
      const map = readJson(kv, 'projects', {});
      return Object.values(map).sort((a, b) =>
        String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''))
      );
    },

    async getProject(id) {
      const map = readJson(kv, 'projects', {});
      return map[id] ? structuredClone(map[id]) : null;
    },

    async saveProject(project, { expectedRevision, force = false } = {}) {
      const map = readJson(kv, 'projects', {});
      const existing = map[project.id];
      if (!force && existing && expectedRevision !== undefined && existing.revision > expectedRevision) {
        throw new ConflictError(
          `Project was updated in another tab (remote rev ${existing.revision} > local rev ${expectedRevision})`,
          existing
        );
      }
      const nextRev = existing ? existing.revision + 1 : Math.max(1, project.revision || 1);
      const saved = clean({
        ...project,
        revision: nextRev,
        updatedAt: new Date().toISOString(),
      });
      map[saved.id] = saved;
      writeJson(kv, 'projects', map);
      return saved;
    },

    async deleteProject(id) {
      const map = readJson(kv, 'projects', {});
      delete map[id];
      writeJson(kv, 'projects', map);
    },

    async nextQuoteNo(year = new Date().getFullYear()) {
      const run = counterChain.then(() => {
        const counters = readJson(kv, 'counters', {});
        const yKey = String(year);
        const next = (Number(counters[yKey]) || 0) + 1;
        counters[yKey] = next;
        writeJson(kv, 'counters', counters);
        return `FQ-${yKey}-${String(next).padStart(4, '0')}`;
      });
      counterChain = run.catch(() => {});
      return run;
    },

    async getCatalog() {
      return readJson(kv, 'catalog', []);
    },

    async saveCatalog(items) {
      const cleaned = clean(items);
      writeJson(kv, 'catalog', cleaned);
      return cleaned;
    },

    async getSpecOptions() {
      return readJson(kv, 'specOptions', structuredClone(STARTER_SPEC_OPTIONS));
    },

    async saveSpecOptions(opts) {
      const cleaned = clean(opts);
      writeJson(kv, 'specOptions', cleaned);
      return cleaned;
    },

    async getSettings() {
      const saved = readJson(kv, 'settings', null);
      if (!saved) return structuredClone(DEFAULT_SETTINGS);
      return {
        ...structuredClone(DEFAULT_SETTINGS),
        ...saved,
        company: { ...DEFAULT_SETTINGS.company, ...(saved.company || {}) },
        defaults: { ...DEFAULT_SETTINGS.defaults, ...(saved.defaults || {}) },
        designRules: { ...DEFAULT_SETTINGS.designRules, ...(saved.designRules || {}) },
        ai: { ...DEFAULT_SETTINGS.ai, ...(saved.ai || {}) },
      };
    },

    async saveSettings(settings) {
      const cleaned = clean(settings);
      writeJson(kv, 'settings', cleaned);
      return cleaned;
    },

    async listTemplates() {
      const map = readJson(kv, 'templates', {});
      return Object.values(map);
    },

    async saveTemplate(tpl) {
      const map = readJson(kv, 'templates', {});
      const cleaned = clean(tpl);
      map[cleaned.id] = cleaned;
      writeJson(kv, 'templates', map);
      return cleaned;
    },

    async testConnection() {
      return { ok: true, mode: 'local', projectId: 'localStorage', latencyMs: 0 };
    },

    async exportAllData() {
      const [projects, catalog, specOptions, settings, templates] = await Promise.all([
        adapter.listProjects(),
        adapter.getCatalog(),
        adapter.getSpecOptions(),
        adapter.getSettings(),
        adapter.listTemplates(),
      ]);
      const counters = readJson(kv, 'counters', {});
      return clean({
        schemaVersion: 2,
        exportedAt: new Date().toISOString(),
        projects,
        catalog,
        specOptions,
        settings,
        templates,
        counters,
      });
    },

    async importAllData(payload) {
      if (!payload || typeof payload !== 'object') {
        throw new Error('Invalid backup file');
      }
      if (Array.isArray(payload.projects)) {
        const map = {};
        for (const p of payload.projects) {
          if (p && p.id) map[p.id] = clean(p);
        }
        writeJson(kv, 'projects', map);
      }
      if (Array.isArray(payload.catalog)) {
        await adapter.saveCatalog(payload.catalog);
      }
      if (payload.specOptions && typeof payload.specOptions === 'object') {
        await adapter.saveSpecOptions(payload.specOptions);
      }
      if (payload.settings && typeof payload.settings === 'object') {
        await adapter.saveSettings(payload.settings);
      }
      if (payload.counters && typeof payload.counters === 'object') {
        writeJson(kv, 'counters', payload.counters);
      }
      if (Array.isArray(payload.templates)) {
        const map = {};
        for (const t of payload.templates) {
          if (t && t.id) map[t.id] = clean(t);
        }
        writeJson(kv, 'templates', map);
      }
      return true;
    },
  };

  return adapter;
}

// ---- Firestore Backend (lazy dynamic import so offline / local mode stays lightweight) ----
async function createFirestoreAdapter(config) {
  const { initializeApp, getApps } = await import('firebase/app');
  const fs = await import('firebase/firestore');

  const app = getApps().length ? getApps()[0] : initializeApp(config);
  const db = fs.getFirestore(app);

  const adapter = {
    mode: 'cloud',
    projectId: config.projectId,

    async listProjects() {
      // Never combine where() with orderBy(): fetch collection and sort in memory (§0.6 rule 3)
      const snap = await fs.getDocs(fs.collection(db, COLLECTIONS.projects));
      const list = [];
      snap.forEach((d) => list.push(d.data()));
      return list.sort((a, b) =>
        String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''))
      );
    },

    async getProject(id) {
      const snap = await fs.getDoc(fs.doc(db, COLLECTIONS.projects, id));
      return snap.exists() ? snap.data() : null;
    },

    async saveProject(project, { expectedRevision, force = false } = {}) {
      const ref = fs.doc(db, COLLECTIONS.projects, project.id);
      return fs.runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        const existing = snap.exists() ? snap.data() : null;
        if (!force && existing && expectedRevision !== undefined && existing.revision > expectedRevision) {
          throw new ConflictError(
            `Project was updated elsewhere (remote rev ${existing.revision} > local rev ${expectedRevision})`,
            existing
          );
        }
        const nextRev = existing ? existing.revision + 1 : Math.max(1, project.revision || 1);
        const saved = clean({
          ...project,
          revision: nextRev,
          updatedAt: new Date().toISOString(),
        });
        tx.set(ref, saved);
        return saved;
      });
    },

    async deleteProject(id) {
      await fs.deleteDoc(fs.doc(db, COLLECTIONS.projects, id));
    },

    async nextQuoteNo(year = new Date().getFullYear()) {
      const ref = fs.doc(db, COLLECTIONS.counters, 'quotes');
      const yKey = String(year);
      return fs.runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        const data = snap.exists() ? snap.data() : {};
        const next = (Number(data[yKey]) || 0) + 1;
        tx.set(ref, { ...data, [yKey]: next }, { merge: true });
        return `FQ-${yKey}-${String(next).padStart(4, '0')}`;
      });
    },

    async getCatalog() {
      const snap = await fs.getDoc(fs.doc(db, COLLECTIONS.catalog, 'items'));
      return snap.exists() && Array.isArray(snap.data().items) ? snap.data().items : [];
    },

    async saveCatalog(items) {
      const cleaned = clean(items);
      await fs.setDoc(fs.doc(db, COLLECTIONS.catalog, 'items'), { items: cleaned });
      return cleaned;
    },

    async getSpecOptions() {
      const snap = await fs.getDoc(fs.doc(db, COLLECTIONS.specOptions, 'default'));
      return snap.exists() ? snap.data() : structuredClone(STARTER_SPEC_OPTIONS);
    },

    async saveSpecOptions(opts) {
      const cleaned = clean(opts);
      await fs.setDoc(fs.doc(db, COLLECTIONS.specOptions, 'default'), cleaned);
      return cleaned;
    },

    async getSettings() {
      const snap = await fs.getDoc(fs.doc(db, COLLECTIONS.settings, 'company'));
      const saved = snap.exists() ? snap.data() : null;
      if (!saved) return structuredClone(DEFAULT_SETTINGS);
      return {
        ...structuredClone(DEFAULT_SETTINGS),
        ...saved,
        company: { ...DEFAULT_SETTINGS.company, ...(saved.company || {}) },
        defaults: { ...DEFAULT_SETTINGS.defaults, ...(saved.defaults || {}) },
        designRules: { ...DEFAULT_SETTINGS.designRules, ...(saved.designRules || {}) },
        ai: { ...DEFAULT_SETTINGS.ai, ...(saved.ai || {}) },
      };
    },

    async saveSettings(settings) {
      const cleaned = clean(settings);
      await fs.setDoc(fs.doc(db, COLLECTIONS.settings, 'company'), cleaned);
      return cleaned;
    },

    async listTemplates() {
      const snap = await fs.getDocs(fs.collection(db, COLLECTIONS.templates));
      const list = [];
      snap.forEach((d) => list.push(d.data()));
      return list;
    },

    async saveTemplate(tpl) {
      const cleaned = clean(tpl);
      await fs.setDoc(fs.doc(db, COLLECTIONS.templates, cleaned.id), cleaned);
      return cleaned;
    },

    async testConnection() {
      const t0 = performance.now();
      await fs.getDoc(fs.doc(db, COLLECTIONS.settings, 'company'));
      const latencyMs = Math.round(performance.now() - t0);
      return { ok: true, mode: 'cloud', projectId: config.projectId, latencyMs };
    },

    async exportAllData() {
      const [projects, catalog, specOptions, settings, templates] = await Promise.all([
        adapter.listProjects(),
        adapter.getCatalog(),
        adapter.getSpecOptions(),
        adapter.getSettings(),
        adapter.listTemplates(),
      ]);
      return clean({
        schemaVersion: 2,
        exportedAt: new Date().toISOString(),
        projects,
        catalog,
        specOptions,
        settings,
        templates,
      });
    },

    async importAllData(payload) {
      if (!payload || typeof payload !== 'object') throw new Error('Invalid backup file');
      if (Array.isArray(payload.projects)) {
        for (const p of payload.projects) {
          if (p && p.id) await adapter.saveProject(p, { force: true });
        }
      }
      if (Array.isArray(payload.catalog)) await adapter.saveCatalog(payload.catalog);
      if (payload.specOptions) await adapter.saveSpecOptions(payload.specOptions);
      if (payload.settings) await adapter.saveSettings(payload.settings);
      if (Array.isArray(payload.templates)) {
        for (const t of payload.templates) {
          if (t && t.id) await adapter.saveTemplate(t);
        }
      }
      return true;
    },
  };

  return adapter;
}

// ---- Crash-recovery mirror helpers (§0.6 rule 7) ----
export function writeCrashMirror(projectId, doc, kv = defaultKV()) {
  try {
    kv.setItem(MIRROR_PREFIX + projectId, JSON.stringify({ savedAt: Date.now(), doc: clean(doc) }));
  } catch {
    // ignore storage quota errors on crash mirror
  }
}

export function readCrashMirror(projectId, kv = defaultKV()) {
  try {
    const raw = kv.getItem(MIRROR_PREFIX + projectId);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearCrashMirror(projectId, kv = defaultKV()) {
  try {
    kv.removeItem(MIRROR_PREFIX + projectId);
  } catch {
    // ignore
  }
}

let activeStoragePromise = null;

export async function getStorage() {
  if (activeStoragePromise) return activeStoragePromise;
  activeStoragePromise = (async () => {
    const cfg = getFirebaseConfig();
    if (!cfg) return createLocalStorageAdapter();
    try {
      const cloud = await createFirestoreAdapter(cfg);
      await cloud.testConnection();
      return cloud;
    } catch (err) {
      console.warn('Firestore unavailable, falling back to localStorage:', err?.message || err);
      return createLocalStorageAdapter();
    }
  })();
  return activeStoragePromise;
}

export function resetStorageForTests() {
  activeStoragePromise = null;
}
