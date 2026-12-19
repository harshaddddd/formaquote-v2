// src/data/saveQueue.js — Debounced (700ms), serialized, 3-retry SaveQueue with crash mirror (§0.6, §13.4).

export function createSaveQueue({
  saveFn,
  mirrorFn,
  clearMirrorFn,
  onStatus,
  onConflict,
  debounceMs = 700,
  maxRetries = 3,
  baseBackoffMs = 300,
}) {
  let loaded = false;
  let timer = null;
  let inFlight = false;
  let pending = null;
  let lastFailed = null;
  let status = 'saved'; // 'saved' | 'saving' | 'retrying' | 'error' | 'conflict'

  const setStatus = (next, meta) => {
    status = next;
    if (onStatus) onStatus(next, meta);
  };

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  async function runLoop() {
    if (inFlight || !pending) return;
    inFlight = true;

    while (pending) {
      const payload = pending;
      pending = null;
      lastFailed = null;
      setStatus('saving');

      let attempt = 0;
      let ok = false;
      let lastErr = null;

      while (attempt <= maxRetries) {
        try {
          const saved = await saveFn(payload);
          ok = true;
          if (clearMirrorFn) clearMirrorFn(payload);
          if (!pending) setStatus('saved', saved);
          break;
        } catch (err) {
          lastErr = err;
          if (err && err.name === 'ConflictError') {
            lastFailed = payload;
            setStatus('conflict', err);
            if (onConflict) onConflict(err, payload);
            inFlight = false;
            return;
          }
          attempt += 1;
          if (attempt <= maxRetries) {
            setStatus('retrying', { attempt, maxRetries, error: err });
            await sleep(baseBackoffMs * attempt);
          }
        }
      }

      if (!ok) {
        lastFailed = payload;
        setStatus('error', lastErr);
        inFlight = false;
        return;
      }
    }

    inFlight = false;
  }

  return {
    markLoaded() {
      loaded = true;
    },

    resetLoaded() {
      loaded = false;
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      pending = null;
      lastFailed = null;
    },

    enqueue(payload) {
      if (!loaded) return false;
      pending = payload;
      if (mirrorFn) mirrorFn(payload);
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        runLoop();
      }, debounceMs);
      return true;
    },

    async flush() {
      if (!loaded) return;
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      if (pending) {
        await runLoop();
      }
    },

    async retry() {
      if (!lastFailed) return;
      pending = lastFailed;
      lastFailed = null;
      await runLoop();
    },

    getStatus() {
      return status;
    },

    isPending() {
      return Boolean(pending || timer || inFlight);
    },

    attachWindowListeners() {
      if (typeof window === 'undefined') return () => {};
      const onVis = () => {
        if (document.visibilityState === 'hidden') this.flush();
      };
      const onUnload = () => {
        if (pending && mirrorFn) mirrorFn(pending);
        this.flush();
      };
      document.addEventListener('visibilitychange', onVis);
      window.addEventListener('beforeunload', onUnload);
      return () => {
        document.removeEventListener('visibilitychange', onVis);
        window.removeEventListener('beforeunload', onUnload);
      };
    },
  };
}
