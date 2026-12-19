// src/ui/MeasureInput.jsx
import React, { useState, useEffect, useId, useRef } from 'react';
import clsx from 'clsx';
import { parseLength, formatLength, r2 } from '../core/measure.js';
import { Tooltip } from './Tooltip.jsx';

export const MeasureInput = React.forwardRef(function MeasureInput(
  {
    value = 0,
    onChange,
    mode = 'ftin',
    step = 0.25,
    min,
    max,
    label,
    presets,
    showSteppers = true,
    provenance,
    onToggleVerified,
    disabled = false,
    placeholder,
    size = 'md',
    className,
    inputClassName,
    id: providedId,
    onKeyDown: externalKeyDown,
  },
  forwardedRef
) {
  const autoId = useId();
  const id = providedId || autoId;
  const innerRef = useRef(null);
  const inputRef = forwardedRef || innerRef;

  const safeVal = Number.isFinite(Number(value)) ? Number(value) : 0;
  const [text, setText] = useState(() => formatLength(safeVal, mode));
  const focusedRef = useRef(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!focusedRef.current) {
      setText(formatLength(safeVal, mode));
      setError('');
    }
  }, [safeVal, mode]);

  const commitValue = (ft) => {
    if (!Number.isFinite(ft)) return;
    const clamped = Math.max(0, r2(ft));
    setError('');
    setText(formatLength(clamped, mode));
    if (onChange) onChange(clamped);
  };

  const commitText = () => {
    const res = parseLength(text);
    if (!res.ok) {
      setError(res.error);
      return false;
    }
    commitValue(res.ft);
    return true;
  };

  const handleNudge = (deltaFt) => {
    if (disabled) return;
    const parsed = parseLength(text);
    const base = parsed.ok ? parsed.ft : safeVal;
    const next = Math.max(0, r2(base + deltaFt));
    commitValue(next);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (commitText() && inputRef.current) {
        inputRef.current.select();
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setText(formatLength(safeVal, mode));
      setError('');
      if (inputRef.current) inputRef.current.blur();
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const dir = e.key === 'ArrowUp' ? 1 : -1;
      const mult = e.shiftKey ? 4 : 1;
      const delta = e.altKey ? 1 / 12 : step * mult;
      handleNudge(dir * delta);
    }
    if (externalKeyDown) externalKeyDown(e);
  };

  const outOfRange =
    (min !== undefined && safeVal < min - 1e-9)
      ? `Narrower than usual (min ${formatLength(min, mode)})`
      : (max !== undefined && safeVal > max + 1e-9)
      ? `Wider than usual (max ${formatLength(max, mode)})`
      : '';

  const provColor = provenance
    ? provenance.verified
      ? 'bg-success'
      : provenance.src === 'estimated'
      ? 'bg-warning'
      : 'bg-[#8D857D]'
    : '';
  const provTitle = provenance
    ? provenance.verified
      ? `Verified (${provenance.src || 'typed'}) — click to mark unverified`
      : provenance.src === 'estimated'
      ? 'Estimated (unverified) — click to verify'
      : `${provenance.src || 'Typed'} (unverified) — click to verify`
    : '';

  const heightCls = size === 'sm' ? 'h-9 text-[13px]' : 'h-11 text-[14px]';

  return (
    <div className={clsx('flex flex-col gap-1', className)}>
      {label && (
        <div className="flex items-center justify-between gap-2">
          <label htmlFor={id} className="text-[12px] font-medium text-muted">
            {label}
          </label>
          {min !== undefined && max !== undefined && (
            <span className="text-[11px] text-muted tabular-nums">
              {formatLength(min, mode)} – {formatLength(max, mode)}
            </span>
          )}
        </div>
      )}

      <div className="flex items-center gap-1.5">
        {showSteppers && (
          <button
            type="button"
            disabled={disabled}
            aria-label={label ? `Decrease ${label} by 3 inches` : 'Decrease by 3 inches'}
            onClick={() => handleNudge(-step)}
            className={clsx(
              'shrink-0 px-2.5 bg-surface border border-border rounded-input text-[12px] font-medium text-ink tabular-nums transition-colors duration-150',
              'hover:bg-canvas active:bg-[#EDE8E1] disabled:opacity-45 disabled:cursor-not-allowed',
              heightCls
            )}
          >
            -3&quot;
          </button>
        )}

        <div className="relative flex-1 min-w-0">
          {provenance && (
            <Tooltip content={provTitle} side="top">
              <button
                type="button"
                aria-label={provTitle}
                disabled={disabled || !onToggleVerified}
                onClick={() => onToggleVerified && onToggleVerified(!provenance.verified)}
                className={clsx(
                  'absolute left-2.5 top-1/2 -translate-y-1/2 w-5 h-5 inline-flex items-center justify-center rounded-full',
                  onToggleVerified && !disabled ? 'cursor-pointer hover:bg-black/5' : 'cursor-default'
                )}
              >
                <span className={clsx('w-2.5 h-2.5 rounded-full', provColor)} />
              </button>
            </Tooltip>
          )}
          <input
            ref={inputRef}
            id={id}
            type="text"
            inputMode="text"
            value={text}
            disabled={disabled}
            placeholder={placeholder || `e.g. 10'6" or 3200mm`}
            aria-invalid={error ? true : undefined}
            onFocus={(e) => {
              focusedRef.current = true;
              e.target.select();
            }}
            onChange={(e) => {
              setText(e.target.value);
              if (error) setError('');
            }}
            onBlur={() => {
              focusedRef.current = false;
              commitText();
            }}
            onKeyDown={handleKeyDown}
            className={clsx(
              'w-full bg-surface text-ink border rounded-input tabular-nums transition-colors duration-150',
              'focus:outline-none focus:ring-2 focus:ring-brand focus:border-brand',
              provenance ? 'pl-8 pr-3' : 'px-3',
              error
                ? 'border-danger ring-1 ring-danger/40'
                : outOfRange
                ? 'border-warning'
                : 'border-border hover:border-[#CFC7BD]',
              disabled && 'opacity-50 cursor-not-allowed bg-canvas',
              heightCls,
              inputClassName
            )}
          />
        </div>

        {showSteppers && (
          <button
            type="button"
            disabled={disabled}
            aria-label={label ? `Increase ${label} by 3 inches` : 'Increase by 3 inches'}
            onClick={() => handleNudge(step)}
            className={clsx(
              'shrink-0 px-2.5 bg-surface border border-border rounded-input text-[12px] font-medium text-ink tabular-nums transition-colors duration-150',
              'hover:bg-canvas active:bg-[#EDE8E1] disabled:opacity-45 disabled:cursor-not-allowed',
              heightCls
            )}
          >
            +3&quot;
          </button>
        )}
      </div>

      {presets && presets.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-1">
          {presets.map((p) => {
            const active = Math.abs(safeVal - p) < 0.01;
            return (
              <button
                key={p}
                type="button"
                disabled={disabled}
                onClick={() => commitValue(p)}
                className={clsx(
                  'px-2 py-1 text-[12px] font-medium rounded-[8px] border tabular-nums transition-colors duration-150',
                  active
                    ? 'bg-brand-soft text-brand border-brand'
                    : 'bg-surface text-muted border-border hover:text-ink hover:bg-canvas',
                  disabled && 'opacity-45 cursor-not-allowed'
                )}
              >
                {formatLength(p, mode)}
              </button>
            );
          })}
        </div>
      )}

      {error ? (
        <span role="alert" className="text-[12px] text-danger font-medium">
          {error}
        </span>
      ) : outOfRange ? (
        <span className="text-[12px] text-warning font-medium">{outOfRange}</span>
      ) : null}
    </div>
  );
});

export default MeasureInput;
