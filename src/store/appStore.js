// src/store/appStore.js — Global app state (projects index, catalog, specOptions, settings, storage mode).
import { create } from 'zustand';
import { getStorage } from '../data/storage.js';
import { withActionLock } from '../data/actionLock.js';
import { createProject, uid } from '../data/factories.js';
import {
  DEFAULT_SETTINGS,
  STARTER_SPEC_OPTIONS,
  buildSeedCatalog,
} from '../data/seeds.js';

export function applyBrandColor(hex) {
  if (typeof document === 'undefined' || !hex) return;
  document.documentElement.style.setProperty('--brand', hex);
}

export const useAppStore = create((set, get) => ({
  initialized: false,
  loading: false,
  storageMode: 'local', // 'local' | 'cloud'
  projects: [],
  catalog: [],
  specOptions: structuredClone(STARTER_SPEC_OPTIONS),
  settings: structuredClone(DEFAULT_SETTINGS),
  needsSeedPrompt: false,
  catalogSaveStatus: 'saved', // 'saved' | 'saving'

  init: async () => {
    if (get().initialized || get().loading) return;
    set({ loading: true });
    try {
      const storage = await getStorage();
      const [projects, catalog, specOptions, rawSettings] = await Promise.all([
        storage.listProjects(),
        storage.getCatalog(),
        storage.getSpecOptions(),
        storage.getSettings(),
      ]);
      // Auto-upgrade retired Gemini 2.0/2.5 model IDs in previously saved settings.
      const retiredFast = new Set(['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-2.0-flash-lite']);
      const retiredAcc = new Set(['gemini-2.5-pro', 'gemini-2.5-flash']);
      let settings = rawSettings;
      if (
        settings?.ai &&
        (retiredFast.has(settings.ai.fastModel) || retiredAcc.has(settings.ai.accurateModel))
      ) {
        settings = {
          ...settings,
          ai: {
            ...settings.ai,
            fastModel: retiredFast.has(settings.ai.fastModel)
              ? DEFAULT_SETTINGS.ai.fastModel
              : settings.ai.fastModel,
            accurateModel: retiredAcc.has(settings.ai.accurateModel)
              ? DEFAULT_SETTINGS.ai.accurateModel
              : settings.ai.accurateModel,
          },
        };
        storage.saveSettings(settings).catch(() => {});
      }
      applyBrandColor(settings?.company?.brandColor || '#6B2D3F');
      set({
        initialized: true,
        loading: false,
        storageMode: storage.mode || 'local',
        projects,
        catalog,
        specOptions,
        settings,
        needsSeedPrompt: catalog.length === 0 && !settings.seeded,
      });
    } catch (err) {
      console.error('Failed to initialize appStore:', err);
      set({ initialized: true, loading: false });
    }
  },

  refreshProjects: async () => {
    const storage = await getStorage();
    const projects = await storage.listProjects();
    set({ projects });
    return projects;
  },

  seedCatalogNow: async () => {
    const storage = await getStorage();
    const items = buildSeedCatalog();
    const specs = structuredClone(STARTER_SPEC_OPTIONS);
    const nextSettings = { ...get().settings, seeded: true };
    await Promise.all([
      storage.saveCatalog(items),
      storage.saveSpecOptions(specs),
      storage.saveSettings(nextSettings),
    ]);
    set({
      catalog: items,
      specOptions: specs,
      settings: nextSettings,
      needsSeedPrompt: false,
    });
    return items.length;
  },

  dismissSeedPrompt: async () => {
    const storage = await getStorage();
    const nextSettings = { ...get().settings, seeded: true };
    await storage.saveSettings(nextSettings);
    set({ settings: nextSettings, needsSeedPrompt: false });
  },

  createNewProject: async (clientInput) => {
    return withActionLock('create-project', async () => {
      const storage = await getStorage();
      const quoteNo = await storage.nextQuoteNo();
      const project = createProject({
        client: clientInput,
        quoteNo,
        settings: get().settings,
      });
      const saved = await storage.saveProject(project);
      set((s) => ({ projects: [saved, ...s.projects.filter((p) => p.id !== saved.id)] }));
      return saved;
    });
  },

  upsertProjectInList: (project) => {
    if (!project || !project.id) return;
    set((s) => ({
      projects: [project, ...s.projects.filter((p) => p.id !== project.id)].sort((a, b) =>
        String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''))
      ),
    }));
  },

  updateProjectStatus: async (projectId, nextStatus) => {
    const storage = await getStorage();
    const existing = await storage.getProject(projectId);
    if (!existing) return null;
    const now = new Date().toISOString();
    const updated = {
      ...existing,
      status: nextStatus,
      sentAt: nextStatus === 'sent' ? existing.sentAt || now : existing.sentAt,
    };
    const saved = await storage.saveProject(updated, { expectedRevision: existing.revision });
    get().upsertProjectInList(saved);
    return saved;
  },

  duplicateProject: async (projectId) => {
    return withActionLock(`dup-project-${projectId}`, async () => {
      const storage = await getStorage();
      const source = await storage.getProject(projectId);
      if (!source) return null;
      const quoteNo = await storage.nextQuoteNo();
      const now = new Date().toISOString();
      const copy = {
        ...structuredClone(source),
        id: uid('prj'),
        quoteNo,
        version: 1,
        parentId: null,
        revision: 1,
        status: 'draft',
        sentAt: null,
        createdAt: now,
        updatedAt: now,
        client: {
          ...source.client,
          name: `${source.client?.name || 'Untitled'} (Copy)`,
        },
      };
      const saved = await storage.saveProject(copy);
      get().upsertProjectInList(saved);
      return saved;
    });
  },

  deleteProject: async (projectId) => {
    const storage = await getStorage();
    const snapshot = await storage.getProject(projectId);
    await storage.deleteProject(projectId);
    set((s) => ({ projects: s.projects.filter((p) => p.id !== projectId) }));
    return snapshot;
  },

  restoreProject: async (projectSnapshot) => {
    if (!projectSnapshot) return null;
    const storage = await getStorage();
    const saved = await storage.saveProject(projectSnapshot, { force: true });
    get().upsertProjectInList(saved);
    return saved;
  },

  saveCatalogItems: async (items) => {
    set({ catalogSaveStatus: 'saving' });
    const storage = await getStorage();
    const saved = await storage.saveCatalog(items);
    set({ catalog: saved, catalogSaveStatus: 'saved' });
    return saved;
  },

  saveSpecOptionsData: async (opts) => {
    const storage = await getStorage();
    const saved = await storage.saveSpecOptions(opts);
    set({ specOptions: saved });
    return saved;
  },

  saveSettingsData: async (nextSettings) => {
    const storage = await getStorage();
    const saved = await storage.saveSettings(nextSettings);
    applyBrandColor(saved?.company?.brandColor || '#6B2D3F');
    set({ settings: saved });
    return saved;
  },

  exportBackup: async () => {
    const storage = await getStorage();
    const data = await storage.exportAllData();
    const nextSettings = { ...get().settings, lastBackupAt: new Date().toISOString() };
    await storage.saveSettings(nextSettings);
    set({ settings: nextSettings });
    return data;
  },

  importBackup: async (payload) => {
    const storage = await getStorage();
    await storage.importAllData(payload);
    const [projects, catalog, specOptions, settings] = await Promise.all([
      storage.listProjects(),
      storage.getCatalog(),
      storage.getSpecOptions(),
      storage.getSettings(),
    ]);
    applyBrandColor(settings?.company?.brandColor || '#6B2D3F');
    set({ projects, catalog, specOptions, settings, needsSeedPrompt: false });
    return { projects: projects.length, catalog: catalog.length };
  },

  testFirebaseConnection: async () => {
    const storage = await getStorage();
    return storage.testConnection();
  },
}));
