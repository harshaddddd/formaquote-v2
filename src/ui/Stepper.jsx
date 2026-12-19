// src/ui/Stepper.jsx
import React from 'react';
import clsx from 'clsx';
import { Minus, Plus } from 'lucide-react';

export function Stepper({
  value = 0,
  onChange,
  min = 0,
  max = 999,
  step = 1,
  label,
  suffix = '',
  disabled = false,
  className,
}) {
  const num = Number.isFinite(Number(value)) ? Number(value) : 0;
  const canDec = !disabled && num - step >= min - 1e-9;
  const canInc = !disabled && num + step <= max + 1e-9;

  const commit = (next) => {
    const clamped = Math.min(max, Math.max(min, Math.round(next * 1000) / 1000));
    if (onChange) onChange(clamped);
  };

  return (
    <div className={clsx('inline-flex items-center gap-2', className)}>
      {label && <span className="text-[14px] text-ink font-medium">{label}</span>}
      <div className="inline-flex items-center bg-surface border border-border rounded-input overflow-hidden">
        <button
          type="button"
          aria-label={label ? `Decrease ${label}` : 'Decrease'}
          disabled={!canDec}
          onClick={() => commit(num - step)}
          className={clsx(
            'w-10 h-11 inline-flex items-center justify-center text-ink transition-colors duration-150',
            'hover:bg-canvas active:bg-[#EDE8E1] disabled:opacity-35 disabled:cursor-not-allowed'
          )}
        >
          <Minus className="w-4 h-4" aria-hidden="true" />
        </button>
        <span className="min-w-[44px] px-2 text-center text-[14px] font-medium tabular-nums select-none">
          {num}
          {suffix}
        </span>
        <button
          type="button"
          aria-label={label ? `Increase ${label}` : 'Increase'}
          disabled={!canInc}
          onClick={() => commit(num + step)}
          className={clsx(
            'w-10 h-11 inline-flex items-center justify-center text-ink transition-colors duration-150',
            'hover:bg-canvas active:bg-[#EDE8E1] disabled:opacity-35 disabled:cursor-not-allowed'
          )}
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export default Stepper;
