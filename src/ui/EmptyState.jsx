// src/ui/EmptyState.jsx
import React from 'react';
import clsx from 'clsx';
import { Button } from './Button.jsx';

export function EmptyState({ icon, title, description, actionLabel, onAction, className }) {
  return (
    <div
      className={clsx(
        'bg-surface border border-border rounded-card p-8 text-center flex flex-col items-center justify-center max-w-md mx-auto',
        className
      )}
    >
      {icon && (
        <div className="w-12 h-12 rounded-full bg-canvas border border-border flex items-center justify-center text-muted mb-3">
          {icon}
        </div>
      )}
      <h3 className="text-[16px] font-semibold text-ink">{title}</h3>
      {description && <p className="text-[14px] text-muted mt-1.5 max-w-xs">{description}</p>}
      {actionLabel && onAction && (
        <Button variant="primary" className="mt-5" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

export default EmptyState;
