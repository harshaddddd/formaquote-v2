// src/design/ModuleIcon.jsx — Auto-generated front-elevation / plan SVG icon from moduleIconShapes().
import React, { memo } from 'react';
import {
  Droplets,
  Flame,
  Snowflake,
  Wind,
  BedDouble,
  Tv,
  Footprints,
  GlassWater,
  BookOpen,
  Sparkles,
  Bath,
  Armchair,
  DoorClosed,
  Lock,
  Layers,
  LayoutPanelTop,
  Rows3,
  ShoppingBasket,
  Square,
  Columns2,
  Minus,
  PanelTop,
  Archive,
  CookingPot,
  Monitor,
  Utensils,
  Box,
} from 'lucide-react';
import { moduleIconShapes, iconGlyphFor } from '../core/moduleIcon.js';

const GLYPH_COMPONENTS = {
  Droplets,
  Flame,
  Snowflake,
  Wind,
  BedDouble,
  Tv,
  Footprints,
  GlassWater,
  BookOpen,
  Sparkles,
  Bath,
  Armchair,
  DoorClosed,
  Lock,
  Layers,
  LayoutPanelTop,
  Rows3,
  ShoppingBasket,
  Square,
  Columns2,
  Minus,
  PanelTop,
  Archive,
  CookingPot,
  Monitor,
  Utensils,
  Box,
};

export const ModuleIcon = memo(function ModuleIcon({
  kind,
  size = 64,
  glyph = true,
  className = '',
}) {
  const { viewBox, shapes } = moduleIconShapes(kind);
  const glyphName = iconGlyphFor(kind);
  const GlyphIcon = GLYPH_COMPONENTS[glyphName] || Box;
  const badgeSize = Math.max(16, Math.round(size * 0.28));
  const iconPx = Math.max(10, Math.round(badgeSize * 0.62));

  return (
    <div
      aria-hidden="true"
      className={`relative shrink-0 flex items-center justify-center ${className}`}
      style={{ width: size, height: size }}
    >
      <svg
        viewBox={viewBox}
        preserveAspectRatio="xMidYMid meet"
        width={size}
        height={size}
        className="block w-full h-full overflow-visible"
      >
        {shapes.map((s, idx) => (
          <rect
            key={idx}
            x={s.x}
            y={s.y}
            width={s.w}
            height={s.h}
            rx={s.rx || 0}
            fill={s.fill}
            fillOpacity={s.fillOpacity}
            stroke={s.stroke === 'none' ? undefined : s.stroke}
            strokeWidth={s.stroke === 'none' ? 0 : s.kind === 'carcass' || s.kind === 'fridge' || s.kind === 'chimney' ? 1.25 : 0.9}
            strokeDasharray={s.dash || undefined}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>

      {glyph && size >= 44 && (
        <span
          className="absolute -bottom-0.5 -right-0.5 rounded-full bg-surface border border-border shadow-sm flex items-center justify-center text-brand pointer-events-none"
          style={{ width: badgeSize, height: badgeSize }}
        >
          <GlyphIcon size={iconPx} strokeWidth={2.2} />
        </span>
      )}
    </div>
  );
});

export default ModuleIcon;
