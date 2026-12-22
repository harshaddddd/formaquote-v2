// src/components/plan/VerifyCard.jsx — Verify AI reading: banners, plan viewer + Calibrate scale, editable room/wall table, Kitchen quick row, Generate design (§11.5).
import React, { useState } from 'react';
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Plus,
  Trash2,
  ChevronDown,
  ChevronRight,
  Sparkles,
  Check,
  Ruler,
  AlertTriangle,
} from 'lucide-react';
import { ROOM_TYPES } from '../../core/roomTypes.js';
import { parseHandwrittenNote, calibrateScale } from '../../core/aiValidate.js';
import { r2, formatLength } from '../../core/measure.js';
import { uid, makeDim } from '../../data/factories.js';
import { Button } from '../../ui/Button.jsx';
import { IconButton } from '../../ui/IconButton.jsx';
import { Badge } from '../../ui/Badge.jsx';
import { Select } from '../../ui/Select.jsx';
import { MeasureInput } from '../../ui/MeasureInput.jsx';
import { toast } from '../../store/toastStore.js';

const FRIDGE_RESERVE_FT = 2.33; // 2'-4" (§11.5)

export function VerifyCard({
  plan = {},
  mode = 'ftin',
  userKitchenLayout = '',
  onChangeKitchenLayout,
  onUpdatePlan,
  onAcceptNotePatch,
  onAddCustomNoteItem,
  onReadAgain,
  onGenerateDesign,
}) {
  const [activeFileIdx, setActiveFileIdx] = useState(0);
  const [planZoom, setPlanZoom] = useState(1);
  const [expandedWalls, setExpandedWalls] = useState({});
  const [calRoomId, setCalRoomId] = useState('');
  const [calField, setCalField] = useState('widthFt');
  const [calRealFt, setCalRealFt] = useState(10);

  const files = plan.files || [];
  const imageFiles = files.filter((f) => f.previewUrl);
  const activeImg = imageFiles[activeFileIdx] || imageFiles[0] || null;
  const rooms = plan.verifiedRooms || [];
  const reading = plan.aiReading || {};
  const notes = reading.handwrittenNotes || [];
  const kitchenRoom = rooms.find((r) => r.include && r.type === 'kitchen');

  const updateRooms = (nextRooms) => onUpdatePlan({ ...plan, verifiedRooms: nextRooms });
  const updateOneRoom = (roomId, updater) =>
    updateRooms(rooms.map((r) => (r.id === roomId ? (typeof updater === 'function' ? updater(r) : { ...r, ...updater }) : r)));

  const handleCalibrate = () => {
    const targetId = calRoomId || rooms[0]?.id;
    if (!targetId) return;
    const { rooms: scaled, factor } = calibrateScale(rooms, targetId, calField, calRealFt);
    updateRooms(scaled);
    toast.success(`Calibrated estimated dimensions by ${factor}× (printed dimensions kept intact)`);
  };

  const handleAddManualRoom = () => {
    const id = uid('vr');
    updateRooms([
      ...rooms,
      {
        id,
        include: true,
        name: `Room ${rooms.length + 1}`,
        type: 'bedroom',
        widthFt: makeDim(10, 'typed', true),
        lengthFt: makeDim(12, 'typed', true),
        ceilingFt: makeDim(10, 'typed', true),
        dimsSource: 'typed',
        confidence: 'high',
        areaMismatch: false,
        walls: [
          { side: 'N', lengthFt: makeDim(10, 'typed', true), openings: [] },
          { side: 'E', lengthFt: makeDim(12, 'typed', true), openings: [] },
          { side: 'S', lengthFt: makeDim(10, 'typed', true), openings: [] },
          { side: 'W', lengthFt: makeDim(12, 'typed', true), openings: [] },
        ],
        kitchen: null,
        notes: '',
      },
    ]);
  };

  const patchKitchenRun = (runId, updater) => {
    if (!kitchenRoom) return;
    const curKitchen = kitchenRoom.kitchen || { layoutGuess: 'L', runs: [] };
    const nextRuns = (curKitchen.runs || []).map((run) =>
      run.id === runId ? (typeof updater === 'function' ? updater(run) : { ...run, ...updater }) : run
    );
    updateOneRoom(kitchenRoom.id, { kitchen: { ...curKitchen, runs: nextRuns } });
  };

  const toggleFridgeOnRun = (run) => {
    const nextReserved = !run.fridgeReserved;
    const orig = run.originalLengthFt || run.lengthFt;
    const nextLen = nextReserved ? Math.max(3, r2(orig - FRIDGE_RESERVE_FT)) : orig;
    patchKitchenRun(run.id, {
      fridgeReserved: nextReserved,
      originalLengthFt: orig,
      lengthFt: nextLen,
    });
  };

  const markNoteStatus = (noteId, status) => {
    const nextNotes = notes.map((n) => (n.id === noteId ? { ...n, status } : n));
    onUpdatePlan({ ...plan, aiReading: { ...reading, handwrittenNotes: nextNotes } });
  };

  return (
    <section className="bg-surface border border-border rounded-card p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-[16px] font-semibold text-ink">3. Verify rooms &amp; measurements</h2>
          <p className="text-[13px] text-muted">
            Amber cells are estimated — type exact measurements or calibrate scale before generating the design.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {plan.aiOriginal && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                updateRooms(structuredClone(plan.aiOriginal.rooms || []));
                toast.info('Reverted to original AI reading');
              }}
            >
              <RotateCcw className="w-3.5 h-3.5" /> Revert to AI original
            </Button>
          )}
          <Button
            size="sm"
            variant="secondary"
            onClick={() => updateRooms(rooms.map((r) => ({ ...r, include: r.type === 'kitchen' })))}
          >
            Kitchen only
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => updateRooms(rooms.map((r) => ({ ...r, include: true })))}
          >
            All rooms
          </Button>
          <Button size="sm" variant="secondary" onClick={handleAddManualRoom}>
            <Plus className="w-3.5 h-3.5" /> Add room
          </Button>
        </div>
      </div>

      {/* What the AI saw Banner */}
      {reading.visualTranscription && (
        <div className="bg-canvas border border-border rounded-[12px] p-3.5 space-y-1.5 text-[13px]">
          <div className="font-semibold text-ink">What the AI saw</div>
          <p className="text-muted">{reading.visualTranscription}</p>
          {(reading.warnings || []).map((w, i) => (
            <div key={i} className="flex items-center gap-1.5 text-warning font-medium">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}

      {/* Handwritten Notes Banner (§11.5) */}
      {notes.filter((n) => n.status === 'pending').length > 0 && (
        <div className="bg-[#FEF4E4] border border-[#F3D8A8] rounded-[12px] p-3.5 space-y-2">
          <div className="text-[13px] font-semibold text-[#8A5A12]">
            Handwritten notes found ({notes.filter((n) => n.status === 'pending').length})
          </div>
          {notes
            .filter((n) => n.status === 'pending')
            .map((note) => {
              const parsed = parseHandwrittenNote(note);
              return (
                <div
                  key={note.id}
                  className="bg-surface border border-border rounded-[10px] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[13px]"
                >
                  <div>
                    <span className="font-medium text-ink">&ldquo;{note.text}&rdquo;</span>
                    {note.target && <Badge variant="neutral" className="ml-2">{note.target}</Badge>}
                    {parsed.recognized && (
                      <span className="ml-2 text-[12px] text-success font-medium">→ {parsed.label}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {parsed.recognized ? (
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => {
                          onAcceptNotePatch && onAcceptNotePatch(note, parsed.patch);
                          markNoteStatus(note.id, 'accepted');
                        }}
                      >
                        <Check className="w-3.5 h-3.5" /> Accept
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          onAddCustomNoteItem && onAddCustomNoteItem(note);
                          markNoteStatus(note.id, 'custom');
                        }}
                      >
                        + Add as custom item
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" onClick={() => markNoteStatus(note.id, 'ignored')}>
                      Ignore
                    </Button>
                  </div>
                </div>
              );
            })}
        </div>
      )}

      {/* Split Layout: Plan Viewer + Calibrate (Left) | Editable Verify Table (Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Left Column: Plan Viewer + Scale Calibration */}
        <div className="xl:col-span-4 space-y-3">
          {imageFiles.length > 0 && (
            <div className="border border-border rounded-[12px] overflow-hidden bg-canvas">
              <div className="bg-surface border-b border-border px-2.5 py-1.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1 overflow-x-auto">
                  {imageFiles.map((f, i) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setActiveFileIdx(i)}
                      className={`px-2 py-1 rounded text-[12px] font-medium whitespace-nowrap cursor-pointer ${
                        i === activeFileIdx ? 'bg-brand-soft text-brand' : 'text-muted hover:text-ink'
                      }`}
                    >
                      Plan {i + 1}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-0.5 shrink-0">
                  <IconButton
                    aria-label="Zoom out plan"
                    size="sm"
                    onClick={() => setPlanZoom((z) => Math.max(0.6, r2(z - 0.2)))}
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </IconButton>
                  <IconButton
                    aria-label="Zoom in plan"
                    size="sm"
                    onClick={() => setPlanZoom((z) => Math.min(2.5, r2(z + 0.2)))}
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </IconButton>
                </div>
              </div>
              <div className="h-60 overflow-auto flex items-center justify-center p-2">
                {activeImg && (
                  <img
                    src={activeImg.previewUrl}
                    alt={activeImg.name}
                    style={{ transform: `scale(${planZoom})`, transformOrigin: 'center' }}
                    className="max-h-full max-w-full object-contain transition-transform"
                  />
                )}
              </div>
            </div>
          )}

          {/* Calibrate Scale Card (§11.5) */}
          {rooms.length > 0 && (
            <div className="border border-border rounded-[12px] p-3.5 bg-canvas/60 space-y-2.5">
              <div className="flex items-center gap-1.5 text-[13px] font-semibold text-ink">
                <Ruler className="w-4 h-4 text-brand" /> Calibrate scale
              </div>
              <p className="text-[12px] text-muted">
                Enter one known wall length; all <strong>estimated</strong> dimensions scale proportionally while printed ones stay untouched.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <Select
                  label="Room"
                  size="sm"
                  value={calRoomId || rooms[0]?.id || ''}
                  onChange={setCalRoomId}
                  options={rooms.map((r) => ({ value: r.id, label: r.name }))}
                />
                <Select
                  label="Axis"
                  size="sm"
                  value={calField}
                  onChange={setCalField}
                  options={[
                    { value: 'widthFt', label: 'Width' },
                    { value: 'lengthFt', label: 'Length' },
                  ]}
                />
              </div>
              <MeasureInput
                label="Actual measured length"
                size="sm"
                mode={mode}
                value={calRealFt}
                showSteppers={false}
                onChange={setCalRealFt}
              />
              <Button size="sm" variant="secondary" className="w-full" onClick={handleCalibrate}>
                Calibrate estimated rooms
              </Button>
            </div>
          )}
        </div>

        {/* Right Column: Editable Rooms Table */}
        <div className="xl:col-span-8 space-y-4">
          <div className="border border-border rounded-[12px] overflow-x-auto">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead className="bg-[#FAF8F5] border-b border-border text-[11px] font-semibold uppercase text-muted">
                <tr>
                  <th className="p-2 w-8">Inc</th>
                  <th className="p-2">Room</th>
                  <th className="p-2 w-36">Type</th>
                  <th className="p-2 w-28">Width</th>
                  <th className="p-2 w-28">Length</th>
                  <th className="p-2 w-20 text-right">Area</th>
                  <th className="p-2 w-24">Source</th>
                  <th className="p-2 w-16 text-right">Walls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rooms.map((rm) => {
                  const isEst = rm.widthFt?.src === 'estimated' || rm.lengthFt?.src === 'estimated';
                  const area = r2((rm.widthFt?.v || 0) * (rm.lengthFt?.v || 0));
                  const wallsOpen = Boolean(expandedWalls[rm.id]);
                  return (
                    <React.Fragment key={rm.id}>
                      <tr className={!rm.include ? 'opacity-50' : ''}>
                        <td className="p-2">
                          <input
                            type="checkbox"
                            aria-label={`Include ${rm.name}`}
                            checked={rm.include !== false}
                            onChange={(e) => updateOneRoom(rm.id, { include: e.target.checked })}
                            className="w-4 h-4 accent-brand cursor-pointer"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="text"
                            value={rm.name}
                            onChange={(e) => updateOneRoom(rm.id, { name: e.target.value })}
                            className="w-full min-w-[110px] h-8 px-2 bg-transparent border border-transparent hover:border-border focus:bg-surface focus:border-brand rounded-[6px] font-medium"
                          />
                        </td>
                        <td className="p-2">
                          <Select
                            aria-label={`Type for ${rm.name}`}
                            size="sm"
                            value={rm.type === 'other' ? 'bedroom' : rm.type}
                            onChange={(type) => updateOneRoom(rm.id, { type })}
                            options={ROOM_TYPES.filter((t) => t.id !== 'civil' && t.id !== 'gifts').map((t) => ({
                              value: t.id,
                              label: t.label,
                            }))}
                          />
                        </td>
                        <td className={`p-2 ${rm.widthFt?.src === 'estimated' ? 'bg-[#FEF4E4]/60' : ''}`}>
                          <MeasureInput
                            size="sm"
                            mode={mode}
                            value={rm.widthFt?.v || 0}
                            showSteppers={false}
                            onChange={(v) =>
                              updateOneRoom(rm.id, (cur) => ({
                                ...cur,
                                widthFt: makeDim(v, 'typed', true),
                                dimsSource: cur.lengthFt?.src === 'estimated' ? 'estimated' : 'typed',
                              }))
                            }
                          />
                        </td>
                        <td className={`p-2 ${rm.lengthFt?.src === 'estimated' ? 'bg-[#FEF4E4]/60' : ''}`}>
                          <MeasureInput
                            size="sm"
                            mode={mode}
                            value={rm.lengthFt?.v || 0}
                            showSteppers={false}
                            onChange={(v) =>
                              updateOneRoom(rm.id, (cur) => ({
                                ...cur,
                                lengthFt: makeDim(v, 'typed', true),
                                dimsSource: cur.widthFt?.src === 'estimated' ? 'estimated' : 'typed',
                              }))
                            }
                          />
                        </td>
                        <td className="p-2 text-right tabular-nums font-medium">
                          {area}
                          {rm.areaMismatch && (
                            <span title="Printed area differed >15%" className="text-warning ml-1">!</span>
                          )}
                        </td>
                        <td className="p-2">
                          <Badge variant={isEst ? 'warning' : rm.dimsSource === 'printed' ? 'info' : 'success'}>
                            {isEst ? 'estimated' : rm.dimsSource || 'typed'}
                          </Badge>
                        </td>
                        <td className="p-2 text-right">
                          <div className="inline-flex items-center gap-0.5">
                            <IconButton
                              aria-label="Toggle walls editor"
                              size="sm"
                              onClick={() => setExpandedWalls((p) => ({ ...p, [rm.id]: !p[rm.id] }))}
                            >
                              {wallsOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                            </IconButton>
                            <IconButton
                              aria-label={`Remove ${rm.name}`}
                              variant="danger"
                              size="sm"
                              onClick={() => updateRooms(rooms.filter((x) => x.id !== rm.id))}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </IconButton>
                          </div>
                        </td>
                      </tr>

                      {/* Walls Expander (N/E/S/W lengths, openings, net free lengths) */}
                      {wallsOpen && (
                        <tr className="bg-[#FAF8F5]">
                          <td colSpan={8} className="p-3">
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                              {(rm.walls || []).map((w) => {
                                const opSum = (w.openings || []).reduce(
                                  (a, o) => a + (Number(o.widthFt?.v) || 0),
                                  0
                                );
                                const free = r2(Math.max(0, (w.lengthFt?.v || 0) - opSum));
                                return (
                                  <div key={w.side} className="bg-surface border border-border rounded-[10px] p-2.5 space-y-2">
                                    <div className="flex items-center justify-between text-[12px]">
                                      <strong>Wall {w.side}</strong>
                                      <span className="text-muted tabular-nums">
                                        Free {formatLength(free, mode)}
                                      </span>
                                    </div>
                                    <MeasureInput
                                      size="sm"
                                      mode={mode}
                                      value={w.lengthFt?.v || 0}
                                      showSteppers={false}
                                      onChange={(v) =>
                                        updateOneRoom(rm.id, (cur) => ({
                                          ...cur,
                                          walls: cur.walls.map((x) =>
                                            x.side === w.side ? { ...x, lengthFt: makeDim(v, 'typed', true) } : x
                                          ),
                                        }))
                                      }
                                    />
                                    <div className="text-[11px] text-muted space-y-1">
                                      {(w.openings || []).map((op) => (
                                        <div key={op.id} className="flex items-center justify-between">
                                          <span className="capitalize">
                                            {op.kind} ({formatLength(op.widthFt?.v || 3, mode)})
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              updateOneRoom(rm.id, (cur) => ({
                                                ...cur,
                                                walls: cur.walls.map((x) =>
                                                  x.side === w.side
                                                    ? { ...x, openings: x.openings.filter((o) => o.id !== op.id) }
                                                    : x
                                                ),
                                              }))
                                            }
                                            className="text-danger hover:underline cursor-pointer"
                                          >
                                            ×
                                          </button>
                                        </div>
                                      ))}
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateOneRoom(rm.id, (cur) => ({
                                            ...cur,
                                            walls: cur.walls.map((x) =>
                                              x.side === w.side
                                                ? {
                                                    ...x,
                                                    openings: [
                                                      ...(x.openings || []),
                                                      {
                                                        id: uid('op'),
                                                        kind: 'door',
                                                        offsetFt: makeDim(1, 'typed', true),
                                                        widthFt: makeDim(3, 'typed', true),
                                                        heightFt: makeDim(7, 'typed', true),
                                                        sillFt: 0,
                                                      },
                                                    ],
                                                  }
                                                : x
                                            ),
                                          }))
                                        }
                                        className="text-brand font-medium hover:underline cursor-pointer"
                                      >
                                        + Add opening
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
                {rooms.length === 0 && (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-muted">
                      No rooms yet. Upload a floor plan above, load the sample 3BHK plan, or click <strong>+ Add room</strong>.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Kitchen Quick Row (§11.5) */}
          {kitchenRoom && (
            <div className="border border-border rounded-[12px] p-4 bg-canvas/50 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[14px] font-semibold text-ink">Kitchen platform runs</div>
                <div className="flex items-center gap-2">
                  <Select
                    aria-label="Kitchen shape"
                    size="sm"
                    value={userKitchenLayout || kitchenRoom.userLayout || kitchenRoom.kitchen?.layoutGuess || 'auto'}
                    onChange={(nextLayout) => {
                      updateOneRoom(kitchenRoom.id, {
                        userLayout: nextLayout === 'auto' ? undefined : nextLayout,
                      });
                      if (onChangeKitchenLayout) onChangeKitchenLayout(nextLayout);
                    }}
                    options={[
                      { value: 'auto', label: 'Auto (from plan)' },
                      { value: 'straight', label: 'Straight' },
                      { value: 'L', label: 'L-Shape' },
                      { value: 'U', label: 'U-Shape' },
                      { value: 'parallel', label: 'Parallel' },
                      { value: 'island', label: 'Island' },
                    ]}
                    className="w-36"
                  />
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      const curRuns = kitchenRoom.kitchen?.runs || [];
                      const nextIdx = curRuns.length;
                      const sides = ['N', 'E', 'W', 'S'];
                      updateOneRoom(kitchenRoom.id, {
                        kitchen: {
                          layoutGuess: kitchenRoom.kitchen?.layoutGuess || 'L',
                          runs: [
                            ...curRuns,
                            {
                              id: uid('kr'),
                              label: String.fromCharCode(65 + nextIdx),
                              side: sides[nextIdx % sides.length],
                              lengthFt: 8,
                              originalLengthFt: 8,
                              fridgeReserved: false,
                            },
                          ],
                        },
                      });
                    }}
                  >
                    <Plus className="w-3.5 h-3.5" /> Add run
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                {(kitchenRoom.kitchen?.runs || []).map((run) => (
                  <div
                    key={run.id}
                    className="flex flex-wrap items-center gap-2 bg-surface border border-border rounded-[10px] px-3 py-2"
                  >
                    <span className="text-[13px] font-semibold w-14">Run {run.label}</span>
                    <Select
                      aria-label={`Wall side for Run ${run.label}`}
                      size="sm"
                      value={run.side || 'N'}
                      onChange={(side) => patchKitchenRun(run.id, { side })}
                      options={['N', 'E', 'S', 'W']}
                      className="w-20"
                    />
                    <MeasureInput
                      size="sm"
                      mode={mode}
                      value={run.lengthFt}
                      showSteppers={false}
                      onChange={(v) =>
                        patchKitchenRun(run.id, {
                          lengthFt: v,
                          originalLengthFt: run.fridgeReserved ? r2(v + FRIDGE_RESERVE_FT) : v,
                        })
                      }
                      className="w-28"
                    />
                    <label className="inline-flex items-center gap-1.5 text-[12px] text-ink cursor-pointer ml-1">
                      <input
                        type="checkbox"
                        checked={Boolean(run.fridgeReserved)}
                        onChange={() => toggleFridgeOnRun(run)}
                        className="w-4 h-4 accent-brand"
                      />
                      <span>Fridge (-2&apos;-4&quot;)</span>
                    </label>
                    <div className="ml-auto">
                      <IconButton
                        aria-label={`Delete Run ${run.label}`}
                        variant="danger"
                        size="sm"
                        onClick={() =>
                          updateOneRoom(kitchenRoom.id, {
                            kitchen: {
                              ...kitchenRoom.kitchen,
                              runs: (kitchenRoom.kitchen?.runs || []).filter((x) => x.id !== run.id),
                            },
                          })
                        }
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </IconButton>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border">
        <Button variant="secondary" onClick={onReadAgain}>
          Read again
        </Button>
        <Button
          variant="primary"
          size="lg"
          disabled={rooms.filter((r) => r.include !== false).length === 0}
          onClick={onGenerateDesign}
        >
          <Sparkles className="w-4 h-4" /> Generate design
        </Button>
      </div>
    </section>
  );
}

export default VerifyCard;
