// src/ui/Tabs.jsx
import React, { useRef } from 'react';
import clsx from 'clsx';

export function Tabs({
  items = [],
  value,
  onChange,
  className,
  ariaLabel = 'Tabs',
}) {
  const listRef = useRef(null);

  const handleKeyDown = (e, idx) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const enabled = items
      .map((item, i) => ({ item, i }))
      .filter(({ item }) => !item.disabled);
    const pos = enabled.findIndex((x) => x.i === idx);
    if (pos === -1 || enabled.length === 0) return;
    const nextPos =
      e.key === 'ArrowRight'
        ? (pos + 1) % enabled.length
        : (pos - 1 + enabled.length) % enabled.length;
    const target = enabled[nextPos];
    if (onChange) onChange(target.item.value);
    const buttons = listRef.current?.querySelectorAll('[role="tab"]');
    if (buttons && buttons[target.i]) buttons[target.i].focus();
  };

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label={ariaLabel}
      className={clsx('flex items-center gap-1 border-b border-border overflow-x-auto', className)}
    >
      {items.map((item, idx) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            disabled={item.disabled}
            onClick={() => !item.disabled && onChange && onChange(item.value)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={clsx(
              'relative inline-flex items-center gap-2 min-h-[44px] px-3.5 text-[14px] font-medium whitespace-nowrap transition-colors duration-150 select-none',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand',
              active ? 'text-brand' : 'text-muted hover:text-ink',
              item.disabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'
            )}
          >
            {item.icon && <span aria-hidden="true">{item.icon}</span>}
            <span>{item.label}</span>
            {item.badge !== undefined && item.badge !== null && (
              <span
                className={clsx(
                  'px-1.5 py-0.5 text-[11px] rounded-full tabular-nums',
                  active ? 'bg-brand-soft text-brand' : 'bg-[#EDE9E2] text-muted'
                )}
              >
                {item.badge}
              </span>
            )}
            {active && (
              <span
                aria-hidden="true"
                className="absolute bottom-0 left-2 right-2 h-0.5 bg-brand rounded-full"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

export default Tabs;
