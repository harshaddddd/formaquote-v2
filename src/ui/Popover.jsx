// src/ui/Popover.jsx
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import clsx from 'clsx';

export function Popover({
  open = false,
  onClose,
  anchorRef,
  anchorRect,
  preferredSide = 'right',
  width = 320,
  offset = 10,
  className,
  children,
}) {
  const popRef = useRef(null);
  const [pos, setPos] = useState({ top: -9999, left: -9999, ready: false });

  useLayoutEffect(() => {
    if (!open) {
      setPos({ top: -9999, left: -9999, ready: false });
      return;
    }

    const update = () => {
      const rect = anchorRect || anchorRef?.current?.getBoundingClientRect();
      const pop = popRef.current;
      if (!rect || !pop) return;

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const pw = Math.min(pop.offsetWidth || width, vw - 16);
      const ph = Math.min(pop.offsetHeight || 200, vh - 16);
      const margin = 8;

      let left;
      let top;

      if (preferredSide === 'right' || preferredSide === 'left') {
        const canRight = rect.right + offset + pw <= vw - margin;
        const canLeft = rect.left - offset - pw >= margin;
        if (preferredSide === 'right') {
          left = canRight ? rect.right + offset : canLeft ? rect.left - offset - pw : vw - pw - margin;
        } else {
          left = canLeft ? rect.left - offset - pw : canRight ? rect.right + offset : margin;
        }
        top = rect.top;
      } else {
        const canBottom = rect.bottom + offset + ph <= vh - margin;
        const canTop = rect.top - offset - ph >= margin;
        if (preferredSide === 'bottom') {
          top = canBottom ? rect.bottom + offset : canTop ? rect.top - offset - ph : vh - ph - margin;
        } else {
          top = canTop ? rect.top - offset - ph : canBottom ? rect.bottom + offset : margin;
        }
        left = rect.left;
      }

      left = Math.max(margin, Math.min(left, vw - pw - margin));
      top = Math.max(margin, Math.min(top, vh - ph - margin));
      setPos({ top, left, ready: true });
    };

    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [open, anchorRef, anchorRect, preferredSide, width, offset]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape' && onClose) onClose();
    };
    const onMouseDown = (e) => {
      if (popRef.current && popRef.current.contains(e.target)) return;
      if (anchorRef?.current && anchorRef.current.contains(e.target)) return;
      if (onClose) onClose();
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onMouseDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onMouseDown);
    };
  }, [open, onClose, anchorRef]);

  if (!open) return null;

  return createPortal(
    <div
      ref={popRef}
      role="dialog"
      style={{
        position: 'fixed',
        top: pos.top,
        left: pos.left,
        width: typeof width === 'number' ? Math.min(width, window.innerWidth - 16) : width,
        maxHeight: 'calc(100vh - 16px)',
        opacity: pos.ready ? 1 : 0,
      }}
      className={clsx(
        'z-50 bg-surface border border-border rounded-card shadow-lg overflow-y-auto transition-opacity duration-150',
        className
      )}
    >
      {children}
    </div>,
    document.body
  );
}

export default Popover;
