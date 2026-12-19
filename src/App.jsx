// src/App.jsx
import React, { useEffect, useState } from 'react';
import { Routes, Route, Navigate, NavLink } from 'react-router-dom';
import clsx from 'clsx';
import {
  FolderKanban,
  BookOpen,
  Settings as SettingsIcon,
} from 'lucide-react';
import { ConfirmDialog } from './ui/ConfirmDialog.jsx';
import { ProjectsPage } from './pages/ProjectsPage.jsx';
import { CatalogPage } from './pages/CatalogPage.jsx';
import { SettingsPage } from './pages/SettingsPage.jsx';
import { ProjectShell } from './pages/ProjectShell.jsx';
import { UiGalleryPage } from './pages/UiGalleryPage.jsx';
import { DebugPage } from './pages/DebugPage.jsx';
import { useAppStore } from './store/appStore.js';
import { toast } from './store/toastStore.js';

const NAV_ITEMS = [
  { to: '/projects', label: 'Projects', icon: FolderKanban },
  { to: '/catalog', label: 'Catalog', icon: BookOpen },
  { to: '/settings', label: 'Settings', icon: SettingsIcon },
];

function MainShell({ children }) {
  const companyName = useAppStore((s) => s.settings?.company?.name || 'Mak Tech Kitchen');

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col md:flex-row">
      {/* Desktop Left Rail */}
      <aside
        aria-label="Primary navigation"
        className="hidden md:flex md:flex-col md:w-56 shrink-0 bg-surface border-r border-border p-4 justify-between"
      >
        <div className="space-y-6">
          <div className="px-2">
            <div className="text-[16px] font-semibold tracking-tight text-ink">FormaQuote</div>
            <div className="text-[12px] text-muted truncate">{companyName}</div>
          </div>
          <nav className="flex flex-col gap-1">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  clsx(
                    'flex items-center gap-3 min-h-[44px] px-3 rounded-input text-[14px] font-medium transition-colors duration-150',
                    isActive
                      ? 'bg-brand-soft text-brand'
                      : 'text-muted hover:text-ink hover:bg-canvas'
                  )
                }
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>
        <div className="px-2 text-[12px] text-muted">v2.0 · Dhanori, Pune</div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 pb-20 md:pb-0">{children}</main>

      {/* Mobile Bottom Bar */}
      <nav
        aria-label="Primary navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-surface border-t border-border grid grid-cols-3"
      >
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              clsx(
                'flex flex-col items-center justify-center min-h-[56px] gap-1 text-[12px] font-medium transition-colors duration-150',
                isActive ? 'text-brand' : 'text-muted hover:text-ink'
              )
            }
          >
            <Icon className="w-5 h-5" aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

export default function App() {
  const init = useAppStore((s) => s.init);
  const needsSeedPrompt = useAppStore((s) => s.needsSeedPrompt);
  const seedCatalogNow = useAppStore((s) => s.seedCatalogNow);
  const dismissSeedPrompt = useAppStore((s) => s.dismissSeedPrompt);
  const [seeding, setSeeding] = useState(false);

  useEffect(() => {
    init();
  }, [init]);

  const handleSeed = async () => {
    setSeeding(true);
    try {
      const count = await seedCatalogNow();
      toast.success(
        `Seeded ${count} items (Rate Card 2026 + Sleek Standard). Set real % adjustments in Catalog → Spec options.`
      );
    } catch (err) {
      toast.error(err?.message || 'Could not seed catalog');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <>
      <Routes>
        <Route path="/" element={<Navigate to="/projects" replace />} />
        <Route
          path="/projects"
          element={
            <MainShell>
              <ProjectsPage />
            </MainShell>
          }
        />
        <Route
          path="/catalog"
          element={
            <MainShell>
              <CatalogPage />
            </MainShell>
          }
        />
        <Route
          path="/settings"
          element={
            <MainShell>
              <SettingsPage />
            </MainShell>
          }
        />
        <Route path="/project/:id" element={<ProjectShell />} />
        <Route path="/project/:id/:tab" element={<ProjectShell />} />
        <Route path="/ui" element={<UiGalleryPage />} />
        <Route path="/debug" element={<DebugPage />} />
        <Route path="*" element={<Navigate to="/projects" replace />} />
      </Routes>

      <ConfirmDialog
        open={needsSeedPrompt}
        onClose={dismissSeedPrompt}
        onConfirm={handleSeed}
        loading={seeding}
        title="Load Rate Card 2026?"
        message="Your catalog is empty. Load the 35 Rate Card 2026 items, 6 Sleek Standard comparison items, and starter material spec options (with 0% placeholder adjustments)?"
        confirmLabel="Load Rate Card 2026"
        cancelLabel="Start empty"
      />
    </>
  );
}
