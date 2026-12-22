// src/store/studioStore.js — Shared Design Studio state across Elevation, Plan, and 3D (§9.1).
import { create } from 'zustand';

function readInitialPaletteView() {
  try {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('fq2_paletteView') : null;
    return saved === 'list' ? 'list' : 'grid';
  } catch {
    return 'grid';
  }
}

export const useStudioStore = create((set) => ({
  view: 'elevation', // 'elevation' | 'plan' | '3d'
  activeRunIndex: 0,
  activeRow: 'base',
  selection: null, // { kind: 'module'|'wall'|'opening'|'room', runId?, rowName?, moduleId?, partId?, wallSide?, openingId?, focusField?, anchorRect? }
  hoveredId: null,
  highlightedIds: [],
  inspectorTab: 'selected', // 'selected' | 'add' | 'room'
  measureCardOpen: false,
  ignoredOverflows: {}, // { `${runId}:${rowName}`: true }
  placingKind: null,
  ledgerOpen: false,
  glossaryOpen: false,
  // 3D viewer toggles (used in S4/S5)
  openDoors: false,
  showLabels: false,
  showDimensions: true,
  showCeiling: false,
  showGeometryDebug: false,
  showBase: true,
  showUpper: true,
  showLoft: true,
  showCounter: true,
  showWalls: true,
  isolateRun: false,
  paletteView: readInitialPaletteView(), // 'grid' | 'list'
  cameraPreset: 'iso',
  cameraSeq: 0,

  setView: (view) => set({ view }),
  setActiveRunIndex: (idx) => set({ activeRunIndex: Math.max(0, idx) }),
  setActiveRow: (row) => set({ activeRow: row }),
  setInspectorTab: (tab) => set({ inspectorTab: tab }),

  select: (selection, { openCard = true } = {}) =>
    set({
      selection,
      measureCardOpen: Boolean(selection && openCard),
      inspectorTab: selection ? 'selected' : 'room',
      activeRow: selection?.rowName || 'base',
    }),

  clearSelection: () => set({ selection: null, measureCardOpen: false }),
  closeMeasureCard: () => set({ measureCardOpen: false }),
  setHoveredId: (id) => set({ hoveredId: id }),
  setHighlightedIds: (ids) => set({ highlightedIds: Array.isArray(ids) ? ids : [] }),
  setPlacingKind: (kind) => set({ placingKind: kind }),
  setLedgerOpen: (open) => set({ ledgerOpen: open }),
  setGlossaryOpen: (open) => set({ glossaryOpen: open }),

  markOverflowIgnored: (runId, rowName) =>
    set((s) => ({ ignoredOverflows: { ...s.ignoredOverflows, [`${runId}:${rowName}`]: true } })),
  clearOverflowIgnored: (runId, rowName) =>
    set((s) => {
      const next = { ...s.ignoredOverflows };
      delete next[`${runId}:${rowName}`];
      return { ignoredOverflows: next };
    }),

  toggleOpenDoors: () => set((s) => ({ openDoors: !s.openDoors })),
  toggleShowLabels: () => set((s) => ({ showLabels: !s.showLabels })),
  toggleShowDimensions: () => set((s) => ({ showDimensions: !s.showDimensions })),
  toggleShowCeiling: () => set((s) => ({ showCeiling: !s.showCeiling })),
  toggleGeometryDebug: () => set((s) => ({ showGeometryDebug: !s.showGeometryDebug })),
  toggleShowBase: () => set((s) => ({ showBase: !s.showBase })),
  toggleShowUpper: () => set((s) => ({ showUpper: !s.showUpper })),
  toggleShowLoft: () => set((s) => ({ showLoft: !s.showLoft })),
  toggleShowCounter: () => set((s) => ({ showCounter: !s.showCounter })),
  toggleShowWalls: () => set((s) => ({ showWalls: !s.showWalls })),
  toggleIsolateRun: () => set((s) => ({ isolateRun: !s.isolateRun })),
  setPaletteView: (paletteView) => {
    const next = paletteView === 'list' ? 'list' : 'grid';
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem('fq2_paletteView', next);
    } catch {
      // ignore storage errors
    }
    set({ paletteView: next });
  },
  triggerCameraPreset: (preset) => set((s) => ({ cameraPreset: preset, cameraSeq: s.cameraSeq + 1 })),
}));
