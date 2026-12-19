// src/pages/ProjectShell.jsx — Unified project workspace shell (top bar, Undo/Redo, Save pill, Audit pill, 4 tabs) (§3.4, §10.5).
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Undo2,
  Redo2,
  FileText,
  AlertTriangle,
  CheckCircle2,
  User,
  ScrollText,
  Search,
  Sliders,
  GitBranch,
  Copy,
  Bookmark,
  Save,
  MessageSquare,
  Keyboard,
} from 'lucide-react';
import { useProjectStore } from '../store/projectStore.js';
import { useAppStore } from '../store/appStore.js';
import { useStudioStore } from '../store/studioStore.js';
import { toast } from '../store/toastStore.js';
import { auditQuotation, formatINR, computeTotals } from '../core/money.js';
import { collectProjectMeasurements } from '../core/ledger.js';
import { Button } from '../ui/Button.jsx';
import { IconButton } from '../ui/IconButton.jsx';
import { Badge } from '../ui/Badge.jsx';
import { Tabs } from '../ui/Tabs.jsx';
import { Select } from '../ui/Select.jsx';
import { Modal } from '../ui/Modal.jsx';
import { KebabMenu } from '../ui/KebabMenu.jsx';
import { SkeletonCard } from '../ui/Skeleton.jsx';
import { EmptyState } from '../ui/EmptyState.jsx';
import { QuoteTab } from './QuoteTab.jsx';
import { PlanTab } from './PlanTab.jsx';
import { PreviewTab } from './PreviewTab.jsx';
import { DesignStudio } from '../design/DesignStudio.jsx';
import { ClientModal } from '../components/ClientModal.jsx';
import { TermsModal } from '../components/TermsModal.jsx';
import { AdjustmentsModal } from '../components/AdjustmentsModal.jsx';
import { AuditBar } from '../components/AuditBar.jsx';
import { GlobalSpecModal } from '../components/GlobalSpecModal.jsx';
import { FindReplaceModal } from '../components/FindReplaceModal.jsx';
import { ShortcutsModal } from '../components/ShortcutsModal.jsx';

const STATUS_OPTIONS = [
  { value: 'draft', label: 'Draft' },
  { value: 'sent', label: 'Sent' },
  { value: 'negotiation', label: 'Negotiation' },
  { value: 'won', label: 'Won' },
  { value: 'lost', label: 'Lost' },
];

export function ProjectShell() {
  const { id, tab = 'quote' } = useParams();
  const navigate = useNavigate();

  const project = useProjectStore((s) => s.project);
  const loading = useProjectStore((s) => s.loading);
  const error = useProjectStore((s) => s.error);
  const saveStatus = useProjectStore((s) => s.saveStatus);
  const pastLen = useProjectStore((s) => s.past.length);
  const futureLen = useProjectStore((s) => s.future.length);
  const loadProject = useProjectStore((s) => s.loadProject);
  const unloadProject = useProjectStore((s) => s.unloadProject);
  const mutate = useProjectStore((s) => s.mutate);
  const undo = useProjectStore((s) => s.undo);
  const redo = useProjectStore((s) => s.redo);
  const saveNow = useProjectStore((s) => s.saveNow);
  const retrySave = useProjectStore((s) => s.retrySave);
  const resolveConflict = useProjectStore((s) => s.resolveConflict);
  const updateLine = useProjectStore((s) => s.updateLine);
  const applyGlobalSpec = useProjectStore((s) => s.applyGlobalSpec);
  const createRevision = useProjectStore((s) => s.createRevision);
  const saveAsTemplate = useProjectStore((s) => s.saveAsTemplate);
  const setActiveRoomId = useProjectStore((s) => s.setActiveRoomId);

  const duplicateProject = useAppStore((s) => s.duplicateProject);
  const specOptions = useAppStore((s) => s.specOptions);
  const catalog = useAppStore((s) => s.catalog);

  const [nameText, setNameText] = useState('');
  const [auditOpen, setAuditOpen] = useState(false);
  const [clientOpen, setClientOpen] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const [adjOpen, setAdjOpen] = useState(false);
  const [globalSpecOpen, setGlobalSpecOpen] = useState(false);
  const [findReplaceOpen, setFindReplaceOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const validTab = ['plan', 'design', 'quote', 'preview'].includes(tab) ? tab : 'quote';

  useEffect(() => {
    if (id) loadProject(id);
    return () => unloadProject();
  }, [id, loadProject, unloadProject]);

  useEffect(() => {
    if (project?.client?.name !== undefined) setNameText(project.client.name);
  }, [project?.client?.name]);

  // Shared 50-step Undo/Redo + `?` Shortcuts card
  useEffect(() => {
    const onKey = (e) => {
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) return;
      if (e.key === '?' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
        return;
      }
      if (!(e.ctrlKey || e.metaKey)) return;
      const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) {
        e.preventDefault();
        if (undo()) toast.info('Undone');
      } else if ((k === 'z' && e.shiftKey) || k === 'y') {
        e.preventDefault();
        if (redo()) toast.info('Redone');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo]);

  const auditIssues = useMemo(() => (project ? auditQuotation(project) : []), [project]);
  const unverifiedDimsCount = useMemo(
    () => (project ? collectProjectMeasurements(project).unverifiedCount : 0),
    [project]
  );

  if (loading && !project) {
    return (
      <div className="min-h-screen bg-canvas p-6 max-w-4xl mx-auto space-y-4">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
        <EmptyState
          title="Project not found"
          description={error || 'This quotation may have been deleted or moved.'}
          actionLabel="Back to Projects"
          onAction={() => navigate('/projects')}
        />
      </div>
    );
  }

  const commitName = () => {
    const trimmed = nameText.trim();
    if (!trimmed) {
      setNameText(project.client?.name || 'Untitled');
      return;
    }
    if (trimmed !== project.client?.name) {
      mutate((p) => ({ ...p, client: { ...p.client, name: trimmed } }));
    }
  };

  const handleStatusChange = (nextStatus) => {
    const now = new Date().toISOString();
    mutate((p) => ({
      ...p,
      status: nextStatus,
      sentAt: nextStatus === 'sent' ? p.sentAt || now : p.sentAt,
    }));
    toast.success(`Status updated to ${nextStatus}`);
  };

  const handleFindReplace = (findStr, replaceStr) => {
    const esc = findStr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(esc, 'gi');
    let replaced = 0;
    mutate((p) => ({
      ...p,
      rooms: (p.rooms || []).map((r) => ({
        ...r,
        items: (r.items || []).map((it) => {
          const nextTitle = String(it.title || '').replace(re, () => {
            replaced++;
            return replaceStr;
          });
          const nextDesc = String(it.description || '').replace(re, () => {
            replaced++;
            return replaceStr;
          });
          return { ...it, title: nextTitle, description: nextDesc };
        }),
      })),
    }));
    toast.success(`Replaced ${replaced} occurrence(s)`);
  };

  const handleCopyQuickWhatsApp = async () => {
    const t = computeTotals(project);
    const lines = [
      `Hello ${project.client?.name || 'Sir/Madam'},`,
      `Here is the interior estimate (${project.quoteNo} v${project.version || 1}) from Mak Tech Kitchen:`,
      ...t.rooms
        .filter((r) => r.kind === 'included')
        .map((r) => `• ${r.name}: ₹${formatINR(r.total)}`),
      t.discountAmount > 0 ? `Discount: -₹${formatINR(t.discountAmount)}` : null,
      t.gstAmount > 0 ? `GST: ₹${formatINR(t.gstAmount)}` : null,
      `Final Estimate: ₹${formatINR(t.grandTotal)}`,
      t.totalSavings > 0 ? `Big savings of ₹${formatINR(t.totalSavings)}/-` : null,
    ].filter(Boolean);
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      toast.success('WhatsApp summary copied');
    } catch {
      toast.info('Clipboard blocked — full WhatsApp copy is available in Preview.');
    }
  };

  const renderSavePill = () => {
    if (saveStatus === 'saving') return <Badge variant="warning" dot>Saving…</Badge>;
    if (saveStatus === 'retrying') return <Badge variant="warning" dot>Retrying…</Badge>;
    if (saveStatus === 'error') {
      return (
        <button type="button" onClick={retrySave} className="cursor-pointer">
          <Badge variant="danger" dot>Not saved - Retry</Badge>
        </button>
      );
    }
    if (saveStatus === 'conflict') {
      return <Badge variant="danger" dot>Conflict</Badge>;
    }
    return <Badge variant="success" dot>Saved</Badge>;
  };

  return (
    <div className="min-h-screen bg-canvas flex flex-col">
      {/* Top Bar (§3.4) */}
      <header className="no-print bg-surface border-b border-border px-3 md:px-4 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Button variant="ghost" size="sm" onClick={() => navigate('/projects')}>
            <ArrowLeft className="w-4 h-4" /> Projects
          </Button>
          <input
            aria-label="Project name"
            value={nameText}
            onChange={(e) => setNameText(e.target.value)}
            onBlur={commitName}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            className="text-[16px] font-semibold bg-transparent border border-transparent hover:border-border focus:border-brand focus:bg-surface rounded-[8px] px-2 py-1 min-w-[120px] max-w-[240px]"
          />
          <Badge variant="neutral">
            {project.quoteNo}
            {project.version > 1 ? ` · v${project.version}` : ''}
          </Badge>
          {renderSavePill()}
          {unverifiedDimsCount > 0 && (
            <button
              type="button"
              onClick={() => {
                useStudioStore.getState().setLedgerOpen(true);
                navigate(`/project/${project.id}/design`);
              }}
              className="cursor-pointer"
            >
              <Badge variant="warning" dot>{unverifiedDimsCount} unverified</Badge>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <Select
            aria-label="Quote status"
            size="sm"
            value={project.status || 'draft'}
            onChange={handleStatusChange}
            options={STATUS_OPTIONS}
            className="w-28 hidden sm:flex"
          />

          <IconButton
            aria-label="Undo (Ctrl+Z)"
            size="sm"
            disabled={pastLen === 0}
            onClick={() => undo()}
          >
            <Undo2 className="w-4 h-4" />
          </IconButton>
          <IconButton
            aria-label="Redo (Ctrl+Shift+Z)"
            size="sm"
            disabled={futureLen === 0}
            onClick={() => redo()}
          >
            <Redo2 className="w-4 h-4" />
          </IconButton>

          <button
            type="button"
            onClick={() => setAuditOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 h-9 px-2.5 rounded-input border border-border bg-surface hover:bg-canvas text-[12px] font-medium cursor-pointer"
          >
            {auditIssues.length > 0 ? (
              <>
                <AlertTriangle className="w-3.5 h-3.5 text-warning" />
                <span>Audit ({auditIssues.length})</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-success" />
                <span>Audit OK</span>
              </>
            )}
          </button>

          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate(`/project/${project.id}/preview`)}
          >
            <FileText className="w-4 h-4" /> Preview / PDF
          </Button>

          <KebabMenu
            label="More project actions"
            size="sm"
            items={[
              {
                label: 'Client details',
                icon: <User className="w-4 h-4" />,
                onClick: () => setClientOpen(true),
              },
              {
                label: 'Terms and payment',
                icon: <ScrollText className="w-4 h-4" />,
                onClick: () => setTermsOpen(true),
              },
              {
                label: 'Find and replace in descriptions',
                icon: <Search className="w-4 h-4" />,
                onClick: () => setFindReplaceOpen(true),
              },
              {
                label: 'Global spec change',
                icon: <Sliders className="w-4 h-4" />,
                onClick: () => setGlobalSpecOpen(true),
              },
              {
                label: 'Copy WhatsApp summary',
                icon: <MessageSquare className="w-4 h-4" />,
                onClick: handleCopyQuickWhatsApp,
              },
              { divider: true },
              {
                label: 'Create revision (v' + ((project.version || 1) + 1) + ')',
                icon: <GitBranch className="w-4 h-4" />,
                onClick: async () => {
                  const rev = await createRevision();
                  if (rev) {
                    toast.success(`Created revision v${rev.version}`);
                    navigate(`/project/${rev.id}/quote`);
                  }
                },
              },
              {
                label: 'Duplicate project',
                icon: <Copy className="w-4 h-4" />,
                onClick: async () => {
                  await saveNow();
                  const copy = await duplicateProject(project.id);
                  if (copy) {
                    toast.success(`Duplicated as ${copy.quoteNo}`);
                    navigate(`/project/${copy.id}/quote`);
                  }
                },
              },
              {
                label: 'Save as template',
                icon: <Bookmark className="w-4 h-4" />,
                onClick: async () => {
                  await saveAsTemplate();
                  toast.success('Saved as reusable template');
                },
              },
              {
                label: 'Save now',
                icon: <Save className="w-4 h-4" />,
                onClick: async () => {
                  await saveNow();
                  toast.success('Project saved');
                },
              },
              {
                label: 'Keyboard shortcuts (?)',
                icon: <Keyboard className="w-4 h-4" />,
                onClick: () => setShortcutsOpen(true),
              },
            ]}
          />
        </div>
      </header>

      {/* Four Unified Tabs */}
      <div className="no-print bg-surface px-4">
        <Tabs
          ariaLabel="Project tabs"
          value={validTab}
          onChange={(nextTab) => navigate(`/project/${project.id}/${nextTab}`)}
          items={[
            { value: 'plan', label: 'Plan' },
            { value: 'design', label: 'Design' },
            { value: 'quote', label: 'Quote', badge: project.rooms?.length || 0 },
            { value: 'preview', label: 'Preview' },
          ]}
        />
      </div>

      {/* Collapsible Pre-Send Audit Bar */}
      {auditOpen && (
        <div className="no-print max-w-7xl w-full mx-auto px-4 pt-3">
          <AuditBar
            issues={auditIssues}
            onFixRate={(roomId, itemId, rate) => {
              updateLine(roomId, itemId, { rate, rateOverridden: true });
              toast.success(`Rate set to ₹${formatINR(rate)}`);
            }}
            onFixQty={(roomId, itemId, patch) => {
              updateLine(roomId, itemId, patch);
              toast.success('Quantity updated');
            }}
            onVerify={(roomId, itemId) => {
              updateLine(roomId, itemId, { needsVerify: false });
              toast.success('Marked verified');
            }}
            onFixSchedule={() => setTermsOpen(true)}
            onOpenDesign={(roomId) => {
              if (roomId) setActiveRoomId(roomId);
              navigate(`/project/${project.id}/design`);
            }}
          />
        </div>
      )}

      {/* Active Tab Content */}
      {validTab === 'quote' ? (
        <QuoteTab onOpenAdjustments={() => setAdjOpen(true)} />
      ) : validTab === 'design' ? (
        <DesignStudio />
      ) : validTab === 'plan' ? (
        <PlanTab />
      ) : (
        <PreviewTab onOpenTerms={() => setTermsOpen(true)} />
      )}

      {/* Project-level Modals */}
      <ClientModal
        open={clientOpen}
        client={project.client}
        onClose={() => setClientOpen(false)}
        onSave={(client) => {
          mutate((p) => ({ ...p, client }));
          toast.success('Client details updated');
        }}
      />

      <TermsModal
        open={termsOpen}
        project={project}
        onClose={() => setTermsOpen(false)}
        onSave={(patch) => {
          mutate((p) => ({ ...p, ...patch }));
          toast.success('Terms and payment schedule saved');
        }}
      />

      <AdjustmentsModal
        open={adjOpen}
        project={project}
        onClose={() => setAdjOpen(false)}
        onSave={(adjustments) => {
          mutate((p) => ({ ...p, adjustments }));
          toast.success('Adjustments applied');
        }}
      />

      <GlobalSpecModal
        open={globalSpecOpen}
        specOptions={specOptions}
        onClose={() => setGlobalSpecOpen(false)}
        onApply={(specKey, specVal) => {
          const count = applyGlobalSpec(specKey, specVal, specOptions, catalog);
          toast.success(`Updated ${specKey} to "${specVal}" across ${count} woodwork room(s)`);
        }}
      />

      <FindReplaceModal
        open={findReplaceOpen}
        project={project}
        onClose={() => setFindReplaceOpen(false)}
        onReplace={handleFindReplace}
      />

      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      {/* Multi-Tab Conflict Modal (§13.4) */}
      <Modal
        open={saveStatus === 'conflict'}
        onClose={undefined}
        closeOnBackdrop={false}
        title="Project updated in another tab"
        description="A newer version of this quotation was saved elsewhere. Choose which copy to keep."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => resolveConflict('reload')}>
              Reload remote
            </Button>
            <Button variant="primary" onClick={() => resolveConflict('keep')}>
              Keep my changes
            </Button>
          </>
        }
      >
        <p className="text-[14px] text-muted">
          Reloading discards your unsaved local edits; keeping overwrites the remote version.
        </p>
      </Modal>
    </div>
  );
}

export default ProjectShell;
