// src/design/DesignDoctor.jsx — Live validateRoom Design Doctor panel for Inspector "Check" tab (U2).
import React from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Wrench, RefreshCw } from 'lucide-react';
import { Button } from '../ui/Button.jsx';
import { Badge } from '../ui/Badge.jsx';

function fixesForIssue(issue) {
  if (!issue || issue.severity !== 'error') return [];
  switch (issue.code) {
    case 'OUT_OF_ROOM':
      return [
        { id: 'regenerate', label: 'Regenerate' },
      ];
    case 'COLLISION':
      return [{ id: 'regenerate', label: 'Regenerate' }];
    case 'ROW_LENGTH':
      return [{ id: 'fit-row', label: 'Fit row' }];
    case 'AISLE_BLOCKED':
    case 'AISLE_TOO_NARROW':
      return [
        { id: 'use-straight', label: 'Use straight layout' },
        { id: 'use-L', label: 'Use L layout' },
      ];
    default:
      return [{ id: 'regenerate', label: 'Regenerate' }];
  }
}

export function DesignDoctor({ validation, onSelectIssue, onFixIssue, onRegenerate }) {
  const errors = validation?.errors || [];
  const warnings = validation?.warnings || [];
  const all = [...errors, ...warnings];

  if (all.length === 0) {
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-2.5 p-3.5 rounded-[12px] bg-[#EAF6EE] border border-[#BFE2CB] text-[#1E6B3A]">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <div>
            <div className="text-[14px] font-semibold">No problems</div>
            <div className="text-[12px] opacity-90">
              All modules fit inside the room with zero overlaps.
            </div>
          </div>
        </div>
        <Button size="sm" variant="secondary" className="w-full" onClick={onRegenerate}>
          <RefreshCw className="w-3.5 h-3.5" /> Re-check / Regenerate
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-[12px] font-semibold uppercase tracking-wide text-muted">
          Design check
        </span>
        <div className="flex items-center gap-1.5">
          {errors.length > 0 && <Badge variant="danger">{errors.length} error{errors.length === 1 ? '' : 's'}</Badge>}
          {warnings.length > 0 && <Badge variant="warning">{warnings.length} warn{warnings.length === 1 ? '' : 's'}</Badge>}
        </div>
      </div>

      <div className="space-y-2">
        {all.map((issue, idx) => {
          const isErr = issue.severity === 'error';
          const fixes = fixesForIssue(issue);
          return (
            <div
              key={`${issue.code}-${issue.moduleId || issue.runId || idx}`}
              className={`rounded-[10px] border p-3 space-y-2 ${
                isErr
                  ? 'bg-[#FDECEC] border-[#F4C2C2]'
                  : 'bg-[#FEF4E4] border-[#F3D8A8]'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectIssue && onSelectIssue(issue)}
                className="w-full text-left flex items-start gap-2 cursor-pointer"
              >
                {isErr ? (
                  <XCircle className="w-4 h-4 text-danger shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <div className={`text-[12px] font-semibold ${isErr ? 'text-danger' : 'text-[#8A5A12]'}`}>
                    {issue.code.replace(/_/g, ' ')}
                  </div>
                  <div className="text-[13px] text-ink leading-snug">{issue.message}</div>
                </div>
              </button>

              {fixes.length > 0 && onFixIssue && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {fixes.map((fix) => (
                    <Button
                      key={fix.id}
                      size="sm"
                      variant="secondary"
                      onClick={() => onFixIssue(issue, fix.id)}
                    >
                      <Wrench className="w-3 h-3" /> {fix.label}
                    </Button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default DesignDoctor;
