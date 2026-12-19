// src/ui/KebabMenu.jsx
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import clsx from 'clsx';
import { MoreHorizontal } from 'lucide-react';
import { IconButton } from './IconButton.jsx';

export function KebabMenu({
  items = [],
  label = 'More actions',
  trigger,
  size = 'md',
  align = 'right',
  className,
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const [pos, setPos] = useState({ top: -9999, left: -9999, ready: false });

  useLayoutEffect(() => {
    if (!open) {
      setPos({ top: -9999, left: -9999, ready: false });
      return;
    }
    const update = () => {
      const r = triggerRef.current?.getBoundingClientRect();
      const m = menuRef.current;
      if (!r || !m) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const mw = m.offsetWidth || 200;
      const mh = m.offsetHeight || 160;
      const margin = 8;

      let left = align === 'right' ? r.right - mw : r.left;
      left = Math.max(margin, Math.min(left, vw - mw - margin));
      let top = r.bottom + 6;
      if (top + mh > vh - margin && r.top - mh - 6 >= margin) {
        top = r.top - mh - 6;
      }
      top = Math.max(margin, Math.min(top, vh - mh - margin));
      setPos({ top, left, ready: true });
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [open, align]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onMouseDown = (e) => {
      if (menuRef.current?.contains(e.target)) return;
      if (triggerRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onMouseDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onMouseDown);
    };
  }, [open]);

  return (
    <span className={clsx('inline-flex', className)}>
      {trigger ? (
        React.cloneElement(trigger, {
          ref: triggerRef,
          'aria-haspopup': 'menu',
          'aria-expanded': open,
          onClick: (e) => {
            e.stopPropagation();
            setOpen((v) => !v);
            if (trigger.props.onClick) trigger.props.onClick(e);
          },
        })
      ) : (
        <IconButton
          ref={triggerRef}
          aria-label={label}
          size={size}
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={(e) => {
            e.stopPropagation();
            setOpen((v) => !v);
          }}
        >
          <MoreHorizontal className="w-4 h-4" />
        </IconButton>
      )}

      {open &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            style={{ position: 'fixed', top: pos.top, left: pos.left, opacity: pos.ready ? 1 : 0 }}
            className="z-50 min-w-[190px] bg-surface border border-border rounded-card shadow-lg py-1.5 transition-opacity duration-150"
          >
            {items.map((item, idx) => {
              if (item.divider) {
                return <div key={'div-' + idx} className="my-1 border-t border-border" />;
              }
              return (
                <button
                  key={item.id || item.label || idx}
                  type="button"
                  role="menuitem"
                  disabled={item.disabled}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (item.disabled) return;
                    setOpen(false);
                    if (item.onClick) item.onClick();
                  }}
                  className={clsx(
                    'w-full px-3.5 py-2.5 text-left text-[14px] flex items-center gap-2.5 transition-colors duration-150',
                    item.danger
                      ? 'text-danger hover:bg-[#FDECEC]'
                      : 'text-ink hover:bg-canvas',
                    item.disabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'
                  )}
                >
                  {item.icon && <span className="shrink-0 w-4 h-4">{item.icon}</span>}
                  <span className="flex-1 truncate">{item.label}</span>
                  {item.shortcut && (
                    <span className="text-[11px] text-muted tabular-nums">{item.shortcut}</span>
                  )}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </span>
  );
}

export default KebabMenu;
