// src/ui/Badge.jsx
import React from 'react';
import clsx from 'clsx';

const VARIANTS = {
  neutral: 'bg-[#EFECE7] text-[#47403B] border-[#E2DDD6]',
  brand: 'bg-brand-soft text-brand border-[#E6C5CE]',
  success: 'bg-[#E6F4EC] text-[#1F5C39] border-[#C2E3CF]',
  warning: 'bg-[#FEF4E4] text-[#8A5A12] border-[#F3D8A8]',
  danger: 'bg-[#FDECEC] text-[#911B12] border-[#F5C2BE]',
  info: 'bg-[#E8F1FB] text-[#144782] border-[#C3DAF4]',
};

const DOTS = {
  neutral: 'bg-[#6F665E]',
  brand: 'bg-brand',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  info: 'bg-info',
};

export function Badge({ variant = 'neutral', dot = false, className, children, ...rest }) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 px-2 py-0.5 text-[12px] font-medium rounded-full border leading-tight whitespace-nowrap',
        VARIANTS[variant] || VARIANTS.neutral,
        className
      )}
      {...rest}
    >
      {dot && (
        <span
          className={clsx('w-1.5 h-1.5 rounded-full shrink-0', DOTS[variant] || DOTS.neutral)}
          aria-hidden="true"
        />
      )}
      {children}
    </span>
  );
}

export default Badge;
