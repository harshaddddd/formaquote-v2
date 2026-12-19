// src/design/snapshot3D.js — Cached 3D snapshot store for PDF Design Appendix (§9.4 item 10).
import { hashRoomDesign } from './materials3D.js';

const snapshotCache = new Map(); // key = `${roomId}:${view}:${hash}` -> dataUrl
let activeCapturer = null; // { roomId, capture: (view, width, height) => Promise<string|null> }

export function register3DCapturer(roomId, captureFn) {
  activeCapturer = { roomId, capture: captureFn };
  return () => {
    if (activeCapturer && activeCapturer.capture === captureFn) {
      activeCapturer = null;
    }
  };
}

export function getCachedSnapshot(room, view = 'iso') {
  if (!room) return null;
  const key = `${room.id}:${view}:${hashRoomDesign(room)}`;
  return snapshotCache.get(key) || null;
}

export function setCachedSnapshot(room, view, dataUrl) {
  if (!room || !dataUrl) return;
  const key = `${room.id}:${view}:${hashRoomDesign(room)}`;
  snapshotCache.set(key, dataUrl);
}

export async function snapshotRoom(room, view = 'iso') {
  if (!room) return null;
  const cached = getCachedSnapshot(room, view);
  if (cached) return cached;
  if (activeCapturer && activeCapturer.roomId === room.id) {
    try {
      const url = await activeCapturer.capture(view, 1600, 1000);
      if (url) {
        setCachedSnapshot(room, view, url);
        return url;
      }
    } catch {
      return null;
    }
  }
  return null;
}

export function hasWebGLSupport() {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}
