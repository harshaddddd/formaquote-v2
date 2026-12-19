// src/design/OverflowBanner.jsx — Overflow decision prompt (§6.4).
import React from 'react';
import { AlertCircle } from 'lucide-react';
import { Button } from '../ui/Button.jsx';
import { formatLength } from '../core/measure.js';

export function OverflowBanner({
  overflowIssues = [],
  ignoredMap = {},
  mode = 'ftin',
  onShrink,
  onExtend,
  onIgnore,
}) {
  const visible = overflowIssues.filter((i) => !ignoredMap[`${i.runId}:${i.rowName}`]);
  if (!visible.length) return null;

  return (
    <div className="space-y-2">
      {visible.map((issue) => (
        <div
          key={`${issue.runId}:${issue.rowName}`}
          role="alert"
          className="bg-[#FDECEC] border border-[#F5C2BE] rounded-card px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2 text-[13px] font-semibold text-danger">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{issue.message}</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              size="sm"
              variant="primary"
              onClick={() => onShrink(issue.runId, issue.rowName)}
            >
              Shrink last module
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => onExtend(issue.runId, issue.rowName, issue.extendToFt)}
            >
              Extend wall to {formatLength(issue.extendToFt, mode)}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => onIgnore(issue.runId, issue.rowName)}
            >
              Ignore for now
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}

export default OverflowBanner;
