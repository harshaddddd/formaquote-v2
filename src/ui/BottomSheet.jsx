// src/ui/BottomSheet.jsx
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import clsx from 'clsx';
import { X } from 'lucide-react';
import { IconButton } from './IconButton.jsx';

export function BottomSheet({
  open = false,
  onClose,
  title,
  className,
  children,
}) {
  const startYRef = useRef(null);
  const [dragY, setDragY] = useState(0);

  useEffect(() => {
    if (!open) {
      setDragY(0);
      return;
    }
    const onKey = (e) => {
      if (e.key === 'Escape' && onClose) onClose();
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  const handleTouchStart = (e) => {
    startYRef.current = e.touches[0].clientY;
  };
  const handleTouchMove = (e) => {
    if (startYRef.current === null) return;
    const dy = Math.max(0, e.touches[0].clientY - startYRef.current);
    setDragY(dy);
  };
  const handleTouchEnd = () => {
    if (dragY > 70 && onClose) onClose();
    startYRef.current = null;
    setDragY(0);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title || 'Sheet'}
        style={{ transform: dragY ? `translateY(${dragY}px)` : undefined }}
        className={clsx(
          'w-full max-w-2xl bg-surface border-t border-border rounded-t-[18px] shadow-2xl max-h-[85vh] flex flex-col transition-transform duration-150',
          className
        )}
      >
        <div
          className="flex flex-col items-center pt-2.5 pb-1 cursor-grab select-none"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          <div className="w-10 h-1.5 rounded-full bg-[#D8D1C8]" aria-hidden="true" />
        </div>
        {(title || onClose) && (
          <div className="flex items-center justify-between gap-3 px-4 py-2 border-b border-border">
            <h2 className="text-[16px] font-semibold text-ink truncate">{title}</h2>
            {onClose && (
              <IconButton aria-label="Close sheet" size="sm" onClick={onClose}>
                <X className="w-4 h-4" />
              </IconButton>
            )}
          </div>
        )}
        <div className="px-4 py-4 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>,
    document.body
  );
}

export default BottomSheet;
