// src/ui/Chips.jsx
import React from 'react';
import clsx from 'clsx';

export function Chips({
  options = [],
  value,
  onChange,
  multiple = false,
  size = 'md',
  disabled = false,
  className,
  ariaLabel,
}) {
  const isSelected = (val) => {
    if (multiple) return Array.isArray(value) && value.includes(val);
    return value === val;
  };

  const handleClick = (val) => {
    if (disabled || !onChange) return;
    if (multiple) {
      const cur = Array.isArray(value) ? value : [];
      const next = cur.includes(val) ? cur.filter((v) => v !== val) : [...cur, val];
      onChange(next);
    } else {
      onChange(val);
    }
  };

  const sizeCls = size === 'sm' ? 'min-h-[34px] px-2.5 text-[12px]' : 'min-h-[40px] px-3.5 text-[13px]';

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={clsx('flex flex-wrap gap-2', className)}
    >
      {options.map((opt) => {
        const o = typeof opt === 'string' ? { value: opt, label: opt } : opt;
        const active = isSelected(o.value);
        const optDisabled = disabled || o.disabled;
        return (
          <button
            key={o.value}
            type="button"
            disabled={optDisabled}
            aria-pressed={active}
            onClick={() => handleClick(o.value)}
            className={clsx(
              'inline-flex items-center gap-1.5 rounded-input border font-medium transition-colors duration-150 select-none',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-1',
              active
                ? 'bg-brand-soft text-brand border-brand'
                : 'bg-surface text-ink border-border hover:bg-canvas hover:border-[#CFC7BD]',
              optDisabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer',
              sizeCls
            )}
          >
            <span>{o.label}</span>
            {o.count !== undefined && (
              <span
                className={clsx(
                  'text-[11px] px-1.5 py-0.5 rounded-full tabular-nums',
                  active ? 'bg-brand/15 text-brand' : 'bg-canvas text-muted'
                )}
              >
                {o.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export default Chips;
