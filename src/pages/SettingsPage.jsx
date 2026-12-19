// src/pages/SettingsPage.jsx — Four collapsible sections: Company, Defaults, Design rules, AI and Data (§13.3).
import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Plus,
  Trash2,
  Download,
  Upload,
  RotateCcw,
  Wifi,
  Sparkles,
} from 'lucide-react';
import { useAppStore, applyBrandColor } from '../store/appStore.js';
import { DEFAULT_DESIGN_RULES } from '../data/seeds.js';
import { convertLegacyBackup } from '../data/legacyImport.js';
import { toast } from '../store/toastStore.js';
import { Button } from '../ui/Button.jsx';
import { IconButton } from '../ui/IconButton.jsx';
import { Badge } from '../ui/Badge.jsx';
import { Toggle } from '../ui/Toggle.jsx';
import { Segmented } from '../ui/Segmented.jsx';
import { ConfirmDialog } from '../ui/ConfirmDialog.jsx';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function CollapsibleSection({ title, subtitle, badge, defaultOpen = false, children }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="bg-surface border border-border rounded-card overflow-hidden">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-canvas/60 transition-colors duration-150 cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0">
          {open ? (
            <ChevronDown className="w-4 h-4 text-muted shrink-0" />
          ) : (
            <ChevronRight className="w-4 h-4 text-muted shrink-0" />
          )}
          <div className="min-w-0">
            <h2 className="text-[16px] font-semibold text-ink">{title}</h2>
            {subtitle && <p className="text-[13px] text-muted truncate">{subtitle}</p>}
          </div>
        </div>
        {badge && <div className="shrink-0">{badge}</div>}
      </button>
      {open && <div className="px-5 pb-5 pt-2 border-t border-border space-y-4">{children}</div>}
    </section>
  );
}

function resizeLogoFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read logo file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const maxSide = 240;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/png'));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export function SettingsPage() {
  const settings = useAppStore((s) => s.settings);
  const storageMode = useAppStore((s) => s.storageMode);
  const saveSettingsData = useAppStore((s) => s.saveSettingsData);
  const exportBackup = useAppStore((s) => s.exportBackup);
  const importBackup = useAppStore((s) => s.importBackup);
  const testFirebaseConnection = useAppStore((s) => s.testFirebaseConnection);

  // Section 1: Company
  const [company, setCompany] = useState(settings.company);
  const [savingCompany, setSavingCompany] = useState(false);

  // Section 2: Defaults
  const [defaults, setDefaults] = useState(settings.defaults);
  const [termsText, setTermsText] = useState((settings.defaults?.terms || []).join('\n'));
  const [incText, setIncText] = useState((settings.defaults?.inclusions || []).join('\n'));
  const [excText, setExcText] = useState((settings.defaults?.exclusions || []).join('\n'));
  const [defaultsError, setDefaultsError] = useState('');
  const [savingDefaults, setSavingDefaults] = useState(false);

  // Section 3: Design rules
  const [rules, setRules] = useState(settings.designRules || DEFAULT_DESIGN_RULES);
  const [savingRules, setSavingRules] = useState(false);

  // Section 4: AI & Data
  const [ai, setAi] = useState(settings.ai || {});
  const [savingAi, setSavingAi] = useState(false);
  const [testingFb, setTestingFb] = useState(false);
  const [fbResult, setFbResult] = useState(null);
  const [testingAi, setTestingAi] = useState(false);
  const [aiResult, setAiResult] = useState(null);
  const [pendingImport, setPendingImport] = useState(null);
  const [pendingLegacy, setPendingLegacy] = useState(null);
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef(null);
  const legacyInputRef = useRef(null);

  useEffect(() => {
    setCompany(settings.company);
    setDefaults(settings.defaults);
    setTermsText((settings.defaults?.terms || []).join('\n'));
    setIncText((settings.defaults?.inclusions || []).join('\n'));
    setExcText((settings.defaults?.exclusions || []).join('\n'));
    setRules(settings.designRules || DEFAULT_DESIGN_RULES);
    setAi(settings.ai || {});
  }, [settings]);

  const scheduleSum = (defaults.paymentSchedule || []).reduce(
    (a, m) => a + (Number(m.percent) || 0),
    0
  );

  const backupDue =
    !settings.lastBackupAt ||
    Date.now() - Date.parse(settings.lastBackupAt) > SEVEN_DAYS_MS;

  const handleSaveCompany = async () => {
    setSavingCompany(true);
    try {
      await saveSettingsData({ ...settings, company });
      toast.success('Company settings saved');
    } catch (err) {
      toast.error(err?.message || 'Could not save company settings');
    } finally {
      setSavingCompany(false);
    }
  };

  const handleLogoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeLogoFile(file);
      setCompany((prev) => ({ ...prev, logoDataUrl: dataUrl }));
      toast.info('Logo resized — click Save company to persist');
    } catch (err) {
      toast.error(err?.message || 'Could not process logo');
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveDefaults = async () => {
    if (scheduleSum !== 100) {
      setDefaultsError(`Payment schedule must total 100% (currently ${scheduleSum}%).`);
      toast.error(`Payment schedule totals ${scheduleSum}% — must be 100%`);
      return;
    }
    setDefaultsError('');
    setSavingDefaults(true);
    try {
      const splitLines = (s) =>
        String(s || '')
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);
      const nextDefaults = {
        ...defaults,
        gstPercent: Number(defaults.gstPercent) || 18,
        validityDays: Math.max(1, Number(defaults.validityDays) || 15),
        paymentSchedule: (defaults.paymentSchedule || []).map((m) => ({
          label: String(m.label || '').trim() || 'Milestone',
          percent: Number(m.percent) || 0,
        })),
        terms: splitLines(termsText),
        inclusions: splitLines(incText),
        exclusions: splitLines(excText),
      };
      await saveSettingsData({ ...settings, defaults: nextDefaults });
      toast.success('Default quotation settings saved');
    } catch (err) {
      toast.error(err?.message || 'Could not save defaults');
    } finally {
      setSavingDefaults(false);
    }
  };

  const handleSaveRules = async () => {
    setSavingRules(true);
    try {
      const cleaned = {};
      for (const [k, defVal] of Object.entries(DEFAULT_DESIGN_RULES)) {
        if (typeof defVal === 'boolean') cleaned[k] = Boolean(rules[k]);
        else {
          const n = Number(rules[k]);
          cleaned[k] = Number.isFinite(n) ? n : defVal;
        }
      }
      await saveSettingsData({ ...settings, designRules: cleaned });
      toast.success('Design rules saved');
    } finally {
      setSavingRules(false);
    }
  };

  const handleSaveAi = async () => {
    setSavingAi(true);
    try {
      await saveSettingsData({ ...settings, ai });
      toast.success('AI settings saved');
    } finally {
      setSavingAi(false);
    }
  };

  const handleTestFirebase = async () => {
    setTestingFb(true);
    try {
      const res = await testFirebaseConnection();
      setFbResult(res);
      toast.success(
        res.mode === 'cloud'
          ? `Connected to Firebase (${res.projectId}) in ${res.latencyMs} ms`
          : `Running in Local mode (localStorage, ${res.latencyMs} ms)`
      );
    } catch (err) {
      toast.error(err?.message || 'Firebase connection failed');
    } finally {
      setTestingFb(false);
    }
  };

  const handleTestAi = async () => {
    setTestingAi(true);
    setAiResult(null);
    const t0 = Date.now();
    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          task: 'whatsapp_message',
          payload: {
            client: 'Connection Test',
            project: company.name || 'Mak Tech Kitchen',
            grandTotal: 100000,
          },
          models: {
            fast: ai.fastModel || 'gemini-3.5-flash-lite',
            accurate: ai.accurateModel || 'gemini-3.8-flash',
          },
          apiKey: ai.geminiApiKey?.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => null);
      const latencyMs = Date.now() - t0;
      if (!res.ok || !data?.ok) {
        const errMsg = data?.error || `AI proxy returned HTTP ${res.status}`;
        setAiResult({ ok: false, error: errMsg, latencyMs });
        toast.error(errMsg);
        return;
      }
      setAiResult({ ok: true, model: data.model, latencyMs });
      toast.success(`Gemini connected (${data.model}) in ${latencyMs} ms`);
    } catch (err) {
      const errMsg = err?.message || 'Could not reach /api/ai';
      setAiResult({ ok: false, error: errMsg, latencyMs: Date.now() - t0 });
      toast.error(errMsg);
    } finally {
      setTestingAi(false);
    }
  };

  const handleExportJson = async () => {
    try {
      const data = await exportBackup();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `formaquote-v2-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Exported ${data.projects.length} projects & ${data.catalog.length} catalog items`);
    } catch (err) {
      toast.error(err?.message || 'Export failed');
    }
  };

  const handleImportFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        if (!parsed || typeof parsed !== 'object') throw new Error('Invalid JSON');
        setPendingImport(parsed);
      } catch {
        toast.error('Could not parse backup JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleConfirmImport = async () => {
    if (!pendingImport || importing) return;
    setImporting(true);
    try {
      const summary = await importBackup(pendingImport);
      setPendingImport(null);
      toast.success(`Imported ${summary.projects} projects and ${summary.catalog} catalog items`);
    } catch (err) {
      toast.error(err?.message || 'Import failed');
    } finally {
      setImporting(false);
    }
  };

  const handleLegacyFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        const converted = convertLegacyBackup(parsed);
        setPendingLegacy(converted);
      } catch (err) {
        toast.error(err?.message || 'Could not read old FormaQuote backup.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleConfirmLegacyImport = async () => {
    if (!pendingLegacy || importing) return;
    setImporting(true);
    try {
      const curProjects = useAppStore.getState().projects;
      const curCatalog = useAppStore.getState().catalog;
      await importBackup({
        projects: [...pendingLegacy.projects, ...curProjects],
        catalog: pendingLegacy.catalog.length ? [...pendingLegacy.catalog, ...curCatalog] : curCatalog,
      });
      toast.success(
        `Imported ${pendingLegacy.projects.length} legacy project(s) and ${pendingLegacy.catalog.length} catalog item(s)`
      );
      setPendingLegacy(null);
    } catch (err) {
      toast.error(err?.message || 'Legacy import failed');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-4 md:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-semibold leading-tight text-ink">Settings</h1>
          <p className="text-[14px] text-muted">Studio branding, quotation defaults, design rules, and backups.</p>
        </div>
        {/* Global storage pill lives in Settings ONLY (§3.4) */}
        <Badge variant={storageMode === 'cloud' ? 'success' : 'neutral'} dot>
          Storage: {storageMode === 'cloud' ? 'Cloud' : 'Local'}
        </Badge>
      </div>

      {/* 1. Company */}
      <CollapsibleSection
        title="1. Company"
        subtitle={company.name || 'Mak Tech Kitchen'}
        defaultOpen
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="st-cname" className="text-[12px] font-medium text-muted">Company name</label>
            <input
              id="st-cname"
              value={company.name || ''}
              onChange={(e) => setCompany({ ...company, name: e.target.value })}
              className="h-11 px-3 bg-surface border border-border rounded-input text-[14px]"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="st-tag" className="text-[12px] font-medium text-muted">Tagline</label>
            <input
              id="st-tag"
              value={company.tagline || ''}
              onChange={(e) => setCompany({ ...company, tagline: e.target.value })}
              className="h-11 px-3 bg-surface border border-border rounded-input text-[14px]"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="st-phone" className="text-[12px] font-medium text-muted">Phone</label>
            <input
              id="st-phone"
              value={company.phone || ''}
              onChange={(e) => setCompany({ ...company, phone: e.target.value })}
              className="h-11 px-3 bg-surface border border-border rounded-input text-[14px] tabular-nums"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="st-email" className="text-[12px] font-medium text-muted">Email</label>
            <input
              id="st-email"
              value={company.email || ''}
              onChange={(e) => setCompany({ ...company, email: e.target.value })}
              className="h-11 px-3 bg-surface border border-border rounded-input text-[14px]"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="st-gstin" className="text-[12px] font-medium text-muted">GSTIN</label>
            <input
              id="st-gstin"
              value={company.gstin || ''}
              onChange={(e) => setCompany({ ...company, gstin: e.target.value })}
              className="h-11 px-3 bg-surface border border-border rounded-input text-[14px]"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="st-brand" className="text-[12px] font-medium text-muted">Brand color (updates live)</label>
            <div className="flex items-center gap-2">
              <input
                id="st-brand"
                type="color"
                value={company.brandColor || '#6B2D3F'}
                onChange={(e) => {
                  const hex = e.target.value;
                  setCompany({ ...company, brandColor: hex });
                  applyBrandColor(hex);
                }}
                className="h-11 w-14 p-1 bg-surface border border-border rounded-input cursor-pointer"
              />
              <input
                type="text"
                aria-label="Brand color hex"
                value={company.brandColor || '#6B2D3F'}
                onChange={(e) => {
                  const hex = e.target.value;
                  setCompany({ ...company, brandColor: hex });
                  if (/^#[0-9a-fA-F]{6}$/.test(hex)) applyBrandColor(hex);
                }}
                className="flex-1 h-11 px-3 bg-surface border border-border rounded-input text-[14px] font-mono"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="st-addr" className="text-[12px] font-medium text-muted">Address</label>
          <input
            id="st-addr"
            value={company.address || ''}
            onChange={(e) => setCompany({ ...company, address: e.target.value })}
            className="h-11 px-3 bg-surface border border-border rounded-input text-[14px]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {company.logoDataUrl && (
            <img
              src={company.logoDataUrl}
              alt="Company logo"
              className="h-12 w-auto rounded border border-border bg-white p-1"
            />
          )}
          <label className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-input border border-border bg-surface hover:bg-canvas text-[14px] font-medium cursor-pointer">
            <Upload className="w-4 h-4" />
            <span>{company.logoDataUrl ? 'Replace logo' : 'Upload logo'}</span>
            <input type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
          </label>
          {company.logoDataUrl && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setCompany({ ...company, logoDataUrl: '' })}
            >
              Remove logo
            </Button>
          )}
        </div>

        <div className="flex justify-end pt-2">
          <Button variant="primary" loading={savingCompany} onClick={handleSaveCompany}>
            Save company
          </Button>
        </div>
      </CollapsibleSection>

      {/* 2. Defaults */}
      <CollapsibleSection
        title="2. Defaults"
        subtitle="GST %, validity days, payment schedule (must total 100%), terms, and length units"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Toggle
            checked={Boolean(defaults.gstEnabled)}
            onChange={(gstEnabled) => setDefaults({ ...defaults, gstEnabled })}
            label="Enable GST by default"
          />
          <Segmented
            ariaLabel="Display unit format"
            value={defaults.displayUnit || 'ftin'}
            onChange={(displayUnit) => setDefaults({ ...defaults, displayUnit })}
            options={[
              { value: 'ftin', label: "Feet-Inch (10'-6\")" },
              { value: 'dec', label: 'Decimal (10.5 ft)' },
              { value: 'mm', label: 'Metric (mm)' },
            ]}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="st-gst" className="text-[12px] font-medium text-muted">Default GST %</label>
            <input
              id="st-gst"
              type="text"
              inputMode="decimal"
              value={defaults.gstPercent ?? 18}
              onChange={(e) => setDefaults({ ...defaults, gstPercent: e.target.value })}
              className="h-11 px-3 bg-surface border border-border rounded-input text-[14px] tabular-nums"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="st-valid" className="text-[12px] font-medium text-muted">Quote validity (days)</label>
            <input
              id="st-valid"
              type="text"
              inputMode="numeric"
              value={defaults.validityDays ?? 15}
              onChange={(e) => setDefaults({ ...defaults, validityDays: e.target.value })}
              className="h-11 px-3 bg-surface border border-border rounded-input text-[14px] tabular-nums"
            />
          </div>
        </div>

        {/* Payment schedule */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold text-ink">Payment schedule</span>
            <Badge variant={scheduleSum === 100 ? 'success' : 'danger'}>
              Total: {scheduleSum}% {scheduleSum === 100 ? '(OK)' : '(must be 100%)'}
            </Badge>
          </div>

          {(defaults.paymentSchedule || []).map((m, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="text"
                aria-label={`Milestone ${idx + 1} label`}
                value={m.label}
                onChange={(e) => {
                  const next = (defaults.paymentSchedule || []).map((x, i) =>
                    i === idx ? { ...x, label: e.target.value } : x
                  );
                  setDefaults({ ...defaults, paymentSchedule: next });
                }}
                className="flex-1 h-10 px-3 bg-surface border border-border rounded-input text-[14px]"
              />
              <div className="flex items-center gap-1 w-24">
                <input
                  type="text"
                  inputMode="decimal"
                  aria-label={`Milestone ${idx + 1} percent`}
                  value={m.percent}
                  onChange={(e) => {
                    const next = (defaults.paymentSchedule || []).map((x, i) =>
                      i === idx ? { ...x, percent: e.target.value } : x
                    );
                    setDefaults({ ...defaults, paymentSchedule: next });
                    setDefaultsError('');
                  }}
                  className="w-full h-10 px-2.5 bg-surface border border-border rounded-input text-[14px] text-right tabular-nums"
                />
                <span className="text-[13px] text-muted">%</span>
              </div>
              <IconButton
                aria-label="Remove milestone"
                variant="danger"
                size="sm"
                onClick={() =>
                  setDefaults({
                    ...defaults,
                    paymentSchedule: (defaults.paymentSchedule || []).filter((_, i) => i !== idx),
                  })
                }
              >
                <Trash2 className="w-4 h-4" />
              </IconButton>
            </div>
          ))}

          <Button
            variant="secondary"
            size="sm"
            onClick={() =>
              setDefaults({
                ...defaults,
                paymentSchedule: [...(defaults.paymentSchedule || []), { label: 'Stage', percent: 0 }],
              })
            }
          >
            <Plus className="w-4 h-4" /> Add milestone
          </Button>

          {defaultsError && (
            <p role="alert" className="text-[13px] text-danger font-medium">
              {defaultsError}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="st-terms" className="text-[12px] font-medium text-muted">Default terms (1 per line)</label>
            <textarea
              id="st-terms"
              rows={4}
              value={termsText}
              onChange={(e) => setTermsText(e.target.value)}
              className="p-2.5 bg-surface border border-border rounded-input text-[13px]"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="st-inc" className="text-[12px] font-medium text-muted">Inclusions (1 per line)</label>
            <textarea
              id="st-inc"
              rows={4}
              value={incText}
              onChange={(e) => setIncText(e.target.value)}
              className="p-2.5 bg-surface border border-border rounded-input text-[13px]"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="st-exc" className="text-[12px] font-medium text-muted">Exclusions (1 per line)</label>
            <textarea
              id="st-exc"
              rows={4}
              value={excText}
              onChange={(e) => setExcText(e.target.value)}
              className="p-2.5 bg-surface border border-border rounded-input text-[13px]"
            />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <Button variant="primary" loading={savingDefaults} onClick={handleSaveDefaults}>
            Save defaults
          </Button>
        </div>
      </CollapsibleSection>

      {/* 3. Design rules */}
      <CollapsibleSection
        title="3. Design rules"
        subtitle="Starting dimensions, formula factors (carcass 0.92, gallery 0.8, light points 0.105), and default toggles"
      >
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {[
            ['baseH', 'Base height (ft)'],
            ['baseD', 'Base depth (ft)'],
            ['upperH', 'Upper height (ft)'],
            ['upperD', 'Upper depth (ft)'],
            ['upperElevation', 'Upper elevation (ft)'],
            ['loftH', 'Loft height (ft)'],
            ['loftD', 'Loft depth (ft)'],
            ['loftMinCeilingFt', 'Loft min ceiling (ft)'],
            ['tallH', 'Tall / wardrobe height (ft)'],
            ['tallD', 'Tall / wardrobe depth (ft)'],
            ['cornerDepth', 'Corner depth (ft)'],
            ['drawerEveryFt', 'Drawer spacing (ft)'],
            ['carcassFactor', 'Carcass factor'],
            ['gallerySetsPerDrawer', 'Gallery factor'],
            ['hingeSqftPerUnit', 'Hinge sq.ft / unit'],
            ['lightPointsPerSqft', 'Light pts / sq.ft'],
          ].map(([key, label]) => (
            <div key={key} className="flex flex-col gap-1">
              <label htmlFor={`dr-${key}`} className="text-[12px] font-medium text-muted">
                {label}
              </label>
              <input
                id={`dr-${key}`}
                type="text"
                inputMode="decimal"
                value={rules[key] ?? ''}
                onChange={(e) => setRules({ ...rules, [key]: e.target.value })}
                className="h-10 px-3 bg-surface border border-border rounded-input text-[14px] tabular-nums"
              />
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-5 pt-1">
          <Toggle
            checked={Boolean(rules.enableStoneDefault)}
            onChange={(v) => setRules({ ...rules, enableStoneDefault: v })}
            label="Stone installation default"
          />
          <Toggle
            checked={Boolean(rules.enableDemolitionDefault)}
            onChange={(v) => setRules({ ...rules, enableDemolitionDefault: v })}
            label="Old platform demolition default"
          />
          <Toggle
            checked={Boolean(rules.enablePlumbingOptional)}
            onChange={(v) => setRules({ ...rules, enablePlumbingOptional: v })}
            label="Kitchen plumbing optional (OFF by default)"
          />
        </div>

        <div className="flex items-center justify-between pt-2">
          <Button
            variant="secondary"
            onClick={() => {
              setRules({ ...DEFAULT_DESIGN_RULES });
              toast.info('Reset to starting values — click Save design rules to persist');
            }}
          >
            <RotateCcw className="w-4 h-4" /> Reset to starting values
          </Button>
          <Button variant="primary" loading={savingRules} onClick={handleSaveRules}>
            Save design rules
          </Button>
        </div>
      </CollapsibleSection>

      {/* 4. AI and Data */}
      <CollapsibleSection
        title="4. AI and Data"
        subtitle="Gemini API models, Firebase test, and JSON backup / restore"
        badge={backupDue ? <Badge variant="warning" dot>Backup due</Badge> : <Badge variant="success">Backed up</Badge>}
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="ai-key" className="text-[12px] font-medium text-muted">
              Optional Gemini key
            </label>
            <input
              id="ai-key"
              type="password"
              value={ai.geminiApiKey || ''}
              onChange={(e) => setAi({ ...ai, geminiApiKey: e.target.value })}
              placeholder="Uses server GEMINI_API_KEY if empty"
              className="h-11 px-3 bg-surface border border-border rounded-input text-[14px]"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="ai-fast" className="text-[12px] font-medium text-muted">Fast model</label>
            <input
              id="ai-fast"
              value={ai.fastModel || ''}
              onChange={(e) => setAi({ ...ai, fastModel: e.target.value })}
              className="h-11 px-3 bg-surface border border-border rounded-input text-[14px]"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="ai-acc" className="text-[12px] font-medium text-muted">Accurate model</label>
            <input
              id="ai-acc"
              value={ai.accurateModel || ''}
              onChange={(e) => setAi({ ...ai, accurateModel: e.target.value })}
              className="h-11 px-3 bg-surface border border-border rounded-input text-[14px]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <Button variant="primary" loading={savingAi} onClick={handleSaveAi}>
            Save AI settings
          </Button>
          <Button variant="secondary" loading={testingAi} onClick={handleTestAi}>
            <Sparkles className="w-4 h-4" /> Test connection
          </Button>
          <Button variant="secondary" loading={testingFb} onClick={handleTestFirebase}>
            <Wifi className="w-4 h-4" /> Test Firebase
          </Button>
        </div>

        {aiResult && (
          <div
            className={`text-[13px] rounded-input px-3 py-2 tabular-nums border ${
              aiResult.ok
                ? 'text-muted bg-canvas border-border'
                : 'text-danger bg-danger/5 border-danger/30'
            }`}
          >
            {aiResult.ok ? (
              <>
                Gemini AI: <strong className="text-ink">Connected</strong> · Model:{' '}
                <strong className="text-ink">{aiResult.model}</strong> · Latency:{' '}
                <strong className="text-ink">{aiResult.latencyMs} ms</strong>
              </>
            ) : (
              <>
                Gemini AI error ({aiResult.latencyMs} ms):{' '}
                <strong className="font-medium">{aiResult.error}</strong>
              </>
            )}
          </div>
        )}

        {fbResult && (
          <div className="text-[13px] text-muted bg-canvas border border-border rounded-input px-3 py-2 tabular-nums">
            Mode: <strong className="text-ink">{fbResult.mode}</strong> · Target:{' '}
            <strong className="text-ink">{fbResult.projectId}</strong> · Latency:{' '}
            <strong className="text-ink">{fbResult.latencyMs} ms</strong>
          </div>
        )}

        <div className="border-t border-border pt-4 flex flex-wrap items-center gap-2.5">
          <Button variant="secondary" onClick={handleExportJson}>
            <Download className="w-4 h-4" /> Export JSON
          </Button>
          <Button variant="secondary" onClick={() => fileInputRef.current?.click()}>
            <Upload className="w-4 h-4" /> Import JSON
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={handleImportFileChange}
          />
          <Button variant="ghost" onClick={() => legacyInputRef.current?.click()}>
            Import old FormaQuote backup
          </Button>
          <input
            ref={legacyInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={handleLegacyFileChange}
          />
        </div>
      </CollapsibleSection>

      <ConfirmDialog
        open={Boolean(pendingImport)}
        onClose={() => setPendingImport(null)}
        onConfirm={handleConfirmImport}
        loading={importing}
        title="Restore JSON backup?"
        message={
          pendingImport
            ? `Import ${pendingImport.projects?.length || 0} projects and ${
                pendingImport.catalog?.length || 0
              } catalog items? Matching items will be overwritten.`
            : ''
        }
        confirmLabel="Restore backup"
      />

      <ConfirmDialog
        open={Boolean(pendingLegacy)}
        onClose={() => setPendingLegacy(null)}
        onConfirm={handleConfirmLegacyImport}
        loading={importing}
        title="Import old FormaQuote backup?"
        message={
          pendingLegacy
            ? `Found ${pendingLegacy.projects.length} quotation(s) (rooms mapped to the 15 clean types, lines as manual) and ${
                pendingLegacy.catalog.length
              } catalog item(s).${
                pendingLegacy.ignoredPlanStudies
                  ? ` ${pendingLegacy.ignoredPlanStudies} legacy plan study item(s) will be skipped.`
                  : ''
              }`
            : ''
        }
        confirmLabel="Import legacy data"
      />
    </div>
  );
}

export default SettingsPage;
