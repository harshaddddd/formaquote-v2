// src/ui/IconButton.jsx
import React from 'react';
import clsx from 'clsx';
import { Loader2 } from 'lucide-react';
import { Tooltip } from './Tooltip.jsx';

const VARIANTS = {
  ghost:
    'bg-transparent text-ink border border-transparent hover:bg-black/5 active:bg-black/10 disabled:opacity-45',
  secondary:
    'bg-surface text-ink border border-border hover:bg-canvas active:bg-[#EDE8E1] disabled:opacity-45',
  primary:
    'bg-brand text-white border border-brand hover:brightness-110 active:brightness-95 disabled:opacity-45',
  danger:
    'bg-transparent text-danger border border-transparent hover:bg-[#FEECEC] active:bg-[#FBD5D5] disabled:opacity-45',
};

const SIZES = {
  sm: 'w-9 h-9',
  md: 'w-11 h-11',
  lg: 'w-12 h-12',
};

export const IconButton = React.forwardRef(function IconButton(
  {
    'aria-label': ariaLabel,
    tooltip,
    tooltipSide = 'top',
    variant = 'ghost',
    size = 'md',
    loading = false,
    disabled = false,
    type = 'button',
    className,
    onClick,
    children,
    ...rest
  },
  ref
) {
  const label = ariaLabel || tooltip || 'Action';
  const tipText = tooltip !== undefined ? tooltip : ariaLabel;
  const isDisabled = disabled || loading;

  const handleClick = (e) => {
    if (isDisabled) {
      e.preventDefault();
      return;
    }
    if (onClick) onClick(e);
  };

  const btn = (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      aria-busy={loading || undefined}
      disabled={isDisabled}
      onClick={handleClick}
      className={clsx(
        'inline-flex items-center justify-center rounded-input transition-all duration-150 shrink-0 select-none',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas',
        isDisabled ? 'cursor-not-allowed' : 'cursor-pointer',
        VARIANTS[variant] || VARIANTS.ghost,
        SIZES[size] || SIZES.md,
        className
      )}
      {...rest}
    >
      {loading ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : children}
    </button>
  );

  return tipText ? (
    <Tooltip content={tipText} side={tooltipSide}>
      {btn}
    </Tooltip>
  ) : (
    btn
  );
});

export default IconButton;
