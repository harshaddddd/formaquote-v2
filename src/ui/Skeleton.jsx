// src/ui/Skeleton.jsx
import React from 'react';
import clsx from 'clsx';

export function Skeleton({ className, ...rest }) {
  return (
    <div
      aria-hidden="true"
      className={clsx('animate-pulse bg-[#E7E2DB] rounded-[8px]', className)}
      {...rest}
    />
  );
}

export function SkeletonText({ lines = 3, className }) {
  return (
    <div className={clsx('flex flex-col gap-2', className)} aria-hidden="true">
      {Array.from({ length: lines }).map((_, idx) => (
        <Skeleton
          key={idx}
          className={clsx('h-3.5', idx === lines - 1 && lines > 1 ? 'w-2/3' : 'w-full')}
        />
      ))}
    </div>
  );
}

export function SkeletonCard({ className }) {
  return (
    <div className={clsx('bg-surface border border-border rounded-card p-4 space-y-3', className)} aria-hidden="true">
      <Skeleton className="h-5 w-1/3" />
      <SkeletonText lines={3} />
    </div>
  );
}

export default Skeleton;
