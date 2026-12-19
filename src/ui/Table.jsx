// src/ui/Table.jsx
import React from 'react';
import clsx from 'clsx';

export function Table({ className, children, ...rest }) {
  return (
    <div className="w-full overflow-x-auto bg-surface border border-border rounded-card">
      <table className={clsx('w-full border-collapse text-left text-[14px]', className)} {...rest}>
        {children}
      </table>
    </div>
  );
}

export function TableHead({ className, children, ...rest }) {
  return (
    <thead
      className={clsx('bg-[#FAF8F5] border-b border-border text-[12px] font-semibold text-muted uppercase tracking-wide', className)}
      {...rest}
    >
      {children}
    </thead>
  );
}

export function TableBody({ className, children, ...rest }) {
  return (
    <tbody className={clsx('divide-y divide-border', className)} {...rest}>
      {children}
    </tbody>
  );
}

export function TableRow({ className, interactive = false, selected = false, children, ...rest }) {
  return (
    <tr
      className={clsx(
        'h-9 transition-colors duration-150',
        selected ? 'bg-brand-soft/40' : interactive ? 'hover:bg-canvas/70' : '',
        className
      )}
      {...rest}
    >
      {children}
    </tr>
  );
}

export function TableHeaderCell({ align = 'left', className, children, ...rest }) {
  return (
    <th
      className={clsx(
        'px-3 py-2.5 font-semibold whitespace-nowrap',
        align === 'right' && 'text-right',
        align === 'center' && 'text-center',
        className
      )}
      {...rest}
    >
      {children}
    </th>
  );
}

export function TableCell({ align = 'left', numeric = false, className, children, ...rest }) {
  return (
    <td
      className={clsx(
        'px-3 py-2 align-middle text-ink',
        align === 'right' && 'text-right',
        align === 'center' && 'text-center',
        numeric && 'tabular-nums',
        className
      )}
      {...rest}
    >
      {children}
    </td>
  );
}

export default Table;
