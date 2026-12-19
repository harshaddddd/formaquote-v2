// src/pages/CatalogPage.jsx — Rate Card Catalog with inline edit, drawer, Bulk adjust %, CSV import, Mapping tab (§13.2).
import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Percent,
  Upload,
  Sliders,
  Copy,
  Trash2,
  Pencil,
  BookOpen,
} from 'lucide-react';
import { useAppStore } from '../store/appStore.js';
import { toast } from '../store/toastStore.js';
import { ROOM_GROUPS } from '../core/roomTypes.js';
import { LOGICAL_TO_GROUPKEY } from '../data/seeds.js';
import { uid } from '../data/factories.js';
import { Button } from '../ui/Button.jsx';
import { Chips } from '../ui/Chips.jsx';
import { Tabs } from '../ui/Tabs.jsx';
import { Badge } from '../ui/Badge.jsx';
import { Select } from '../ui/Select.jsx';
import { KebabMenu } from '../ui/KebabMenu.jsx';
import { ConfirmDialog } from '../ui/ConfirmDialog.jsx';
import { EmptyState } from '../ui/EmptyState.jsx';
import {
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeaderCell,
  TableCell,
} from '../ui/Table.jsx';
import { CatalogItemModal } from '../components/CatalogItemModal.jsx';
import {
  BulkAdjustModal,
  CsvImportModal,
  SpecOptionsModal,
} from '../components/CatalogToolsModals.jsx';

const UNITS = ['sqft', 'sqm', 'rft', 'nos', 'set', 'lumpsum'];

function InlineRateInput({ value, onCommit, ariaLabel }) {
  const [text, setText] = useState(String(value ?? 0));
  const [focused, setFocused] = useState(false);

  const displayed = focused ? text : String(value ?? 0);

  const commit = () => {
    setFocused(false);
    const n = Number(text.replace(/[₹,\s]/g, ''));
    if (!Number.isFinite(n) || n < 0) {
      setText(String(value ?? 0));
      return;
    }
    const rounded = Math.round(n);
    setText(String(rounded));
    if (rounded !== value) onCommit(rounded);
  };

  return (
    <input
      type="text"
      inputMode="decimal"
      aria-label={ariaLabel}
      value={displayed}
      onFocus={(e) => {
        setText(String(value ?? 0));
        setFocused(true);
        e.target.select();
      }}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
        if (e.key === 'Escape') {
          setText(String(value ?? 0));
          setFocused(false);
          e.currentTarget.blur();
        }
      }}
      className="w-24 h-8 px-2 text-right bg-transparent border border-transparent hover:border-border focus:bg-surface focus:border-brand rounded-[8px] text-[14px] tabular-nums focus:outline-none"
    />
  );
}

function InlineTitleInput({ value, onCommit }) {
  const [text, setText] = useState(value || '');
  const [focused, setFocused] = useState(false);

  const displayed = focused ? text : value || '';

  const commit = () => {
    setFocused(false);
    const trimmed = text.trim();
    if (!trimmed) {
      setText(value || '');
      return;
    }
    if (trimmed !== value) onCommit(trimmed);
  };

  return (
    <input
      type="text"
      aria-label="Item title"
      value={displayed}
      onFocus={() => {
        setText(value || '');
        setFocused(true);
      }}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
        if (e.key === 'Escape') {
          setText(value || '');
          setFocused(false);
          e.currentTarget.blur();
        }
      }}
      className="w-full min-w-[200px] h-8 px-2 bg-transparent border border-transparent hover:border-border focus:bg-surface focus:border-brand rounded-[8px] text-[14px] font-medium text-ink focus:outline-none"
    />
  );
}

export function CatalogPage() {
  const catalog = useAppStore((s) => s.catalog);
  const specOptions = useAppStore((s) => s.specOptions);
  const settings = useAppStore((s) => s.settings);
  const saveStatus = useAppStore((s) => s.catalogSaveStatus);
  const saveCatalogItems = useAppStore((s) => s.saveCatalogItems);
  const saveSpecOptionsData = useAppStore((s) => s.saveSpecOptionsData);
  const saveSettingsData = useAppStore((s) => s.saveSettingsData);
  const seedCatalogNow = useAppStore((s) => s.seedCatalogNow);

  const [activeTab, setActiveTab] = useState('items');
  const [groupFilter, setGroupFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const [itemModal, setItemModal] = useState({ open: false, item: null });
  const [bulkOpen, setBulkOpen] = useState(false);
  const [csvOpen, setCsvOpen] = useState(false);
  const [specOpen, setSpecOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [mappingTier, setMappingTier] = useState('premium');
  const [mappingDraft, setMappingDraft] = useState(() => settings?.catalogMapping || {});
  const [savingMapping, setSavingMapping] = useState(false);

  useEffect(() => {
    setMappingDraft(settings?.catalogMapping || {});
  }, [settings?.catalogMapping]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalog.filter((it) => {
      if (groupFilter !== 'ALL' && it.group !== groupFilter) return false;
      if (!q) return true;
      return (
        String(it.title || '').toLowerCase().includes(q) ||
        String(it.groupKey || '').toLowerCase().includes(q) ||
        String(it.group || '').toLowerCase().includes(q)
      );
    });
  }, [catalog, groupFilter, search]);

  const updateItemInline = async (id, patch) => {
    const next = catalog.map((it) => (it.id === id ? { ...it, ...patch } : it));
    await saveCatalogItems(next);
  };

  const handleSaveItemModal = async (savedItem) => {
    const exists = catalog.some((it) => it.id === savedItem.id);
    const next = exists
      ? catalog.map((it) => (it.id === savedItem.id ? savedItem : it))
      : [savedItem, ...catalog];
    await saveCatalogItems(next);
    setItemModal({ open: false, item: null });
    toast.success(exists ? 'Catalog item updated' : 'Catalog item added');
  };

  const handleDuplicate = async (item) => {
    const copy = {
      ...structuredClone(item),
      id: uid('cat'),
      title: `${item.title} (Copy)`,
    };
    const idx = catalog.findIndex((i) => i.id === item.id);
    const next = catalog.slice();
    next.splice(idx + 1, 0, copy);
    await saveCatalogItems(next);
    toast.success('Item duplicated');
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const prev = catalog;
    const removed = deleteTarget;
    const next = catalog.filter((i) => i.id !== removed.id);
    setDeleteTarget(null);
    await saveCatalogItems(next);
    toast.info(`Deleted "${removed.title}"`, {
      actionLabel: 'Undo',
      onAction: async () => {
        await saveCatalogItems(prev);
        toast.success('Item restored');
      },
    });
  };

  const handleSaveMapping = async () => {
    setSavingMapping(true);
    try {
      await saveSettingsData({ ...settings, catalogMapping: mappingDraft });
      toast.success('Catalog mapping saved');
    } finally {
      setSavingMapping(false);
    }
  };

  const logicalEntries = Object.entries(LOGICAL_TO_GROUPKEY);

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-6 space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-[28px] font-semibold leading-tight text-ink">Catalog</h1>
          <Badge variant={saveStatus === 'saving' ? 'warning' : 'success'} dot>
            {saveStatus === 'saving' ? 'Saving…' : 'Saved'}
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-60 max-w-full">
            <Search
              className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search catalog"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search items…"
              className="w-full h-11 pl-9 pr-3 bg-surface border border-border rounded-input text-[14px] focus:outline-none focus:ring-2 focus:ring-brand"
            />
          </div>
          <Button variant="primary" onClick={() => setItemModal({ open: true, item: null })}>
            <Plus className="w-4 h-4" /> Add item
          </Button>
          <KebabMenu
            label="More catalog tools"
            items={[
              {
                label: 'Bulk adjust %',
                icon: <Percent className="w-4 h-4" />,
                onClick: () => setBulkOpen(true),
              },
              {
                label: 'Import CSV / Excel paste',
                icon: <Upload className="w-4 h-4" />,
                onClick: () => setCsvOpen(true),
              },
              {
                label: 'Spec options editor',
                icon: <Sliders className="w-4 h-4" />,
                onClick: () => setSpecOpen(true),
              },
              { divider: true },
              {
                label: 'Mapping tab',
                onClick: () => setActiveTab('mapping'),
              },
              {
                label: 'Reload Rate Card 2026 seed',
                onClick: async () => {
                  const n = await seedCatalogNow();
                  toast.success(`Loaded ${n} Rate Card 2026 items`);
                },
              },
            ]}
          />
        </div>
      </div>

      {/* Sub-tabs: Items | Mapping */}
      <Tabs
        ariaLabel="Catalog sections"
        value={activeTab}
        onChange={setActiveTab}
        items={[
          { value: 'items', label: 'Rate Card Items', badge: catalog.length },
          { value: 'mapping', label: 'Mapping', badge: logicalEntries.length },
        ]}
      />

      {activeTab === 'items' ? (
        <div className="space-y-4">
          <Chips
            ariaLabel="Filter by group"
            value={groupFilter}
            onChange={setGroupFilter}
            options={[
              { value: 'ALL', label: 'All', count: catalog.length },
              ...ROOM_GROUPS.map((g) => ({
                value: g,
                label: g,
                count: catalog.filter((i) => i.group === g).length,
              })),
            ]}
          />

          {catalog.length === 0 ? (
            <EmptyState
              icon={<BookOpen className="w-6 h-6" />}
              title="Catalog is empty"
              description="Add your first item or load the Mak Tech Kitchen 2026 Rate Card."
              actionLabel="Load Rate Card 2026"
              onAction={async () => {
                const n = await seedCatalogNow();
                toast.success(`Loaded ${n} items`);
              }}
            />
          ) : (
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeaderCell>Title</TableHeaderCell>
                  <TableHeaderCell>Category</TableHeaderCell>
                  <TableHeaderCell>Tier</TableHeaderCell>
                  <TableHeaderCell>Unit</TableHeaderCell>
                  <TableHeaderCell align="right">Rate (₹)</TableHeaderCell>
                  <TableHeaderCell align="right">Actions</TableHeaderCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filtered.map((it) => (
                  <TableRow key={it.id} interactive>
                    <TableCell>
                      <InlineTitleInput
                        value={it.title}
                        onCommit={(title) => updateItemInline(it.id, { title })}
                      />
                    </TableCell>
                    <TableCell>
                      <Select
                        aria-label={`Category for ${it.title}`}
                        size="sm"
                        value={it.group}
                        onChange={(group) => updateItemInline(it.id, { group })}
                        options={ROOM_GROUPS}
                        className="w-44"
                      />
                    </TableCell>
                    <TableCell>
                      <Badge variant={it.tier === 'premium' ? 'brand' : it.tier === 'standard' ? 'info' : 'neutral'}>
                        {it.tier || 'all'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Select
                        aria-label={`Unit for ${it.title}`}
                        size="sm"
                        value={it.unit}
                        onChange={(unit) => updateItemInline(it.id, { unit })}
                        options={UNITS}
                        className="w-28"
                      />
                    </TableCell>
                    <TableCell align="right" numeric>
                      <InlineRateInput
                        ariaLabel={`Rate for ${it.title}`}
                        value={it.rate}
                        onCommit={(rate) => updateItemInline(it.id, { rate })}
                      />
                    </TableCell>
                    <TableCell align="right">
                      <KebabMenu
                        label={`Actions for ${it.title}`}
                        size="sm"
                        items={[
                          {
                            label: 'Edit details',
                            icon: <Pencil className="w-4 h-4" />,
                            onClick: () => setItemModal({ open: true, item: it }),
                          },
                          {
                            label: 'Duplicate',
                            icon: <Copy className="w-4 h-4" />,
                            onClick: () => handleDuplicate(it),
                          },
                          { divider: true },
                          {
                            label: 'Delete',
                            icon: <Trash2 className="w-4 h-4" />,
                            danger: true,
                            onClick: () => setDeleteTarget(it),
                          },
                        ]}
                      />
                    </TableCell>
                  </TableRow>
                ))}
                {filtered.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-muted py-8">
                      No catalog items match your search.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </div>
      ) : (
        /* Mapping Tab (§13.2) */
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Select
                label="Tier"
                value={mappingTier}
                onChange={setMappingTier}
                className="w-48"
                options={[
                  { value: 'premium', label: 'Premium (Hafele)' },
                  { value: 'standard', label: 'Standard (Sleek)' },
                  { value: 'basic', label: 'Basic' },
                ]}
              />
              <p className="text-[13px] text-muted pt-5">
                Auto-matches by groupKey + tier; choose a dropdown override if needed.
              </p>
            </div>
            <Button variant="primary" loading={savingMapping} onClick={handleSaveMapping}>
              Save mapping
            </Button>
          </div>

          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>Logical item</TableHeaderCell>
                <TableHeaderCell>groupKey</TableHeaderCell>
                <TableHeaderCell>Match</TableHeaderCell>
                <TableHeaderCell>Mapped catalog item</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {logicalEntries.map(([logical, gKey]) => {
                const mapKey = `${mappingTier}:${logical}`;
                const overrideId = mappingDraft[mapKey] || '';
                const autoItem =
                  catalog.find((c) => c.groupKey === gKey && c.tier === mappingTier) ||
                  catalog.find((c) => c.groupKey === gKey && c.tier === 'all');
                return (
                  <TableRow key={logical}>
                    <TableCell className="font-medium">{logical}</TableCell>
                    <TableCell className="text-muted text-[13px] font-mono">{gKey}</TableCell>
                    <TableCell>
                      {overrideId ? (
                        <Badge variant="info">Override</Badge>
                      ) : autoItem ? (
                        <Badge variant="success">Auto-match</Badge>
                      ) : (
                        <Badge variant="warning">Add price</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <Select
                        aria-label={`Mapping for ${logical}`}
                        size="sm"
                        value={overrideId}
                        onChange={(val) =>
                          setMappingDraft((prev) => ({
                            ...prev,
                            [mapKey]: val,
                          }))
                        }
                        options={[
                          {
                            value: '',
                            label: autoItem
                              ? `Auto: ${autoItem.title} (₹${autoItem.rate})`
                              : 'Auto (unmatched)',
                          },
                          ...catalog.map((c) => ({
                            value: c.id,
                            label: `${c.title} (₹${c.rate}/${c.unit})`,
                          })),
                        ]}
                        className="w-72"
                      />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Modals */}
      <CatalogItemModal
        open={itemModal.open}
        item={itemModal.item}
        onClose={() => setItemModal({ open: false, item: null })}
        onSave={handleSaveItemModal}
      />

      <BulkAdjustModal
        open={bulkOpen}
        catalog={catalog}
        onClose={() => setBulkOpen(false)}
        onApply={async (next, count, pct) => {
          await saveCatalogItems(next);
          toast.success(`Adjusted ${count} rates by ${pct > 0 ? '+' : ''}${pct}%`);
        }}
      />

      <CsvImportModal
        open={csvOpen}
        onClose={() => setCsvOpen(false)}
        onImport={async (rows) => {
          await saveCatalogItems([...rows, ...catalog]);
          toast.success(`Imported ${rows.length} catalog items`);
        }}
      />

      <SpecOptionsModal
        open={specOpen}
        specOptions={specOptions}
        onClose={() => setSpecOpen(false)}
        onSave={async (nextSpecs) => {
          await saveSpecOptionsData(nextSpecs);
          toast.success('Spec options saved');
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        danger
        title="Delete catalog item?"
        message={
          deleteTarget
            ? `Delete "${deleteTarget.title}" from the catalog? Existing saved quotes keep their rates.`
            : ''
        }
        confirmLabel="Delete"
      />
    </div>
  );
}

export default CatalogPage;
