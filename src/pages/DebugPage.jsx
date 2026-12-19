// src/pages/DebugPage.jsx — Hidden single diagnostics page (#/debug) (§2.3, Stage S9).
import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Wifi, Trash2, ExternalLink } from 'lucide-react';
import { useAppStore } from '../store/appStore.js';
import { hasWebGLSupport } from '../design/snapshot3D.js';
import { Button } from '../ui/Button.jsx';
import { Badge } from '../ui/Badge.jsx';
import { toast } from '../store/toastStore.js';

function estimateLocalStorageKB() {
  if (typeof window === 'undefined' || !window.localStorage) return 0;
  let bytes = 0;
  for (let i = 0; i < window.localStorage.length; i++) {
    const k = window.localStorage.key(i);
    if (k && k.startsWith('fq2_')) {
      bytes += (k.length + (window.localStorage.getItem(k)?.length || 0)) * 2;
    }
  }
  return Math.round((bytes / 1024) * 10) / 10;
}

export function DebugPage() {
  const storageMode = useAppStore((s) => s.storageMode);
  const projects = useAppStore((s) => s.projects);
  const catalog = useAppStore((s) => s.catalog);
  const testFirebaseConnection = useAppStore((s) => s.testFirebaseConnection);

  const [testing, setTesting] = useState(false);
  const [pingResult, setPingResult] = useState(null);
  const [lsKb, setLsKb] = useState(() => estimateLocalStorageKB());

  const webgl = useMemo(() => hasWebGLSupport(), []);
  const speech = useMemo(
    () =>
      typeof window !== 'undefined' &&
      Boolean(window.SpeechRecognition || window.webkitSpeechRecognition),
    []
  );

  const handleTest = async () => {
    setTesting(true);
    try {
      const res = await testFirebaseConnection();
      setPingResult(res);
      toast.success(`Storage OK (${res.mode}, ${res.latencyMs} ms)`);
    } catch (err) {
      toast.error(err?.message || 'Storage test failed');
    } finally {
      setTesting(false);
    }
  };

  const clearMirrors = () => {
    if (typeof window === 'undefined' || !window.localStorage) return;
    let cleared = 0;
    const keys = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith('fq2_mirror_')) keys.push(k);
    }
    keys.forEach((k) => {
      window.localStorage.removeItem(k);
      cleared++;
    });
    setLsKb(estimateLocalStorageKB());
    toast.info(`Cleared ${cleared} crash-recovery mirror(s)`);
  };

  return (
    <div className="min-h-screen bg-canvas text-ink p-4 md:p-6">
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <Link
              to="/projects"
              className="inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-ink mb-1"
            >
              <ArrowLeft className="w-4 h-4" /> Back to Projects
            </Link>
            <h1 className="text-[24px] font-semibold">Diagnostics (#/debug)</h1>
          </div>
          <Badge variant="brand">FormaQuote v2.0</Badge>
        </div>

        <div className="bg-surface border border-border rounded-card p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px] tabular-nums">
          <div><span className="text-muted">Storage mode:</span> <strong className="uppercase">{storageMode}</strong></div>
          <div><span className="text-muted">Firestore prefix:</span> <code>fq2_</code></div>
          <div><span className="text-muted">Projects:</span> <strong>{projects.length}</strong></div>
          <div><span className="text-muted">Catalog items:</span> <strong>{catalog.length}</strong></div>
          <div><span className="text-muted">LocalStorage (fq2_*):</span> <strong>{lsKb} KB</strong></div>
          <div><span className="text-muted">Viewport:</span> <strong>{typeof window !== 'undefined' ? `${window.innerWidth}×${window.innerHeight}` : '—'}</strong></div>
          <div><span className="text-muted">WebGL 3D support:</span> <strong>{webgl ? 'Available' : 'Unavailable (2D fallback)'}</strong></div>
          <div><span className="text-muted">Web Speech Mic:</span> <strong>{speech ? 'Supported' : 'Not supported'}</strong></div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary" loading={testing} onClick={handleTest}>
            <Wifi className="w-4 h-4" /> Test storage connection
          </Button>
          <Button variant="secondary" onClick={clearMirrors}>
            <Trash2 className="w-4 h-4" /> Clear crash mirrors
          </Button>
          <Link to="/ui">
            <Button variant="secondary">
              <ExternalLink className="w-4 h-4" /> Open UI Kit (#/ui)
            </Button>
          </Link>
        </div>

        {pingResult && (
          <pre className="bg-surface border border-border rounded-card p-4 text-[12px] overflow-x-auto">
            {JSON.stringify(pingResult, null, 2)}
          </pre>
        )}
      </div>
    </div>
  );
}

export default DebugPage;
