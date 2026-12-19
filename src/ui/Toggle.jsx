// src/ui/Toggle.jsx
import React, { useId } from 'react';
import clsx from 'clsx';

export function Toggle({
  checked = false,
  onChange,
  label,
  description,
  disabled = false,
  className,
  id: providedId,
}) {
  const autoId = useId();
  const id = providedId || autoId;

  const handleToggle = () => {
    if (disabled) return;
    if (onChange) onChange(!checked);
  };

  return (
    <div className={clsx('inline-flex items-center gap-3 min-h-[44px]', className)}>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label || 'Toggle'}
        disabled={disabled}
        onClick={handleToggle}
        className={clsx(
          'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-150',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas',
          checked ? 'bg-brand border-brand' : 'bg-[#D8D1C8] border-[#C9C1B7]',
          disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
        )}
      >
        <span
          aria-hidden="true"
          className={clsx(
            'inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-150',
            checked ? 'translate-x-5' : 'translate-x-1'
          )}
        />
      </button>
      {(label || description) && (
        <label
          htmlFor={id}
          className={clsx(
            'flex flex-col select-none',
            disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
          )}
        >
          {label && <span className="text-[14px] font-medium text-ink leading-snug">{label}</span>}
          {description && <span className="text-[12px] text-muted leading-snug">{description}</span>}
        </label>
      )}
    </div>
  );
}

export default Toggle;
