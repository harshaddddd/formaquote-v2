// src/ui/Tooltip.jsx
import React, { useState, useId } from 'react';
import clsx from 'clsx';

const POSITIONS = {
  top: 'bottom-full left-1/2 -translate-x-1/2 mb-1.5',
  bottom: 'top-full left-1/2 -translate-x-1/2 mt-1.5',
  left: 'right-full top-1/2 -translate-y-1/2 mr-1.5',
  right: 'left-full top-1/2 -translate-y-1/2 ml-1.5',
};

export function Tooltip({ content, side = 'top', children, className }) {
  const [open, setOpen] = useState(false);
  const id = useId();

  if (!content) return children;

  return (
    <span
      className={clsx('relative inline-flex items-center', className)}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      onKeyDown={(e) => {
        if (e.key === 'Escape') setOpen(false);
      }}
    >
      {React.isValidElement(children)
        ? React.cloneElement(children, {
            'aria-describedby': open ? id : children.props['aria-describedby'],
          })
        : children}
      {open && (
        <span
          id={id}
          role="tooltip"
          className={clsx(
            'pointer-events-none absolute z-50 px-2.5 py-1 text-[12px] font-medium text-white bg-[#1F1A17] rounded-[8px] shadow-md whitespace-nowrap transition-opacity duration-150',
            POSITIONS[side] || POSITIONS.top
          )}
        >
          {content}
        </span>
      )}
    </span>
  );
}

export default Tooltip;
