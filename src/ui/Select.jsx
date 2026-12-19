// src/ui/Select.jsx
import React, { useId } from 'react';
import clsx from 'clsx';
import { ChevronDown } from 'lucide-react';

export const Select = React.forwardRef(function Select(
  {
    label,
    options = [],
    value,
    onChange,
    placeholder,
    hint,
    error,
    disabled = false,
    size = 'md',
    className,
    id: providedId,
    ...rest
  },
  ref
) {
  const autoId = useId();
  const id = providedId || autoId;

  const heightCls = size === 'sm' ? 'h-9 text-[13px]' : 'h-11 text-[14px]';

  return (
    <div className={clsx('flex flex-col gap-1', className)}>
      {label && (
        <label htmlFor={id} className="text-[12px] font-medium text-muted">
          {label}
        </label>
      )}
      <div className="relative">
        <select
          ref={ref}
          id={id}
          value={value ?? ''}
          disabled={disabled}
          onChange={(e) => onChange && onChange(e.target.value, e)}
          aria-invalid={error ? true : undefined}
          className={clsx(
            'w-full appearance-none bg-surface text-ink border rounded-input pl-3 pr-9 transition-colors duration-150',
            'focus:outline-none focus:ring-2 focus:ring-brand focus:border-brand',
            error ? 'border-danger' : 'border-border hover:border-[#CFC7BD]',
            disabled ? 'opacity-50 cursor-not-allowed bg-canvas' : 'cursor-pointer',
            heightCls
          )}
          {...rest}
        >
          {placeholder && (
            <option value="" disabled={rest.required}>
              {placeholder}
            </option>
          )}
          {options.map((opt) => {
            const o = typeof opt === 'string' ? { value: opt, label: opt } : opt;
            return (
              <option key={o.value} value={o.value} disabled={o.disabled}>
                {o.label}
              </option>
            );
          })}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted"
          aria-hidden="true"
        />
      </div>
      {error ? (
        <span className="text-[12px] text-danger">{error}</span>
      ) : hint ? (
        <span className="text-[12px] text-muted">{hint}</span>
      ) : null}
    </div>
  );
});

export default Select;
