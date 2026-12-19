// src/pages/ProjectsPage.jsx — Projects dashboard (§13.1).
import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import {
  Plus,
  Search,
  FolderOpen,
  ExternalLink,
  FileText,
  Copy,
  Trash2,
} from 'lucide-react';
import { useAppStore } from '../store/appStore.js';
import { toast } from '../store/toastStore.js';
import { computeTotals, formatINR } from '../core/money.js';
import { Button } from '../ui/Button.jsx';
import { IconButton } from '../ui/IconButton.jsx';
import { Select } from '../ui/Select.jsx';
import { Badge } from '../ui/Badge.jsx';
import { KebabMenu } from '../ui/KebabMenu.jsx';
import { ConfirmDialog } from '../ui/ConfirmDialog.jsx';
import { EmptyState } from '../ui/EmptyState.jsx';
import { SkeletonCard } from '../ui/Skeleton.jsx';
import {
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeaderCell,
  TableCell,
} from '../ui/Table.jsx';
import { NewProjectModal } from '../components/NewProjectModal.jsx';

const PIPELINE = [
  { id: 'draft', label: 'Draft' },
  { id: 'sent', label: 'Sent' },
  { id: 'negotiation', label: 'Negotiation' },
  { id: 'won', label: 'Won' },
];

const STATUS_OPTIONS = [
  { value: 'draft', label: 'Draft' },
  { value: 'sent', label: 'Sent' },
  { value: 'negotiation', label: 'Negotiation' },
  { value: 'won', label: 'Won' },
  { value: 'lost', label: 'Lost' },
];

const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

function formatUpdated(iso) {
  if (!iso) return '—';
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '—';
  const diffMin = Math.floor((Date.now() - t) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function needsFollowUp(project) {
  if (project.status !== 'sent' && project.status !== 'negotiation') return false;
  const t = Date.parse(project.updatedAt || project.sentAt || '');
  if (!Number.isFinite(t)) return false;
  return Date.now() - t >= THREE_DAYS_MS;
}

export function ProjectsPage() {
  const navigate = useNavigate();
  const loading = useAppStore((s) => s.loading);
  const initialized = useAppStore((s) => s.initialized);
  const projects = useAppStore((s) => s.projects);
  const createNewProject = useAppStore((s) => s.createNewProject);
  const updateProjectStatus = useAppStore((s) => s.updateProjectStatus);
  const duplicateProject = useAppStore((s) => s.duplicateProject);
  const deleteProject = useAppStore((s) => s.deleteProject);
  const restoreProject = useAppStore((s) => s.restoreProject);

  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('updated');
  const [statusFilter, setStatusFilter] = useState(null);
  const [newOpen, setNewOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [duplicatingId, setDuplicatingId] = useState(null);

  const enriched = useMemo(
    () =>
      projects.map((p) => ({
        project: p,
        total: computeTotals(p).grandTotal,
        followUp: needsFollowUp(p),
      })),
    [projects]
  );

  const pipelineStats = useMemo(() => {
    const map = Object.fromEntries(PIPELINE.map((st) => [st.id, { count: 0, sum: 0 }]));
    for (const item of enriched) {
      const st = item.project.status || 'draft';
      if (map[st]) {
        map[st].count += 1;
        map[st].sum += item.total;
      }
    }
    return map;
  }, [enriched]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = enriched.filter(({ project }) => {
      if (statusFilter && (project.status || 'draft') !== statusFilter) return false;
      if (!q) return true;
      const hay = [
        project.client?.name,
        project.quoteNo,
        project.client?.address,
        project.client?.phone,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });

    list = [...list].sort((a, b) => {
      if (sortBy === 'total') return b.total - a.total;
      if (sortBy === 'client') {
        return String(a.project.client?.name || '').localeCompare(String(b.project.client?.name || ''));
      }
      return String(b.project.updatedAt || '').localeCompare(String(a.project.updatedAt || ''));
    });

    return list;
  }, [enriched, search, sortBy, statusFilter]);

  const handleCreate = async (clientInput, startMode) => {
    const created = await createNewProject(clientInput);
    setNewOpen(false);
    toast.success(`Created ${created.quoteNo} for ${created.client.name}`);
    navigate(`/project/${created.id}/${startMode === 'plan' ? 'plan' : 'quote'}`);
  };

  const handleStatusChange = async (projectId, nextStatus) => {
    try {
      await updateProjectStatus(projectId, nextStatus);
      toast.success(
        nextStatus === 'sent' ? 'Marked as Sent (timestamp saved)' : `Status changed to ${nextStatus}`
      );
    } catch (err) {
      toast.error(err?.message || 'Could not update status');
    }
  };

  const handleDuplicate = async (projectId) => {
    if (duplicatingId) return;
    setDuplicatingId(projectId);
    try {
      const copy = await duplicateProject(projectId);
      if (copy) toast.success(`Duplicated as ${copy.quoteNo}`);
    } catch (err) {
      toast.error(err?.message || 'Could not duplicate project');
    } finally {
      setDuplicatingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      const snapshot = await deleteProject(deleteTarget.id);
      setDeleteTarget(null);
      toast.info(`Deleted ${snapshot?.quoteNo || 'project'}`, {
        actionLabel: 'Undo',
        onAction: async () => {
          await restoreProject(snapshot);
          toast.success(`Restored ${snapshot?.quoteNo || 'project'}`);
        },
      });
    } catch (err) {
      toast.error(err?.message || 'Could not delete project');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-6 space-y-6">
      {/* Toolbar (max 5 visible actions) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[28px] font-semibold leading-tight text-ink">Projects</h1>
        <div className="flex flex-wrap items-center gap-2.5 flex-1 md:flex-initial justify-end">
          <div className="relative flex-1 sm:flex-initial sm:w-64 min-w-[180px]">
            <Search
              className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search projects"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search client, quote no, address…"
              className="w-full h-11 pl-9 pr-3 bg-surface border border-border rounded-input text-[14px] text-ink focus:outline-none focus:ring-2 focus:ring-brand focus:border-brand"
            />
          </div>
          <Select
            aria-label="Sort projects"
            value={sortBy}
            onChange={setSortBy}
            className="w-36"
            options={[
              { value: 'updated', label: 'Updated' },
              { value: 'total', label: 'Total' },
              { value: 'client', label: 'Client' },
            ]}
          />
          <Button variant="primary" onClick={() => setNewOpen(true)}>
            <Plus className="w-4 h-4" /> New project
          </Button>
        </div>
      </div>

      {/* Four Pipeline Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {PIPELINE.map((stage) => {
          const stat = pipelineStats[stage.id] || { count: 0, sum: 0 };
          const active = statusFilter === stage.id;
          return (
            <button
              key={stage.id}
              type="button"
              aria-pressed={active}
              onClick={() => setStatusFilter(active ? null : stage.id)}
              className={clsx(
                'text-left bg-surface border rounded-card p-4 transition-all duration-150 cursor-pointer',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
                active
                  ? 'border-brand ring-1 ring-brand bg-brand-soft/25'
                  : 'border-border hover:border-[#CFC7BD]'
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-medium text-muted uppercase tracking-wide">
                  {stage.label}
                </span>
                <span className="text-[12px] font-medium text-muted tabular-nums">{stat.count}</span>
              </div>
              <div className="mt-2 text-[20px] font-semibold text-ink tabular-nums">
                ₹{formatINR(stat.sum)}
              </div>
            </button>
          );
        })}
      </div>

      {/* Active filter indicator */}
      {statusFilter && (
        <div className="flex items-center gap-2 text-[13px] text-muted">
          <span>
            Showing <strong className="text-ink capitalize">{statusFilter}</strong> projects ({filtered.length})
          </span>
          <Button size="sm" variant="ghost" onClick={() => setStatusFilter(null)}>
            Clear filter
          </Button>
        </div>
      )}

      {/* Projects Table / Empty / Skeleton */}
      {loading && !initialized ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : projects.length === 0 ? (
        <EmptyState
          icon={<FolderOpen className="w-6 h-6" />}
          title="No client projects yet"
          description="Create your first project from a floor plan or a blank workspace to start estimating."
          actionLabel="New project"
          onAction={() => setNewOpen(true)}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Search className="w-6 h-6" />}
          title="No matching projects"
          description="Try clearing your search or pipeline filter to see all projects."
          actionLabel="Show all projects"
          onAction={() => {
            setSearch('');
            setStatusFilter(null);
          }}
        />
      ) : (
        <Table>
          <TableHead>
            <TableRow>
              <TableHeaderCell>Client</TableHeaderCell>
              <TableHeaderCell>Quote no</TableHeaderCell>
              <TableHeaderCell>Status</TableHeaderCell>
              <TableHeaderCell align="right">Total</TableHeaderCell>
              <TableHeaderCell>Updated</TableHeaderCell>
              <TableHeaderCell align="right">Actions</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filtered.map(({ project, total, followUp }) => (
              <TableRow key={project.id} interactive>
                <TableCell>
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => navigate(`/project/${project.id}/quote`)}
                      className="font-medium text-ink hover:text-brand text-left cursor-pointer"
                    >
                      {project.client?.name || 'Untitled Client'}
                    </button>
                    {followUp && (
                      <Badge variant="warning" dot>
                        Follow up
                      </Badge>
                    )}
                  </div>
                  {(project.client?.bhk || project.client?.address) && (
                    <div className="text-[12px] text-muted truncate max-w-xs">
                      {[project.client?.bhk, project.client?.address].filter(Boolean).join(' · ')}
                    </div>
                  )}
                </TableCell>
                <TableCell numeric>
                  <div className="inline-flex items-center gap-1.5">
                    <span className="font-medium">{project.quoteNo}</span>
                    {project.version > 1 && <Badge variant="info">v{project.version}</Badge>}
                  </div>
                </TableCell>
                <TableCell>
                  <Select
                    aria-label={`Status for ${project.client?.name || project.quoteNo}`}
                    size="sm"
                    value={project.status || 'draft'}
                    onChange={(val) => handleStatusChange(project.id, val)}
                    options={STATUS_OPTIONS}
                    className="w-32"
                  />
                </TableCell>
                <TableCell align="right" numeric className="font-medium">
                  ₹{formatINR(total)}
                </TableCell>
                <TableCell className="text-muted text-[13px] whitespace-nowrap">
                  {formatUpdated(project.updatedAt)}
                </TableCell>
                <TableCell align="right">
                  <div className="inline-flex items-center justify-end gap-1">
                    <IconButton
                      aria-label="Open project"
                      size="sm"
                      onClick={() => navigate(`/project/${project.id}/quote`)}
                    >
                      <ExternalLink className="w-4 h-4" />
                    </IconButton>
                    <IconButton
                      aria-label="Preview estimate"
                      size="sm"
                      onClick={() => navigate(`/project/${project.id}/preview`)}
                    >
                      <FileText className="w-4 h-4" />
                    </IconButton>
                    <IconButton
                      aria-label="Duplicate project"
                      size="sm"
                      loading={duplicatingId === project.id}
                      onClick={() => handleDuplicate(project.id)}
                    >
                      <Copy className="w-4 h-4" />
                    </IconButton>
                    <KebabMenu
                      label={`More actions for ${project.client?.name || project.quoteNo}`}
                      size="sm"
                      items={[
                        {
                          label: 'Open',
                          icon: <ExternalLink className="w-4 h-4" />,
                          onClick: () => navigate(`/project/${project.id}/quote`),
                        },
                        {
                          label: 'Preview',
                          icon: <FileText className="w-4 h-4" />,
                          onClick: () => navigate(`/project/${project.id}/preview`),
                        },
                        {
                          label: 'Duplicate',
                          icon: <Copy className="w-4 h-4" />,
                          onClick: () => handleDuplicate(project.id),
                        },
                        { divider: true },
                        {
                          label: 'Delete',
                          icon: <Trash2 className="w-4 h-4" />,
                          danger: true,
                          onClick: () => setDeleteTarget(project),
                        },
                      ]}
                    />
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <NewProjectModal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        onCreate={handleCreate}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        danger
        title="Delete project?"
        message={
          deleteTarget
            ? `Delete ${deleteTarget.quoteNo} (${deleteTarget.client?.name || 'Untitled'})? You can undo right after.`
            : ''
        }
        confirmLabel="Delete"
      />
    </div>
  );
}

export default ProjectsPage;
