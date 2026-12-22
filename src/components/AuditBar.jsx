// src/components/AuditBar.jsx — Pre-Send Audit list with inline one-click fixes (§10.4, §12).
import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Button } from '../ui/Button.jsx';
import { Badge } from '../ui/Badge.jsx';
import { parseSize } from '../core/measure.js';

function AuditRow({ issue, onFixRate, onFixQty, onVerify, onFixSchedule, onOpenDesign }) {
  const [val, setVal] = useState('');

  const applyRate = () => {
    const n = Number(val.replace(/[₹,\s]/g, ''));
    if (!Number.isFinite(n) || n <= 0) return;
    onFixRate(issue.roomId, issue.itemId, Math.round(n));
    setVal('');
  };

  const applySizeOrQty = () => {
    const trimmed = val.trim();
    if (!trimmed) return;
    const sz = parseSize(trimmed);
    if (sz) {
      onFixQty(issue.roomId, issue.itemId, { dims: { length: sz[0], height: sz[1], depth: sz[2] || 0 }, nos: 1 });
    } else {
      const n = Number(trimmed);
      if (!Number.isFinite(n) || n <= 0) return;
      onFixQty(issue.roomId, issue.itemId, { nos: n, dims: { length: n, height: 1, depth: 0 } });
    }
    setVal('');
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 py-2 border-b border-border last:border-b-0 text-[13px]">
      <div className="flex items-center gap-2 min-w-0">
        <Badge variant={issue.type === 'zero_rate' || issue.type === 'zero_qty' || issue.type === 'design_errors' ? 'danger' : 'warning'}>
          {issue.type.replace('_', ' ')}
        </Badge>
        <span className="text-ink truncate">{issue.message}</span>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {issue.type === 'zero_rate' && onFixRate && (
          <>
            <input
              type="text"
              inputMode="decimal"
              placeholder="Rate ₹"
              value={val}
              onChange={(e) => setVal(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && applyRate()}
              className="w-24 h-8 px-2 bg-surface border border-border rounded-[8px] text-[13px] tabular-nums"
            />
            <Button size="sm" variant="primary" onClick={applyRate}>Apply</Button>
          </>
        )}

        {issue.type === 'zero_qty' && onFixQty && (
          <>
            <input
              type="text"
              placeholder="Size or qty"
              value={val}
              onChange={(e) => setVal(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && applySizeOrQty()}
              className="w-28 h-8 px-2 bg-surface border border-border rounded-[8px] text-[13px]"
            />
            <Button size="sm" variant="primary" onClick={applySizeOrQty}>Apply</Button>
          </>
        )}

        {issue.type === 'needs_verify' && onVerify && (
          <Button size="sm" variant="secondary" onClick={() => onVerify(issue.roomId, issue.itemId)}>
            Verify
          </Button>
        )}

        {issue.type === 'payment_schedule' && onFixSchedule && (
          <Button size="sm" variant="secondary" onClick={onFixSchedule}>
            Fix % schedule
          </Button>
        )}

        {(issue.type === 'unverified_measurements' || issue.type === 'design_errors') && onOpenDesign && (
          <Button size="sm" variant="secondary" onClick={() => onOpenDesign(issue.roomId)}>
            Open in Design
          </Button>
        )}
      </div>
    </div>
  );
}

export function AuditBar({
  issues = [],
  onFixRate,
  onFixQty,
  onVerify,
  onFixSchedule,
  onOpenDesign,
  compact = false,
}) {
  if (issues.length === 0) {
    if (compact) return null;
    return (
      <div className="bg-[#E6F4EC] border border-[#C2E3CF] text-[#1F5C39] rounded-card px-4 py-2.5 flex items-center gap-2 text-[13px] font-medium">
        <CheckCircle2 className="w-4 h-4 shrink-0" />
        <span>Pre-Send Audit clean — ready to share with client.</span>
      </div>
    );
  }

  return (
    <div className="bg-[#FEF4E4] border border-[#F3D8A8] rounded-card px-4 py-3 space-y-1">
      <div className="flex items-center gap-2 text-[13px] font-semibold text-[#8A5A12]">
        <AlertTriangle className="w-4 h-4 shrink-0" />
        <span>Pre-Send Audit: {issues.length} item{issues.length === 1 ? '' : 's'} need attention</span>
      </div>
      <div>
        {issues.map((issue, idx) => (
          <AuditRow
            key={`${issue.type}-${issue.roomId || ''}-${issue.itemId || idx}`}
            issue={issue}
            onFixRate={onFixRate}
            onFixQty={onFixQty}
            onVerify={onVerify}
            onFixSchedule={onFixSchedule}
            onOpenDesign={onOpenDesign}
          />
        ))}
      </div>
    </div>
  );
}

export default AuditBar;
