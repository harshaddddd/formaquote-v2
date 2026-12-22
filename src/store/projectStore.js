// src/store/projectStore.js — Active project state, 50-step shared Undo/Redo, SaveQueue, and room/line actions (§5.1, §10).
import { create } from 'zustand';
import {
  getStorage,
  writeCrashMirror,
  readCrashMirror,
  clearCrashMirror,
} from '../data/storage.js';
import { createSaveQueue } from '../data/saveQueue.js';
import { createLine, createRoom, uid } from '../data/factories.js';
import { isWoodworkRoom, nextRoomName } from '../core/roomTypes.js';
import { roundRupee } from '../core/money.js';
import { applyBulkAdjust } from '../data/seeds.js';
import { needsDesignRegenerate } from '../design/geometryAdapter.js';
import { useAppStore } from './appStore.js';

const MAX_HISTORY = 50;

export function renderSpecTemplate(template, spec = {}) {
  if (!template) return '';
  return String(template).replace(/\{(\w+)\}/g, (_, key) => spec[key] || key);
}

export function computeSpecAdjustPct(spec = {}, specOptions = {}) {
  let total = 0;
  for (const [k, selectedLabel] of Object.entries(spec || {})) {
    if (!selectedLabel) continue;
    const list = specOptions?.[k];
    if (!Array.isArray(list)) continue;
    const found = list.find((o) => o.label === selectedLabel);
    if (found && Number.isFinite(Number(found.adjustPct))) {
      total += Number(found.adjustPct);
    }
  }
  return Math.round(total * 100) / 100;
}

let queue = null;
let detachListeners = null;

function ensureQueue(set, get) {
  if (queue) return queue;
  queue = createSaveQueue({
    debounceMs: 700,
    maxRetries: 3,
    baseBackoffMs: 400,
    mirrorFn: (doc) => {
      if (doc && doc.id) writeCrashMirror(doc.id, doc);
    },
    clearMirrorFn: (doc) => {
      if (doc && doc.id) clearCrashMirror(doc.id);
    },
    onStatus: (status, meta) => {
      if (status === 'saved' && meta && meta.id) {
        set((s) => ({
          saveStatus: 'saved',
          conflictRemote: null,
          project:
            s.project && s.project.id === meta.id
              ? { ...s.project, revision: meta.revision, updatedAt: meta.updatedAt }
              : s.project,
        }));
        useAppStore.getState().upsertProjectInList(meta);
      } else if (status === 'conflict') {
        set({ saveStatus: 'conflict', conflictRemote: meta?.remoteDoc || null });
      } else {
        set({ saveStatus: status });
      }
    },
    saveFn: async (doc) => {
      const storage = await getStorage();
      const expectedRevision = get().lastSavedRevision;
      const saved = await storage.saveProject(doc, { expectedRevision });
      set({ lastSavedRevision: saved.revision });
      return saved;
    },
  });
  detachListeners = queue.attachWindowListeners();
  return queue;
}

export const useProjectStore = create((set, get) => ({
  project: null,
  loading: false,
  error: '',
  activeRoomId: null,
  saveStatus: 'saved', // 'saved' | 'saving' | 'retrying' | 'error' | 'conflict'
  conflictRemote: null,
  lastSavedRevision: undefined,
  past: [],
  future: [],

  loadProject: async (projectId) => {
    const q = ensureQueue(set, get);
    q.resetLoaded();
    set({
      loading: true,
      error: '',
      saveStatus: 'saved',
      conflictRemote: null,
      past: [],
      future: [],
    });
    try {
      const storage = await getStorage();
      let doc = await storage.getProject(projectId);
      if (!doc) {
        set({ project: null, loading: false, error: 'Project not found.' });
        return null;
      }
      // Check crash-recovery mirror if strictly newer than saved doc
      const mirror = readCrashMirror(projectId);
      if (mirror?.doc && mirror.doc.id === projectId) {
        const savedTime = Date.parse(doc.updatedAt || '') || 0;
        if (mirror.savedAt > savedTime + 1500) {
          doc = { ...mirror.doc, revision: doc.revision };
        }
        clearCrashMirror(projectId);
      }

      // Migrate legacy saved designs whose runs lack `side` (old wall/mirroring format)
      if (Array.isArray(doc.rooms)) {
        doc = {
          ...doc,
          rooms: doc.rooms.map((r) =>
            needsDesignRegenerate(r) && !r.needsRegenerate ? { ...r, needsRegenerate: true } : r
          ),
        };
      }

      const firstRoomId = doc.rooms?.[0]?.id || null;
      set({
        project: doc,
        loading: false,
        error: '',
        activeRoomId: firstRoomId,
        lastSavedRevision: doc.revision,
        past: [],
        future: [],
      });
      q.markLoaded();
      return doc;
    } catch (err) {
      set({ loading: false, error: err?.message || 'Could not load project.' });
      return null;
    }
  },

  unloadProject: () => {
    if (queue) {
      queue.flush();
      queue.resetLoaded();
    }
    if (detachListeners) {
      detachListeners();
      detachListeners = null;
      queue = null;
    }
    set({ project: null, activeRoomId: null, past: [], future: [], conflictRemote: null });
  },

  setActiveRoomId: (roomId) => set({ activeRoomId: roomId }),

  mutate: (updater, { recordHistory = true } = {}) => {
    const cur = get().project;
    if (!cur) return;
    const next = typeof updater === 'function' ? updater(cur) : updater;
    if (!next || next === cur) return;

    const past = recordHistory ? [...get().past.slice(-(MAX_HISTORY - 1)), cur] : get().past;
    const future = recordHistory ? [] : get().future;

    set({ project: next, past, future });
    useAppStore.getState().upsertProjectInList(next);
    const q = ensureQueue(set, get);
    q.enqueue(next);
  },

  undo: () => {
    const { past, project, future } = get();
    if (!past.length || !project) return false;
    const previous = past[past.length - 1];
    const nextPast = past.slice(0, -1);
    const nextFuture = [project, ...future].slice(0, MAX_HISTORY);
    const activeValid = previous.rooms?.some((r) => r.id === get().activeRoomId);
    set({
      project: previous,
      past: nextPast,
      future: nextFuture,
      activeRoomId: activeValid ? get().activeRoomId : previous.rooms?.[0]?.id || null,
    });
    useAppStore.getState().upsertProjectInList(previous);
    ensureQueue(set, get).enqueue(previous);
    return true;
  },

  redo: () => {
    const { past, project, future } = get();
    if (!future.length || !project) return false;
    const next = future[0];
    const nextFuture = future.slice(1);
    const nextPast = [...past, project].slice(-MAX_HISTORY);
    const activeValid = next.rooms?.some((r) => r.id === get().activeRoomId);
    set({
      project: next,
      past: nextPast,
      future: nextFuture,
      activeRoomId: activeValid ? get().activeRoomId : next.rooms?.[0]?.id || null,
    });
    useAppStore.getState().upsertProjectInList(next);
    ensureQueue(set, get).enqueue(next);
    return true;
  },

  saveNow: async () => {
    const cur = get().project;
    if (!cur) return;
    const q = ensureQueue(set, get);
    q.enqueue(cur);
    await q.flush();
  },

  retrySave: async () => {
    const q = ensureQueue(set, get);
    await q.retry();
  },

  resolveConflict: async (choice) => {
    const { project, conflictRemote } = get();
    if (choice === 'reload' && conflictRemote) {
      set({
        project: conflictRemote,
        lastSavedRevision: conflictRemote.revision,
        saveStatus: 'saved',
        conflictRemote: null,
        past: [],
        future: [],
      });
      useAppStore.getState().upsertProjectInList(conflictRemote);
      return;
    }
    if (choice === 'keep' && project) {
      const storage = await getStorage();
      const saved = await storage.saveProject(project, { force: true });
      set({
        project: saved,
        lastSavedRevision: saved.revision,
        saveStatus: 'saved',
        conflictRemote: null,
      });
      useAppStore.getState().upsertProjectInList(saved);
    }
  },

  // ---- Room Operations ----
  // Canonical single writer for room layout across Brief, Verify, and Design Room tab (U2).
  setRoomLayout: (roomId, layout, source = 'user') => {
    get().mutate((p) => {
      const target = (p.rooms || []).find((r) => r.id === roomId);
      const nextRooms = (p.rooms || []).map((r) =>
        r.id === roomId ? { ...r, layout, layoutSource: source } : r
      );
      let nextBrief = p.brief;
      if (target && source === 'user' && p.brief?.roomOptions?.[target.type]) {
        nextBrief = {
          ...p.brief,
          roomOptions: {
            ...p.brief.roomOptions,
            [target.type]: {
              ...p.brief.roomOptions[target.type],
              layout: layout === 'auto' ? undefined : layout,
            },
          },
        };
      }
      return { ...p, rooms: nextRooms, brief: nextBrief };
    });
  },

  addRoom: (typeId) => {
    const cur = get().project;
    if (!cur) return null;
    const name = nextRoomName(typeId, cur.rooms || []);
    const room = createRoom(typeId, { name });
    get().mutate((p) => ({ ...p, rooms: [...(p.rooms || []), room] }));
    set({ activeRoomId: room.id });
    return room;
  },

  updateRoom: (roomId, updater) => {
    get().mutate((p) => ({
      ...p,
      rooms: (p.rooms || []).map((r) => {
        if (r.id !== roomId) return r;
        const next = typeof updater === 'function' ? updater(r) : { ...r, ...updater };
        // Keep top-level money.js flags synced with room.flags
        const flags = {
          isAlternative: Boolean(next.flags?.isAlternative ?? next.isAlternative),
          isFreeGift: Boolean(next.flags?.isFreeGift ?? next.isFreeGift),
          includeInTotal: (next.flags?.includeInTotal ?? next.includeInTotal) !== false,
          hideInPdf: Boolean(next.flags?.hideInPdf),
        };
        return {
          ...next,
          flags,
          isAlternative: flags.isAlternative,
          isFreeGift: flags.isFreeGift,
          includeInTotal: flags.includeInTotal,
        };
      }),
    }));
  },

  moveRoom: (roomId, dir) => {
    get().mutate((p) => {
      const rooms = [...(p.rooms || [])];
      const idx = rooms.findIndex((r) => r.id === roomId);
      const target = idx + dir;
      if (idx === -1 || target < 0 || target >= rooms.length) return p;
      const [item] = rooms.splice(idx, 1);
      rooms.splice(target, 0, item);
      return { ...p, rooms };
    });
  },

  duplicateRoom: (roomId, { asAlternative = false } = {}) => {
    const cur = get().project;
    if (!cur) return null;
    const src = (cur.rooms || []).find((r) => r.id === roomId);
    if (!src) return null;
    const copy = structuredClone(src);
    copy.id = uid('rm');
    copy.name = asAlternative ? `${src.name} (Alt)` : `${src.name} (Copy)`;
    copy.items = (copy.items || []).map((it) => ({ ...it, id: uid('ln') }));
    if (asAlternative) {
      copy.isAlternative = true;
      copy.includeInTotal = false;
      copy.flags = { ...(copy.flags || {}), isAlternative: true, includeInTotal: false };
    }
    get().mutate((p) => {
      const idx = (p.rooms || []).findIndex((r) => r.id === roomId);
      const rooms = [...(p.rooms || [])];
      rooms.splice(idx + 1, 0, copy);
      return { ...p, rooms };
    });
    set({ activeRoomId: copy.id });
    return copy;
  },

  deleteRoom: (roomId) => {
    const cur = get().project;
    if (!cur || (cur.rooms || []).length <= 1) return null;
    const idx = cur.rooms.findIndex((r) => r.id === roomId);
    if (idx === -1) return null;
    const removed = cur.rooms[idx];
    const remaining = cur.rooms.filter((r) => r.id !== roomId);
    get().mutate((p) => ({ ...p, rooms: remaining }));
    if (get().activeRoomId === roomId) {
      set({ activeRoomId: remaining[Math.max(0, idx - 1)]?.id || remaining[0]?.id || null });
    }
    return { room: removed, index: idx };
  },

  restoreRoom: (room, index) => {
    if (!room) return;
    get().mutate((p) => {
      const rooms = [...(p.rooms || [])];
      const pos = Math.min(Math.max(0, index ?? rooms.length), rooms.length);
      rooms.splice(pos, 0, room);
      return { ...p, rooms };
    });
    set({ activeRoomId: room.id });
  },

  // ---- Room Spec Change (Woodwork rooms only) ----
  setRoomSpec: (roomId, key, value, specOptions, catalog) => {
    const cur = get().project;
    const room = cur?.rooms?.find((r) => r.id === roomId);
    if (!room || !isWoodworkRoom(room.type)) return;

    const nextSpec = { ...(room.spec || {}) };
    if (value === null || value === undefined) delete nextSpec[key];
    else nextSpec[key] = value;

    const adjPct = computeSpecAdjustPct(nextSpec, specOptions);
    const catMap = new Map((catalog || []).map((c) => [c.id, c]));

    get().updateRoom(roomId, (r) => ({
      ...r,
      spec: nextSpec,
      items: (r.items || []).map((it) => {
        const cat = it.catalogId ? catMap.get(it.catalogId) : null;
        const baseRate = Number(it.baseRate ?? cat?.rate ?? it.rate ?? 0);
        const nextDesc =
          !it.descriptionEdited && cat?.description
            ? renderSpecTemplate(cat.description, nextSpec)
            : it.description;
        if (it.rateOverridden || it.isFreeGift || baseRate <= 0) {
          return { ...it, description: nextDesc };
        }
        const nextRate = roundRupee(baseRate * (1 + adjPct / 100));
        return {
          ...it,
          description: nextDesc,
          baseRate,
          specAdjustPct: adjPct,
          rate: nextRate,
        };
      }),
    }));
  },

  applyGlobalSpec: (key, value, specOptions, catalog) => {
    const cur = get().project;
    if (!cur) return 0;
    const catMap = new Map((catalog || []).map((c) => [c.id, c]));
    let count = 0;

    get().mutate((p) => ({
      ...p,
      rooms: (p.rooms || []).map((r) => {
        if (!isWoodworkRoom(r.type)) return r;
        count += 1;
        const nextSpec = { ...(r.spec || {}), [key]: value };
        const adjPct = computeSpecAdjustPct(nextSpec, specOptions);
        return {
          ...r,
          spec: nextSpec,
          items: (r.items || []).map((it) => {
            const cat = it.catalogId ? catMap.get(it.catalogId) : null;
            const baseRate = Number(it.baseRate ?? cat?.rate ?? it.rate ?? 0);
            const nextDesc =
              !it.descriptionEdited && cat?.description
                ? renderSpecTemplate(cat.description, nextSpec)
                : it.description;
            if (it.rateOverridden || it.isFreeGift || baseRate <= 0) {
              return { ...it, description: nextDesc };
            }
            return {
              ...it,
              description: nextDesc,
              baseRate,
              specAdjustPct: adjPct,
              rate: roundRupee(baseRate * (1 + adjPct / 100)),
            };
          }),
        };
      }),
    }));
    return count;
  },

  // ---- Line Operations ----
  addLine: (roomId, overrides = {}, insertAfterId = null) => {
    const line = createLine(overrides);
    get().updateRoom(roomId, (r) => {
      const items = [...(r.items || [])];
      if (insertAfterId) {
        const idx = items.findIndex((i) => i.id === insertAfterId);
        if (idx !== -1) {
          items.splice(idx + 1, 0, line);
          return { ...r, items };
        }
      }
      return { ...r, items: [...items, line] };
    });
    return line;
  },

  updateLine: (roomId, lineId, patch) => {
    get().updateRoom(roomId, (r) => ({
      ...r,
      items: (r.items || []).map((it) =>
        it.id === lineId ? (typeof patch === 'function' ? patch(it) : { ...it, ...patch }) : it
      ),
    }));
  },

  deleteLines: (roomId, lineIds) => {
    const idSet = new Set(Array.isArray(lineIds) ? lineIds : [lineIds]);
    const room = get().project?.rooms?.find((r) => r.id === roomId);
    const removed = (room?.items || []).filter((it) => idSet.has(it.id));
    get().updateRoom(roomId, (r) => ({
      ...r,
      items: (r.items || []).filter((it) => !idSet.has(it.id)),
    }));
    return removed;
  },

  duplicateLine: (roomId, lineId) => {
    const room = get().project?.rooms?.find((r) => r.id === roomId);
    const src = room?.items?.find((it) => it.id === lineId);
    if (!src) return null;
    const copy = {
      ...structuredClone(src),
      id: uid('ln'),
      source: 'manual',
      lineKey: null,
      contrib: [],
    };
    get().updateRoom(roomId, (r) => {
      const items = [...(r.items || [])];
      const idx = items.findIndex((i) => i.id === lineId);
      items.splice(idx + 1, 0, copy);
      return { ...r, items };
    });
    return copy;
  },

  reorderLines: (roomId, fromIdx, toIdx) => {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0) return;
    get().updateRoom(roomId, (r) => {
      const items = [...(r.items || [])];
      if (fromIdx >= items.length || toIdx >= items.length) return r;
      const [moved] = items.splice(fromIdx, 1);
      items.splice(toIdx, 0, moved);
      return { ...r, items };
    });
  },

  moveLinesToRoom: (fromRoomId, toRoomId, lineIds) => {
    if (fromRoomId === toRoomId) return;
    const idSet = new Set(Array.isArray(lineIds) ? lineIds : [lineIds]);
    get().mutate((p) => {
      const from = (p.rooms || []).find((r) => r.id === fromRoomId);
      if (!from) return p;
      const moving = (from.items || [])
        .filter((it) => idSet.has(it.id))
        .map((it) => ({ ...it, source: 'manual', lineKey: null, contrib: [] }));
      return {
        ...p,
        rooms: p.rooms.map((r) => {
          if (r.id === fromRoomId) return { ...r, items: r.items.filter((it) => !idSet.has(it.id)) };
          if (r.id === toRoomId) return { ...r, items: [...(r.items || []), ...moving] };
          return r;
        }),
      };
    });
  },

  copyLineToRooms: (fromRoomId, lineId, targetRoomIds) => {
    const cur = get().project;
    const src = cur?.rooms?.find((r) => r.id === fromRoomId)?.items?.find((i) => i.id === lineId);
    if (!src || !targetRoomIds.length) return;
    const targetSet = new Set(targetRoomIds);
    get().mutate((p) => ({
      ...p,
      rooms: (p.rooms || []).map((r) => {
        if (!targetSet.has(r.id)) return r;
        const copy = {
          ...structuredClone(src),
          id: uid('ln'),
          source: 'manual',
          lineKey: null,
          contrib: [],
        };
        return { ...r, items: [...(r.items || []), copy] };
      }),
    }));
  },

  bulkToggleOptional: (roomId, lineIds) => {
    const idSet = new Set(lineIds);
    get().updateRoom(roomId, (r) => {
      const selected = (r.items || []).filter((i) => idSet.has(i.id));
      const allOptional = selected.length > 0 && selected.every((i) => i.isOptional);
      return {
        ...r,
        items: (r.items || []).map((i) =>
          idSet.has(i.id) ? { ...i, isOptional: !allOptional } : i
        ),
      };
    });
  },

  bulkAdjustRatePct: (roomId, lineIds, pct) => {
    const idSet = new Set(lineIds);
    get().updateRoom(roomId, (r) => ({
      ...r,
      items: (r.items || []).map((i) => {
        if (!idSet.has(i.id)) return i;
        const nextRate = applyBulkAdjust(i.rate, pct);
        return { ...i, rate: nextRate, rateOverridden: true };
      }),
    }));
  },

  detachDesignLine: (roomId, lineId) => {
    get().updateLine(roomId, lineId, { source: 'manual', lineKey: null, contrib: [] });
  },

  // ---- Revisions & Templates ----
  createRevision: async () => {
    const cur = get().project;
    if (!cur) return null;
    await get().saveNow();
    const storage = await getStorage();
    const all = await storage.listProjects();
    const rootId = cur.parentId || cur.id;
    const siblings = all.filter((p) => p.id === rootId || p.parentId === rootId);
    const maxVer = siblings.reduce((m, p) => Math.max(m, Number(p.version) || 1), Number(cur.version) || 1);
    const now = new Date().toISOString();
    const revDoc = {
      ...structuredClone(cur),
      id: uid('prj'),
      parentId: rootId,
      version: maxVer + 1,
      revision: 1,
      status: 'draft',
      sentAt: null,
      createdAt: now,
      updatedAt: now,
    };
    const saved = await storage.saveProject(revDoc);
    useAppStore.getState().upsertProjectInList(saved);
    return saved;
  },

  saveAsTemplate: async (templateName) => {
    const cur = get().project;
    if (!cur) return null;
    const storage = await getStorage();
    const tpl = {
      id: uid('tpl'),
      name: templateName || `${cur.client?.bhk || '3BHK'} Template`,
      createdAt: new Date().toISOString(),
      rooms: structuredClone(cur.rooms || []),
      adjustments: structuredClone(cur.adjustments || {}),
      paymentSchedule: structuredClone(cur.paymentSchedule || []),
    };
    return storage.saveTemplate(tpl);
  },
}));
