// src/pages/PlanTab.jsx — Floor Plan In, Rooms & Design Out (§11).
import React, { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useProjectStore } from '../store/projectStore.js';
import { useAppStore } from '../store/appStore.js';
import { toast } from '../store/toastStore.js';
import { validatePlanRead } from '../core/aiValidate.js';
import { CANNED_PLAN_READ_FIXTURE } from '../data/fixtures.js';
import { createRoom, createLine } from '../data/factories.js';
import { resolveLayout } from '../core/runs.js';
import { generateDesignForRoom } from '../design/designActions.js';
import { ConfirmDialog } from '../ui/ConfirmDialog.jsx';
import { UploadCard } from '../components/plan/UploadCard.jsx';
import { BriefCard } from '../components/plan/BriefCard.jsx';
import { VerifyCard } from '../components/plan/VerifyCard.jsx';
import { MissingCard } from '../components/plan/MissingCard.jsx';

// Smart offline fallback for brief extraction when no API server/key is active
function localFallbackBriefExtract(notesText) {
  const txt = String(notesText || '');
  const out = [];
  const match = (re, field, label, value) => {
    const m = txt.match(re);
    if (m) out.push({ field, label, value, evidence: m[0] });
  };
  match(/\b([1-4])\s*bhk\b/i, 'bhk', 'BHK', (txt.match(/\b([1-4])\s*bhk\b/i)?.[1] || '3') + 'BHK');
  match(/\b(renovation|resale|new)\b/i, 'propertyStatus', 'Property status', (txt.match(/\b(renovation|resale|new)\b/i)?.[1] || 'new').toLowerCase());
  match(/\b(hafele|hettich|sleek|ebco)\b/i, 'hardware', 'Hardware', txt.match(/\b(hafele|hettich|sleek|ebco)\b/i)?.[1] || 'Hafele');
  match(/\b(quartz|granite)\b/i, 'countertopStone', 'Countertop stone', (txt.match(/\b(quartz|granite)\b/i)?.[1] || 'quartz').toLowerCase());
  match(/\b(sliding)\s+wardrobe/i, 'wardrobeDoors', 'Wardrobe doors', 'sliding');
  match(/\b(L|U|parallel|straight)[\s-]*shape\s+kitchen/i, 'kitchenLayout', 'Kitchen layout', (txt.match(/\b(L|U|parallel|straight)[\s-]*shape\s+kitchen/i)?.[1] || 'L').toUpperCase());
  return out;
}

export function PlanTab() {
  const navigate = useNavigate();
  const project = useProjectStore((s) => s.project);
  const mutate = useProjectStore((s) => s.mutate);
  const setActiveRoomId = useProjectStore((s) => s.setActiveRoomId);
  const addLine = useProjectStore((s) => s.addLine);
  const addRoom = useProjectStore((s) => s.addRoom);

  const catalog = useAppStore((s) => s.catalog);
  const specOptions = useAppStore((s) => s.specOptions);
  const settings = useAppStore((s) => s.settings);

  const [reading, setReading] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [confirmOverwriteDesign, setConfirmOverwriteDesign] = useState(false);
  const abortRef = useRef(null);
  const verifySectionRef = useRef(null);

  const env = useMemo(
    () => ({
      catalog,
      specOptions,
      tier: project?.brief?.tier || 'premium',
      catalogMapping: settings?.catalogMapping || {},
      designRules: settings?.designRules || {},
      propertyStatus: project?.brief?.propertyStatus || project?.client?.propertyStatus || 'new',
    }),
    [catalog, specOptions, project?.brief?.tier, project?.brief?.propertyStatus, project?.client?.propertyStatus, settings]
  );

  if (!project) return null;
  const plan = project.plan || { files: [], aiReading: null, aiOriginal: null, verifiedRooms: [] };
  const brief = project.brief || {};
  const mode = settings?.defaults?.displayUnit || 'ftin';

  const updatePlan = (nextPlan) => mutate((p) => ({ ...p, plan: nextPlan }));
  const updateBrief = (nextBrief) => mutate((p) => ({ ...p, brief: nextBrief }));

  const applyValidatedReading = (rawJson, label = 'AI reading') => {
    const validated = validatePlanRead(rawJson);
    if (!validated.ok) {
      toast.error(validated.error);
      return;
    }
    updatePlan({
      ...plan,
      aiReading: validated.data,
      aiOriginal: structuredClone(validated.data),
      verifiedRooms: structuredClone(validated.data.rooms),
    });
    toast.success(`${label}: found ${validated.data.rooms.length} rooms. Verify below.`);
    setTimeout(() => verifySectionRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
  };

  const handleReadPlan = async (enrichedFiles) => {
    if (reading) return;
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setReading(true);
    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: ctrl.signal,
        body: JSON.stringify({
          task: 'plan_read',
          payload: { files: enrichedFiles, context: { bhk: brief.bhk, notes: brief.notes } },
          models: {
            fast: settings?.ai?.fastModel || 'gemini-3.5-flash-lite',
            accurate: settings?.ai?.accurateModel || 'gemini-3.8-flash',
          },
          apiKey: settings?.ai?.geminiApiKey || '',
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        toast.error(
          json?.error ||
            'AI endpoint unavailable locally. Use "Test with sample 3BHK plan" or "Skip AI, enter rooms manually".'
        );
        return;
      }
      applyValidatedReading(json.data, `AI (${json.model})`);
    } catch (err) {
      if (err?.name === 'AbortError') {
        toast.info('Floor plan reading cancelled.');
      } else {
        toast.error(
          'Could not reach /api/ai. Use "Test with sample 3BHK plan" or "Skip AI, enter rooms manually".'
        );
      }
    } finally {
      setReading(false);
      abortRef.current = null;
    }
  };

  const handleCancelRead = () => {
    if (abortRef.current) abortRef.current.abort();
  };

  const handleSkipManual = () => {
    if ((plan.verifiedRooms || []).length === 0) {
      const starter = validatePlanRead({
        rooms: [
          {
            id: 'm_kit',
            name: 'Kitchen',
            type: 'kitchen',
            widthFt: 11.5,
            lengthFt: 8,
            dimsSource: 'printed',
            kitchen: {
              layoutGuess: 'L',
              runs: [
                { label: 'A', side: 'N', lengthFt: 11.5 },
                { label: 'B', side: 'E', lengthFt: 6 },
              ],
            },
          },
          { id: 'm_master', name: 'Master Bedroom', type: 'master', widthFt: 12, lengthFt: 14, dimsSource: 'printed' },
          { id: 'm_liv', name: 'Living / TV', type: 'living', widthFt: 14, lengthFt: 16, dimsSource: 'printed' },
        ],
      });
      if (starter.ok) {
        updatePlan({
          ...plan,
          verifiedRooms: starter.data.rooms.map((r) => ({
            ...r,
            dimsSource: 'typed',
            widthFt: { ...r.widthFt, src: 'typed', verified: true },
            lengthFt: { ...r.lengthFt, src: 'typed', verified: true },
          })),
        });
      }
    }
    setTimeout(() => verifySectionRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
  };

  const handleExtractBrief = async (notesText) => {
    setExtracting(true);
    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          task: 'brief_extract',
          payload: { notes: notesText },
          models: { fast: settings?.ai?.fastModel || 'gemini-3.5-flash-lite' },
          apiKey: settings?.ai?.geminiApiKey || '',
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.ok && Array.isArray(json.data?.suggestions)) {
        return json.data.suggestions;
      }
    } catch {
      // fall through to local parser
    } finally {
      setExtracting(false);
    }
    const local = localFallbackBriefExtract(notesText);
    if (!local.length) toast.info('No structured brief options matched in your notes.');
    return local;
  };

  const executeGenerateDesign = () => {
    const included = (plan.verifiedRooms || []).filter((r) => r.include !== false);
    if (!included.length) return;

    const builtRooms = included.map((vr) => {
      const safeType = vr.type === 'other' ? 'bedroom' : vr.type;
      const briefOpts = brief.roomOptions?.[safeType] || {};
      const aiGuess = vr.kitchen?.layoutGuess;
      const aiConfidence = vr.confidence || plan.aiReading?.planInfo?.overallConfidence || 'medium';
      const resolved =
        safeType === 'kitchen'
          ? resolveLayout({
              userLayout: vr.userLayout || briefOpts.layout,
              aiGuess,
              aiConfidence,
              widthFt: vr.widthFt?.v || 10,
              lengthFt: vr.lengthFt?.v || 12,
            })
          : { layout: briefOpts.layout || 'straight', source: briefOpts.layout ? 'user' : 'auto' };

      const baseRoom = createRoom(safeType, {
        name: vr.name,
        widthFt: vr.widthFt,
        lengthFt: vr.lengthFt,
        ceilingFt: vr.ceilingFt?.v ? vr.ceilingFt : { v: brief.ceilingFt || 10, src: 'typed', verified: true },
        walls: vr.walls,
        layout: resolved.layout,
        layoutSource: resolved.source,
        layoutSuggested: aiGuess && aiGuess !== 'unknown' ? aiGuess : undefined,
        layoutSuggestedConfidence: aiConfidence,
        options: { ...briefOpts, ...(vr.options || {}) },
      });

      const genRes = generateDesignForRoom(
        baseRoom,
        env,
        {
          layout: resolved.layout,
          layoutSource: resolved.source,
          aiGuess,
          aiConfidence,
          options: briefOpts,
        },
        project
      );
      const designed = genRes.room;
      if (genRes.ok === false && genRes.errors?.length) {
        toast.error(`${vr.name}: ${genRes.errors[0].message}`);
      } else if (genRes.toastText) {
        toast.success(genRes.toastText);
      }

      // Append any custom items from brief roomOptions
      const customs = (briefOpts.customItems || []).map((ci) =>
        createLine({
          title: ci.name,
          unit: ci.unit || 'nos',
          nos: Number(ci.qty) || 1,
          dims: ci.unit === 'sqft' || ci.unit === 'rft' ? { length: Number(ci.qty) || 1, height: 1 } : { length: 0, height: 1 },
          rate: 0,
          status: 'client',
        })
      );

      return customs.length ? { ...designed, items: [...designed.items, ...customs] } : designed;
    });

    // Include Civil room if Full home turnkey or Ceiling & Painting chip selected
    const wantsCivil =
      brief.scope === 'turnkey' || (brief.selectedRooms || []).includes('civil');
    if (wantsCivil && !builtRooms.some((r) => r.type === 'civil')) {
      const civ = createRoom('civil', { name: 'Civil, Ceiling and Painting' });
      const { room: syncedCiv } = generateDesignForRoom(
        civ,
        env,
        {},
        { ...project, rooms: builtRooms }
      );
      builtRooms.push(syncedCiv);
    }

    mutate((p) => ({ ...p, rooms: builtRooms }));
    setActiveRoomId(builtRooms[0]?.id || null);
    toast.success(`Generated design & synced quote for ${builtRooms.length} rooms!`);
    navigate(`/project/${project.id}/design`);
  };

  const handleClickGenerate = () => {
    const hasExistingDesign = (project.rooms || []).some((r) => (r.runs || []).length > 0);
    if (hasExistingDesign) {
      setConfirmOverwriteDesign(true);
    } else {
      executeGenerateDesign();
    }
  };

  const handleAddForgotten = (item) => {
    let target = (project.rooms || []).find((r) => r.type === item.targetRoom);
    if (!target) {
      target = addRoom(item.targetRoom);
    }
    if (!target) return;
    addLine(target.id, {
      title: item.title,
      unit: item.unit,
      dims: item.dims,
      nos: item.nos,
      rate: item.rate,
      status: 'suggested',
    });
    toast.success(`Added "${item.title}" to ${target.name}`);
  };

  return (
    <div className="flex-1 max-w-6xl w-full mx-auto p-4 md:p-6 space-y-6 pb-16">
      <UploadCard
        files={plan.files || []}
        reading={reading}
        onChangeFiles={(files) => updatePlan({ ...plan, files })}
        onReadPlan={handleReadPlan}
        onCancelRead={handleCancelRead}
        onSkipManual={handleSkipManual}
        onLoadFixture={() => applyValidatedReading(CANNED_PLAN_READ_FIXTURE, 'Sample 3BHK fixture')}
      />

      <BriefCard
        brief={brief}
        mode={mode}
        extracting={extracting}
        onChangeBrief={updateBrief}
        onExtractBriefFromNotes={handleExtractBrief}
      />

      <div ref={verifySectionRef}>
        <VerifyCard
          plan={plan}
          mode={mode}
          userKitchenLayout={
            (project.rooms || []).find((r) => r.type === 'kitchen')?.layout ||
            brief.roomOptions?.kitchen?.layout ||
            ''
          }
          onChangeKitchenLayout={(nextLayout) => {
            const existingKitchen = (project.rooms || []).find((r) => r.type === 'kitchen');
            if (existingKitchen) {
              useProjectStore.getState().setRoomLayout(existingKitchen.id, nextLayout, 'user');
            }
            updateBrief({
              ...brief,
              roomOptions: {
                ...(brief.roomOptions || {}),
                kitchen: {
                  ...(brief.roomOptions?.kitchen || {}),
                  layout: nextLayout === 'auto' ? undefined : nextLayout,
                },
              },
            });
          }}
          onUpdatePlan={updatePlan}
          onAcceptNotePatch={(note, patch) => {
            const targetKey = note.target || 'master';
            updateBrief({
              ...brief,
              roomOptions: {
                ...(brief.roomOptions || {}),
                [targetKey]: { ...((brief.roomOptions || {})[targetKey] || {}), ...patch },
              },
            });
            toast.success(`Applied note "${note.text}" to ${targetKey} options`);
          }}
          onAddCustomNoteItem={(note) => {
            const targetKey = note.target || 'living';
            const prev = brief.roomOptions?.[targetKey] || {};
            updateBrief({
              ...brief,
              roomOptions: {
                ...(brief.roomOptions || {}),
                [targetKey]: {
                  ...prev,
                  customItems: [
                    ...(prev.customItems || []),
                    { id: 'hn_' + Date.now(), name: note.text, qty: '1', unit: 'lumpsum' },
                  ],
                },
              },
            });
            toast.success(`Added "${note.text}" as custom item`);
          }}
          onReadAgain={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          onGenerateDesign={handleClickGenerate}
        />
      </div>

      <MissingCard
        verifiedRooms={plan.verifiedRooms || []}
        brief={brief}
        handwrittenNotes={plan.aiReading?.handwrittenNotes || []}
        onAddForgottenItem={handleAddForgotten}
      />

      <ConfirmDialog
        open={confirmOverwriteDesign}
        onClose={() => setConfirmOverwriteDesign(false)}
        onConfirm={() => {
          setConfirmOverwriteDesign(false);
          executeGenerateDesign();
        }}
        title="Replace existing room designs?"
        message="This project already has designed rooms. Generating from the Plan table will replace the current rooms with freshly generated layouts (you can Undo with Ctrl+Z)."
        confirmLabel="Generate design"
      />
    </div>
  );
}

export default PlanTab;
