// src/design/materials3D.js — Procedural 3D color palette, spec resolver, and wall transforms (§8.1, §9.4). PURE.
import { r2 } from '../core/measure.js';

export const PALETTE_3D = {
  laminateWood: '#B98B5E',
  highGlossWhite: '#EFEDE8',
  acrylicSlate: '#5E6B78',
  puCream: '#D9CFC4',
  quartz: '#2E2E33',
  granite: '#4A4744',
  stainless: '#C4C7CC',
  glass: '#BFD9E6',
  backsplash: '#E9E4DA',
  wall: '#F4F0EA',
  floor: '#D8D2C8',
  handle: '#B8BCC2',
  edgeLine: '#3A2A22',
  carcass: '#E6DDD1',
  plinth: '#5A544E',
  wicker: '#C49B66',
  fabric: '#EAE4DC',
  pillow: '#FFFFFF',
  accent: '#7E3B4E',
  dark: '#222429',
  brand: '#6B2D3F',
};

export function resolveShutterHex(specLabel = '') {
  const s = String(specLabel || '').toLowerCase();
  if (s.includes('acrylic')) return PALETTE_3D.acrylicSlate;
  if (s.includes('pu')) return PALETTE_3D.puCream;
  if (s.includes('high gloss') || s.includes('gloss')) return PALETTE_3D.highGlossWhite;
  if (s.includes('laminate')) return PALETTE_3D.laminateWood;
  return PALETTE_3D.highGlossWhite;
}

export function resolveCounterHex(specLabel = '') {
  const s = String(specLabel || '').toLowerCase();
  if (s.includes('granite')) return PALETTE_3D.granite;
  return PALETTE_3D.quartz;
}

export function resolvePartMaterialProps(partMaterial, roomSpec = {}, modFinish = '', rowName = '') {
  if (partMaterial === 'shutter') {
    // U4 §6.3 default two-tone: base units = wood (#B98B5E), upper & loft = light (#EFEDE8)
    const isWallRow = rowName === 'upper' || rowName === 'loft' || rowName === 'wloft';
    if (!modFinish && isWallRow && (!roomSpec.shutter || /gloss|laminate/i.test(roomSpec.shutter))) {
      return {
        color: PALETTE_3D.highGlossWhite,
        roughness: 0.35,
        metalness: 0.04,
        transparent: false,
        opacity: 1,
      };
    }
    if (!modFinish && rowName === 'base' && (!roomSpec.shutter || /high gloss|gloss/i.test(roomSpec.shutter))) {
      return {
        color: PALETTE_3D.laminateWood,
        roughness: 0.55,
        metalness: 0.02,
        transparent: false,
        opacity: 1,
      };
    }
    const label = modFinish || roomSpec.shutter || 'High Gloss Laminate';
    const isGloss = /gloss|acrylic/i.test(label);
    return {
      color: resolveShutterHex(label),
      roughness: isGloss ? 0.25 : 0.65,
      metalness: isGloss ? 0.08 : 0.02,
      transparent: false,
      opacity: 1,
    };
  }
  if (partMaterial === 'counter') {
    return {
      color: resolveCounterHex(roomSpec.countertop),
      roughness: 0.35,
      metalness: 0.05,
      transparent: false,
      opacity: 1,
    };
  }
  if (partMaterial === 'glass') {
    return {
      color: PALETTE_3D.glass,
      roughness: 0.1,
      metalness: 0.1,
      transparent: true,
      opacity: 0.25,
    };
  }
  if (partMaterial === 'handle' || partMaterial === 'stainless') {
    return {
      color: partMaterial === 'handle' ? PALETTE_3D.handle : PALETTE_3D.stainless,
      roughness: 0.3,
      metalness: 0.6,
      transparent: false,
      opacity: 1,
    };
  }
  const color = PALETTE_3D[partMaterial] || resolveShutterHex(partMaterial);
  return { color, roughness: 0.72, metalness: 0.02, transparent: false, opacity: 1 };
}

// §8.1 Room coordinate frame: x = 0..W (east), y = 0..ceiling (up), z = 0..L (south).
// Returns { position: [x,y,z], rotationY, outwardNormal: [nx,ny,nz], length } for each wall's local (x along wall, y up, z into room).
export function wallTransform(side, W, L) {
  if (side === 'E') {
    return { position: [W, 0, 0], rotationY: -Math.PI / 2, outwardNormal: [1, 0, 0], length: L };
  }
  if (side === 'S') {
    return { position: [W, 0, L], rotationY: Math.PI, outwardNormal: [0, 0, 1], length: W };
  }
  if (side === 'W') {
    return { position: [0, 0, L], rotationY: Math.PI / 2, outwardNormal: [-1, 0, 0], length: L };
  }
  // Default 'N' wall at z = 0 facing +z
  return { position: [0, 0, 0], rotationY: 0, outwardNormal: [0, 0, -1], length: W };
}

// Pure world coordinate helper for a box placed at local (lx, ly, lz) on wall `side`
export function wallLocalToWorld(side, W, L, lx, ly, lz) {
  if (side === 'E') return [r2(W - lz), r2(ly), r2(lx)];
  if (side === 'S') return [r2(W - lx), r2(ly), r2(L - lz)];
  if (side === 'W') return [r2(lz), r2(ly), r2(L - lx)];
  return [r2(lx), r2(ly), r2(lz)];
}

export function hashRoomDesign(room) {
  if (!room) return '';
  const payload = JSON.stringify({
    w: room.widthFt?.v,
    l: room.lengthFt?.v,
    c: room.ceilingFt?.v,
    spec: room.spec,
    runs: (room.runs || []).map((r) => ({
      w: r.wall,
      n: r.netFt,
      d: r.deductFt,
      rows: r.rows,
    })),
  });
  let h = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    h ^= payload.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}
