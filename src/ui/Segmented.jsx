// src/ui/Segmented.jsx
import React from 'react';
import clsx from 'clsx';

export function Segmented({
  options = [],
  value,
  onChange,
  size = 'md',
  disabled = false,
  className,
  ariaLabel,
}) {
  const heightCls = size === 'sm' ? 'min-h-[34px] px-2.5 text-[12px]' : 'min-h-[38px] px-3.5 text-[13px]';

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={clsx(
        'inline-flex items-center p-1 bg-[#EDE9E2] border border-border rounded-input gap-0.5',
        className
      )}
    >
      {options.map((opt) => {
        const o = typeof opt === 'string' ? { value: opt, label: opt } : opt;
        const active = value === o.value;
        const optDisabled = disabled || o.disabled;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={optDisabled}
            onClick={() => !optDisabled && onChange && onChange(o.value)}
            className={clsx(
              'inline-flex items-center justify-center gap-1.5 rounded-[8px] font-medium transition-all duration-150 select-none whitespace-nowrap',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
              active
                ? 'bg-surface text-ink shadow-sm'
                : 'bg-transparent text-muted hover:text-ink',
              optDisabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer',
              heightCls
            )}
          >
            {o.icon && <span className="shrink-0" aria-hidden="true">{o.icon}</span>}
            <span>{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export default Segmented;
