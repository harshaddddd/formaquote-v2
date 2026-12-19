// src/ui/Button.jsx
import React from 'react';
import clsx from 'clsx';
import { Loader2 } from 'lucide-react';

const VARIANTS = {
  primary:
    'bg-brand text-white border border-brand hover:brightness-110 active:brightness-95 disabled:opacity-50',
  secondary:
    'bg-surface text-ink border border-border hover:bg-canvas active:bg-[#EDE8E1] disabled:opacity-50',
  ghost:
    'bg-transparent text-ink border border-transparent hover:bg-black/5 active:bg-black/10 disabled:opacity-50',
  danger:
    'bg-danger text-white border border-danger hover:brightness-110 active:brightness-95 disabled:opacity-50',
};

const SIZES = {
  sm: 'min-h-[36px] px-3 text-[12px] gap-1.5',
  md: 'min-h-[44px] px-4 text-[14px] gap-2',
  lg: 'min-h-[48px] px-5 text-[16px] gap-2',
};

export const Button = React.forwardRef(function Button(
  {
    variant = 'secondary',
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
  const isDisabled = disabled || loading;

  const handleClick = (e) => {
    if (isDisabled) {
      e.preventDefault();
      return;
    }
    if (onClick) onClick(e);
  };

  return (
    <button
      ref={ref}
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      onClick={handleClick}
      className={clsx(
        'inline-flex items-center justify-center font-medium rounded-input transition-all duration-150 select-none whitespace-nowrap',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas',
        isDisabled ? 'cursor-not-allowed' : 'cursor-pointer',
        VARIANTS[variant] || VARIANTS.secondary,
        SIZES[size] || SIZES.md,
        className
      )}
      {...rest}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />}
      {children}
    </button>
  );
});

export default Button;
