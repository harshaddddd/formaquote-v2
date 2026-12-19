// src/design/CivilTable.jsx — Whole-house Civil, False Ceiling, Light Points & Painting measurement table (§9.5).
import React, { useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { computeCivilMetrics } from '../core/civilCalc.js';
import { formatLength } from '../core/measure.js';
import { Button } from '../ui/Button.jsx';
import { Badge } from '../ui/Badge.jsx';
import {
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeaderCell,
  TableCell,
} from '../ui/Table.jsx';

export function CivilTable({
  project,
  civilRoom,
  config,
  mode = 'ftin',
  onUpdateCivilOptions,
  onSyncCivil,
}) {
  const metrics = useMemo(
    () => computeCivilMetrics(project, civilRoom, config),
    [project, civilRoom, config]
  );

  const [fcInput, setFcInput] = useState(
    civilRoom.options?.falseCeilingOverride ?? ''
  );
  const [lpInput, setLpInput] = useState(
    civilRoom.options?.lightPointsOverride ?? ''
  );

  const toggleRoomInclude = (roomId, nextVal) => {
    const curMap = civilRoom.options?.falseCeilingInclude || {};
    onUpdateCivilOptions({
      falseCeilingInclude: { ...curMap, [roomId]: nextVal },
    });
  };

  const commitFcOverride = () => {
    const raw = String(fcInput).trim();
    if (raw === '') {
      onUpdateCivilOptions({ falseCeilingOverride: null });
      return;
    }
    const n = Number(raw);
    if (Number.isFinite(n) && n >= 0) {
      onUpdateCivilOptions({ falseCeilingOverride: n });
    }
  };

  const commitLpOverride = () => {
    const raw = String(lpInput).trim();
    if (raw === '') {
      onUpdateCivilOptions({ lightPointsOverride: null });
      return;
    }
    const n = Number(raw);
    if (Number.isFinite(n) && n >= 0) {
      onUpdateCivilOptions({ lightPointsOverride: Math.round(n) });
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-6 bg-canvas">
      <div className="max-w-5xl mx-auto space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[20px] font-semibold text-ink">
              Civil, Ceiling &amp; Painting Measurements
            </h2>
            <p className="text-[13px] text-muted">
              Areas are pulled live from your rooms. Bathroom and Balcony default off for false ceiling.
            </p>
          </div>
          <Button variant="primary" onClick={onSyncCivil}>
            <RefreshCw className="w-4 h-4" /> Sync civil lines to Quote
          </Button>
        </div>

        {/* Summary & Editable Overrides */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="bg-surface border border-border rounded-card p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-semibold uppercase text-muted">False ceiling</span>
              <Badge variant="brand">{metrics.falseCeilingSqft} sq.ft</Badge>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                inputMode="decimal"
                aria-label="False ceiling override sq.ft"
                value={fcInput}
                placeholder={`Auto (${metrics.computedFalseCeiling})`}
                onChange={(e) => setFcInput(e.target.value)}
                onBlur={commitFcOverride}
                onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                className="flex-1 h-9 px-2.5 bg-canvas border border-border rounded-input text-[13px] tabular-nums"
              />
              <span className="text-[12px] text-muted">sq.ft</span>
            </div>
          </div>

          <div className="bg-surface border border-border rounded-card p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-semibold uppercase text-muted">Light points</span>
              <Badge variant="brand">{metrics.lightPoints} nos</Badge>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                inputMode="numeric"
                aria-label="Light points override"
                value={lpInput}
                placeholder={`Auto (${metrics.computedLightPoints})`}
                onChange={(e) => setLpInput(e.target.value)}
                onBlur={commitLpOverride}
                onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                className="flex-1 h-9 px-2.5 bg-canvas border border-border rounded-input text-[13px] tabular-nums"
              />
              <span className="text-[12px] text-muted">nos (×0.105)</span>
            </div>
          </div>

          <div className="bg-surface border border-border rounded-card p-4 space-y-1 tabular-nums">
            <div className="text-[12px] font-semibold uppercase text-muted">Wall + ceiling area</div>
            <div className="text-[20px] font-semibold text-ink">{metrics.totalPaintSqft} sq.ft</div>
            <div className="text-[12px] text-muted">Used if painting is priced per sq.ft</div>
          </div>
        </div>

        {/* Room Area Breakdown Table */}
        <Table>
          <TableHead>
            <TableRow>
              <TableHeaderCell>Room</TableHeaderCell>
              <TableHeaderCell>Size (W × L)</TableHeaderCell>
              <TableHeaderCell align="right">Floor area</TableHeaderCell>
              <TableHeaderCell align="center">Include in false ceiling</TableHeaderCell>
              <TableHeaderCell align="right">Perimeter</TableHeaderCell>
              <TableHeaderCell align="right">Wall area</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {metrics.rows.map((r) => (
              <TableRow key={r.roomId} interactive>
                <TableCell className="font-medium">{r.name}</TableCell>
                <TableCell numeric className="text-muted">
                  {formatLength(r.widthFt, mode)} × {formatLength(r.lengthFt, mode)}
                </TableCell>
                <TableCell align="right" numeric className="font-medium">
                  {r.area} sq.ft
                </TableCell>
                <TableCell align="center">
                  <input
                    type="checkbox"
                    aria-label={`Include ${r.name} in false ceiling`}
                    checked={r.includeFalseCeiling}
                    onChange={(e) => toggleRoomInclude(r.roomId, e.target.checked)}
                    className="w-4 h-4 accent-brand cursor-pointer"
                  />
                </TableCell>
                <TableCell align="right" numeric>
                  {r.perimeter} r.ft
                </TableCell>
                <TableCell align="right" numeric>
                  {r.wallArea} sq.ft
                </TableCell>
              </TableRow>
            ))}
            {metrics.rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-muted py-8">
                  Add rooms (Kitchen, Bedrooms, Living, etc.) to calculate whole-house civil areas automatically.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

export default CivilTable;
