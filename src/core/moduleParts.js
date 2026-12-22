// src/core/moduleParts.js — Single source of truth for BOTH 2D elevation and 3D scene (§8.2). PURE.
// All coordinates are in the module's own frame: x along wall (0..w), y up (0..h), z out from wall (0..d).
import { r2 } from './measure.js';
import { getModuleDef } from './moduleCatalog.js';

const GROOVE = 0.04;
const FRONT_T = 0.06;

function clampBox(box, W, H, D) {
  const x = Math.max(0, Math.min(W, box.x));
  const y = Math.max(0, Math.min(H, box.y));
  const z = Math.max(0, Math.min(D, box.z));
  const w = Math.max(0.01, Math.min(W - x, box.w));
  const h = Math.max(0.01, Math.min(H - y, box.h));
  const d = Math.max(0.01, Math.min(D - z, box.d));
  return { ...box, x: r2(x), y: r2(y), z: r2(z), w: r2(w), h: r2(h), d: r2(d) };
}

function addHandle(out, modId, idx, fx, fy, fw, fh, fz, handleStyle, W, H, D, edge = 'top') {
  if (handleStyle === 'none') return;
  const hZ = Math.min(D - 0.02, fz);
  const hD = Math.min(0.04, Math.max(0.01, D - hZ));
  if (handleStyle === 'knob') {
    const kw = Math.min(0.1, fw * 0.25);
    out.push(
      clampBox(
        {
          id: `${modId}-hdl-${idx}`,
          type: 'handle',
          x: fx + fw / 2 - kw / 2,
          y: fy + fh * 0.5 - kw / 2,
          z: hZ,
          w: kw,
          h: kw,
          d: hD,
          material: 'handle',
          userData: { moduleId: modId, partId: `hdl-${idx}` },
        },
        W,
        H,
        D
      )
    );
  } else {
    // G-profile sleek 0.04 ft groove: top edge on base/drawers, bottom edge on upper/loft cabinets (U4 §6.2)
    const barW = Math.max(0.1, fw - 0.1);
    const barY = edge === 'bottom' ? fy + 0.04 : fy + fh - 0.08;
    out.push(
      clampBox(
        {
          id: `${modId}-hdl-${idx}`,
          type: 'handle',
          x: fx + (fw - barW) / 2,
          y: barY,
          z: hZ,
          w: barW,
          h: 0.04,
          d: hD,
          material: 'handle',
          userData: { moduleId: modId, partId: `hdl-${idx}` },
        },
        W,
        H,
        D
      )
    );
  }
}

function buildDoors(out, modId, count, startY, availH, bodyD, W, H, D, mat, handleStyle, type = 'door', handleEdge = 'top') {
  const n = Math.max(1, Math.min(4, count || 1));
  const totalGap = GROOVE * (n + 1);
  const doorW = Math.max(0.1, (W - totalGap) / n);
  const fT = Math.min(FRONT_T, Math.max(0.02, D - bodyD));
  const fZ = Math.max(0, D - fT - 0.02);

  for (let i = 0; i < n; i++) {
    const dx = GROOVE + i * (doorW + GROOVE);
    out.push(
      clampBox(
        {
          id: `${modId}-${type}-${i}`,
          type,
          x: dx,
          y: startY + GROOVE,
          z: fZ,
          w: doorW,
          h: Math.max(0.1, availH - GROOVE * 2),
          d: fT,
          material: mat,
          userData: { moduleId: modId, partId: `${type}-${i}`, doorIndex: i },
        },
        W,
        H,
        D
      )
    );
    addHandle(out, modId, i, dx, startY + GROOVE, doorW, availH - GROOVE * 2, fZ + fT, handleStyle, W, H, D, handleEdge);
  }
}

function buildDrawers(out, modId, count, drawerHeights, startY, availH, bodyD, W, H, D, mat, handleStyle) {
  const n = Math.max(1, Math.min(6, count || 3));
  const usable = Math.max(0.1, availH - GROOVE * (n + 1));
  let heights;
  if (Array.isArray(drawerHeights) && drawerHeights.length === n) {
    const sum = drawerHeights.reduce((a, v) => a + (Number(v) || 0), 0);
    heights = sum > 0 ? drawerHeights.map((v) => (Number(v) / sum) * usable) : Array(n).fill(usable / n);
  } else {
    heights = Array(n).fill(usable / n);
  }
  const fT = Math.min(FRONT_T, Math.max(0.02, D - bodyD));
  const fZ = Math.max(0, D - fT - 0.02);
  let y = startY + GROOVE;
  for (let i = 0; i < n; i++) {
    const dh = Math.max(0.1, heights[i]);
    out.push(
      clampBox(
        {
          id: `${modId}-drw-${i}`,
          type: 'drawer',
          x: GROOVE,
          y,
          z: fZ,
          w: Math.max(0.1, W - GROOVE * 2),
          h: dh,
          d: fT,
          material: mat,
          userData: { moduleId: modId, partId: `drawer-${i}`, drawerIndex: i },
        },
        W,
        H,
        D
      )
    );
    addHandle(out, modId, i, GROOVE, y, W - GROOVE * 2, dh, fZ + fT, handleStyle, W, H, D);
    y += dh + GROOVE;
  }
}

export function moduleParts(mod, ctx = {}) {
  if (!mod || mod.kind === 'gap') return [];
  const def = getModuleDef(mod.kind);
  const W = Math.max(0.1, Number(mod.width ?? def.w) || 2);
  const H = Math.max(0.1, Number(mod.height ?? def.h) || 2.5);
  const D = Math.max(0.05, Number(mod.depth ?? def.d) || 2);
  const parts = { ...(def.defaultParts || {}), ...(mod.parts || {}) };
  const handleStyle = parts.handles || 'g-profile';
  const shutterMat = mod.finish || ctx.shutterMat || 'shutter';
  const out = [];

  // Special non-cabinet kinds
  if (mod.kind === 'base-fridge') {
    const pad = 0.05;
    out.push(
      clampBox(
        {
          id: `${mod.id}-fridge`,
          type: 'fridge',
          x: pad,
          y: 0,
          z: 0,
          w: W - pad * 2,
          h: H,
          d: D - 0.05,
          material: 'stainless',
          userData: { moduleId: mod.id, partId: 'fridge' },
        },
        W,
        H,
        D
      )
    );
    return out;
  }

  if (mod.kind === 'upper-chimney') {
    const hoodH = Math.min(0.6, H * 0.3);
    const ductW = Math.min(1.0, W * 0.4);
    out.push(
      clampBox(
        {
          id: `${mod.id}-chimney-hood`,
          type: 'chimney',
          x: 0.05,
          y: 0,
          z: 0,
          w: W - 0.1,
          h: hoodH,
          d: D,
          material: 'stainless',
          userData: { moduleId: mod.id, partId: 'chimney-hood' },
        },
        W,
        H,
        D
      ),
      clampBox(
        {
          id: `${mod.id}-chimney-duct`,
          type: 'chimney',
          x: (W - ductW) / 2,
          y: hoodH,
          z: 0,
          w: ductW,
          h: H - hoodH,
          d: Math.min(0.9, D * 0.65),
          material: 'stainless',
          userData: { moduleId: mod.id, partId: 'chimney-duct' },
        },
        W,
        H,
        D
      )
    );
    return out;
  }

  if (mod.kind === 'bed') {
    const frameH = Math.min(1.0, H * 0.65);
    const mattH = Math.max(0.2, H - frameH);
    out.push(
      clampBox({ id: `${mod.id}-frame`, type: 'carcass', x: 0, y: 0, z: 0, w: W, h: frameH, d: D, material: shutterMat, userData: { moduleId: mod.id, partId: 'frame' } }, W, H, D),
      clampBox({ id: `${mod.id}-mattress`, type: 'mattress', x: 0.1, y: frameH, z: 0.1, w: W - 0.2, h: mattH * 0.72, d: D - 0.2, material: 'fabric', userData: { moduleId: mod.id, partId: 'mattress' } }, W, H, D),
      clampBox({ id: `${mod.id}-pillow-l`, type: 'pillow', x: 0.3, y: frameH + mattH * 0.72, z: 0.25, w: Math.min(1.8, W * 0.38), h: mattH * 0.28, d: 1.0, material: 'pillow', userData: { moduleId: mod.id, partId: 'pillow-l' } }, W, H, D),
      clampBox({ id: `${mod.id}-throw`, type: 'throw', x: 0.1, y: frameH + mattH * 0.68, z: D * 0.62, w: W - 0.2, h: mattH * 0.12, d: D * 0.34, material: 'accent', userData: { moduleId: mod.id, partId: 'throw' } }, W, H, D)
    );
    if (W >= 4.5) {
      out.push(
        clampBox({ id: `${mod.id}-pillow-r`, type: 'pillow', x: W - Math.min(1.8, W * 0.38) - 0.3, y: frameH + mattH * 0.72, z: 0.25, w: Math.min(1.8, W * 0.38), h: mattH * 0.28, d: 1.0, material: 'pillow', userData: { moduleId: mod.id, partId: 'pillow-r' } }, W, H, D)
      );
    }
    return out;
  }

  if (mod.kind === 'kids-bunk') {
    const leg = 0.2;
    out.push(
      clampBox({ id: `${mod.id}-low`, type: 'carcass', x: 0, y: 0, z: 0, w: W, h: 1.0, d: D, material: shutterMat, userData: { moduleId: mod.id, partId: 'low' } }, W, H, D),
      clampBox({ id: `${mod.id}-m1`, type: 'mattress', x: 0.1, y: 1.0, z: 0.1, w: W - 0.2, h: 0.45, d: D - 0.2, material: 'fabric', userData: { moduleId: mod.id, partId: 'm1' } }, W, H, D),
      clampBox({ id: `${mod.id}-high`, type: 'carcass', x: 0, y: H * 0.62, z: 0, w: W, h: 0.5, d: D, material: shutterMat, userData: { moduleId: mod.id, partId: 'high' } }, W, H, D),
      clampBox({ id: `${mod.id}-m2`, type: 'mattress', x: 0.1, y: H * 0.62 + 0.5, z: 0.1, w: W - 0.2, h: 0.45, d: D - 0.2, material: 'fabric', userData: { moduleId: mod.id, partId: 'm2' } }, W, H, D),
      clampBox({ id: `${mod.id}-post-l`, type: 'carcass', x: 0, y: 0, z: 0, w: leg, h: H, d: leg, material: 'carcass', userData: { moduleId: mod.id, partId: 'post-l' } }, W, H, D),
      clampBox({ id: `${mod.id}-post-r`, type: 'carcass', x: W - leg, y: 0, z: 0, w: leg, h: H, d: leg, material: 'carcass', userData: { moduleId: mod.id, partId: 'post-r' } }, W, H, D)
    );
    return out;
  }

  if (mod.kind === 'headboard' || mod.kind === 'sofa-paneling') {
    out.push(
      clampBox({ id: `${mod.id}-panel`, type: mod.kind === 'headboard' ? 'headboard' : 'panel', x: 0, y: 0, z: 0, w: W, h: H, d: D, material: parts.cushion ? 'fabric' : shutterMat, userData: { moduleId: mod.id, partId: 'panel' } }, W, H, D)
    );
    return out;
  }

  if (mod.kind === 'foyer-mirror') {
    out.push(
      clampBox({ id: `${mod.id}-frame`, type: 'panel', x: 0, y: 0, z: 0, w: W, h: H, d: D * 0.6, material: shutterMat, userData: { moduleId: mod.id, partId: 'frame' } }, W, H, D),
      clampBox({ id: `${mod.id}-mirror`, type: 'mirror', x: 0.1, y: 0.1, z: D * 0.6, w: W - 0.2, h: H - 0.2, d: D * 0.4, material: 'glass', userData: { moduleId: mod.id, partId: 'mirror' } }, W, H, D)
    );
    return out;
  }

  if (mod.kind === 'tv-panel' || mod.kind === 'bedroom-tv') {
    const tvW = Math.min(W * 0.55, 4.1);
    const tvH = Math.min(H * 0.36, 2.35);
    const consH = Math.min(1.1, H * 0.18);
    out.push(
      clampBox({ id: `${mod.id}-back`, type: 'panel', x: 0, y: 0, z: 0, w: W, h: H, d: D * 0.45, material: shutterMat, userData: { moduleId: mod.id, partId: 'back' } }, W, H, D),
      clampBox({ id: `${mod.id}-tv`, type: 'tv', x: (W - tvW) / 2, y: Math.max(consH + 0.5, H * 0.42), z: D * 0.45, w: tvW, h: tvH, d: D * 0.3, material: 'dark', userData: { moduleId: mod.id, partId: 'tv' } }, W, H, D),
      clampBox({ id: `${mod.id}-console`, type: 'drawer', x: W * 0.08, y: 0.8, z: D * 0.45, w: W * 0.84, h: consH, d: D * 0.55, material: 'carcass', userData: { moduleId: mod.id, partId: 'console' } }, W, H, D)
    );
    return out;
  }

  if (mod.kind === 'foyer-bench' || mod.kind === 'seating' || mod.kind === 'balcony-seat') {
    const cushH = Math.min(0.3, H * 0.25);
    out.push(
      clampBox({ id: `${mod.id}-bench`, type: 'bench', x: 0, y: 0, z: 0, w: W, h: H - cushH, d: D, material: shutterMat, userData: { moduleId: mod.id, partId: 'bench' } }, W, H, D),
      clampBox({ id: `${mod.id}-cushion`, type: 'cushion', x: 0.04, y: H - cushH, z: 0.04, w: W - 0.08, h: cushH, d: D - 0.08, material: 'fabric', userData: { moduleId: mod.id, partId: 'cushion' } }, W, H, D)
    );
    return out;
  }

  // Standard cabinetry (kitchen base/upper/loft/tall, wardrobes, desks, crockery, shoe-cabinet, vanity, puja, etc.)
  const isBase = mod.kind.startsWith('base-');
  const hasPlinth = isBase || mod.kind.startsWith('ward-') || mod.kind.startsWith('tall-') || mod.kind === 'shoe-cabinet' || mod.kind === 'crockery';
  const plinthH = hasPlinth ? Math.min(0.33, H * 0.15) : 0;
  const counterH = isBase ? Math.min(0.1, H * 0.06) : 0;
  const bodyY = plinthH;
  const bodyH = Math.max(0.1, H - plinthH - counterH);
  const bodyD = Math.max(0.05, D - Math.min(0.1, D * 0.15));

  if (plinthH > 0) {
    out.push(
      clampBox({ id: `${mod.id}-plinth`, type: 'plinth', x: 0, y: 0, z: 0, w: W, h: plinthH, d: Math.max(0.05, bodyD - 0.15), material: 'plinth', userData: { moduleId: mod.id, partId: 'plinth' } }, W, H, D)
    );
  }

  // Carcass box
  out.push(
    clampBox({ id: `${mod.id}-carcass`, type: 'carcass', x: 0, y: bodyY, z: 0, w: W, h: bodyH, d: bodyD, material: 'carcass', userData: { moduleId: mod.id, partId: 'carcass' } }, W, H, D)
  );

  // Automatic top counter slab on base kitchen units + sink/hob fixtures
  if (counterH > 0) {
    out.push(
      clampBox({ id: `${mod.id}-counter`, type: 'counter', x: 0, y: H - counterH, z: 0, w: W, h: counterH, d: D, material: 'counter', userData: { moduleId: mod.id, partId: 'counter' } }, W, H, D)
    );
    if (mod.kind === 'base-sink') {
      const sw = Math.min(1.9, W * 0.65);
      out.push(
        clampBox({ id: `${mod.id}-sink`, type: 'sink', x: (W - sw) / 2, y: H - counterH, z: D * 0.18, w: sw, h: counterH, d: D * 0.62, material: 'stainless', userData: { moduleId: mod.id, partId: 'sink' } }, W, H, D)
      );
    } else if (mod.kind === 'base-hob') {
      const hw = Math.min(2.1, W * 0.78);
      out.push(
        clampBox({ id: `${mod.id}-hob`, type: 'hob', x: (W - hw) / 2, y: H - counterH, z: D * 0.16, w: hw, h: counterH, d: D * 0.68, material: 'dark', userData: { moduleId: mod.id, partId: 'hob' } }, W, H, D)
      );
    }
  }

  // Fronts: drawers / baskets / glass / louver / shelves / doors
  if (mod.kind === 'base-drawer' || mod.kind === 'sidetable') {
    buildDrawers(out, mod.id, parts.drawers || 3, parts.drawerHeights, bodyY, bodyH, bodyD, W, H, D, shutterMat, handleStyle);
  } else if (mod.kind === 'base-basket') {
    const n = Math.max(1, Math.min(3, parts.baskets || 2));
    const usable = Math.max(0.1, bodyH - GROOVE * (n + 1));
    const bh = usable / n;
    let y = bodyY + GROOVE;
    for (let i = 0; i < n; i++) {
      out.push(
        clampBox({ id: `${mod.id}-basket-${i}`, type: 'basket', x: GROOVE * 2, y, z: Math.max(0, D - 0.1), w: W - GROOVE * 4, h: bh, d: 0.08, material: 'wicker', userData: { moduleId: mod.id, partId: `basket-${i}` } }, W, H, D)
      );
      y += bh + GROOVE;
    }
  } else if (mod.kind === 'upper-glass') {
    buildDoors(out, mod.id, parts.doors || 2, bodyY, bodyH, bodyD, W, H, D, 'glass', 'none', 'glass');
  } else if (mod.kind === 'ward-open' || mod.kind === 'study-shelf') {
    const n = Math.max(2, Math.min(6, parts.shelves || 4));
    for (let i = 1; i < n; i++) {
      const sy = bodyY + (bodyH / n) * i;
      out.push(
        clampBox({ id: `${mod.id}-shelf-${i}`, type: 'shelf', x: 0.05, y: sy, z: 0.05, w: W - 0.1, h: 0.06, d: D - 0.1, material: 'carcass', userData: { moduleId: mod.id, partId: `shelf-${i}` } }, W, H, D)
      );
    }
  } else if (mod.kind === 'shoe-cabinet') {
    buildDoors(out, mod.id, parts.doors || 2, bodyY, bodyH, bodyD, W, H, D, shutterMat, handleStyle, 'louver');
  } else if (mod.kind === 'crockery') {
    const lowerH = bodyH * 0.4;
    buildDoors(out, mod.id, parts.doors || 2, bodyY, lowerH, bodyD, W, H, D, shutterMat, handleStyle, 'door');
    buildDoors(out, mod.id, Math.max(1, parts.glassDoors || 2), bodyY + lowerH, bodyH - lowerH, bodyD, W, H, D, 'glass', 'none', 'glass');
  } else if (mod.kind === 'ward-drawer') {
    const lowerH = bodyH * 0.45;
    buildDrawers(out, mod.id, parts.drawers || 4, null, bodyY, lowerH, bodyD, W, H, D, shutterMat, handleStyle);
    buildDoors(out, mod.id, parts.doors || 1, bodyY + lowerH, bodyH - lowerH, bodyD, W, H, D, shutterMat, handleStyle, 'door');
  } else if (mod.kind === 'base-filler' || mod.kind === 'breakfast-counter') {
    out.push(
      clampBox({ id: `${mod.id}-front`, type: 'panel', x: 0, y: bodyY, z: Math.max(0, D - 0.06), w: W, h: bodyH, d: 0.06, material: shutterMat, userData: { moduleId: mod.id, partId: 'front' } }, W, H, D)
    );
  } else {
    // U4 §6.2: doors(width) = width <= 1.5 ? 1 : width <= 3.25 ? 2 : 3
    const autoDoors = W <= 1.5 ? 1 : W <= 3.25 ? 2 : 3;
    const doorCount = mod.parts?.doors ? Number(mod.parts.doors) : autoDoors;
    const doorMat = parts.mirror ? 'glass' : shutterMat;
    const isWallCab = mod.kind.startsWith('upper-') || mod.kind.startsWith('loft-') || mod.kind.startsWith('wloft-');
    buildDoors(
      out,
      mod.id,
      doorCount,
      bodyY,
      bodyH,
      bodyD,
      W,
      H,
      D,
      doorMat,
      handleStyle,
      parts.mirror ? 'mirror' : 'door',
      isWallCab ? 'bottom' : 'top'
    );
  }

  return out;
}
