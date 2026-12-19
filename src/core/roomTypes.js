// src/core/roomTypes.js — 15 clean room types in 5 groups (§4). PURE.

export const ROOM_GROUPS = [
  'Kitchen and Dining',
  'Bedrooms',
  'Living and Entry',
  'Bath and Outdoor',
  'Whole House',
];

export const ROOM_TYPES = [
  {
    id: 'kitchen',
    group: 'Kitchen and Dining',
    label: 'Kitchen',
    woodwork: true,
    designRows: ['base', 'upper', 'loft', 'tall'],
    quoteTitle: 'Modular Kitchen ({hardware})',
    defaultWidthFt: 10,
    defaultLengthFt: 11.5,
    defaultLayout: 'L',
  },
  {
    id: 'dining',
    group: 'Kitchen and Dining',
    label: 'Dining / Crockery',
    woodwork: true,
    designRows: ['tall', 'desk'],
    quoteTitle: 'Dining / Crockery',
    defaultWidthFt: 10,
    defaultLengthFt: 12,
    defaultLayout: 'straight',
  },
  {
    id: 'utility',
    group: 'Kitchen and Dining',
    label: 'Utility / Wash area',
    woodwork: true,
    designRows: ['base', 'upper'],
    quoteTitle: 'Utility',
    defaultWidthFt: 6,
    defaultLengthFt: 8,
    defaultLayout: 'straight',
  },
  {
    id: 'master',
    group: 'Bedrooms',
    label: 'Master Bedroom',
    woodwork: true,
    designRows: ['tall', 'wloft', 'floor', 'panel', 'desk'],
    quoteTitle: 'M. Bedroom',
    defaultWidthFt: 12,
    defaultLengthFt: 14,
    defaultLayout: 'straight',
  },
  {
    id: 'bedroom',
    group: 'Bedrooms',
    label: 'Bedroom',
    woodwork: true,
    designRows: ['tall', 'wloft', 'floor', 'panel', 'desk'],
    quoteTitle: 'Bedroom',
    defaultWidthFt: 10,
    defaultLengthFt: 12,
    defaultLayout: 'straight',
  },
  {
    id: 'kids',
    group: 'Bedrooms',
    label: 'Kids Room',
    woodwork: true,
    designRows: ['tall', 'wloft', 'floor', 'panel', 'desk'],
    quoteTitle: 'Kids Room',
    defaultWidthFt: 10,
    defaultLengthFt: 11,
    defaultLayout: 'straight',
  },
  {
    id: 'guest',
    group: 'Bedrooms',
    label: 'Guest Room',
    woodwork: true,
    designRows: ['tall', 'wloft', 'floor', 'panel', 'desk'],
    quoteTitle: 'Guest Room',
    defaultWidthFt: 10,
    defaultLengthFt: 12,
    defaultLayout: 'straight',
  },
  {
    id: 'living',
    group: 'Living and Entry',
    label: 'Living / TV',
    woodwork: true,
    designRows: ['panel', 'floor', 'tall'],
    quoteTitle: 'Living / Lobby',
    defaultWidthFt: 12,
    defaultLengthFt: 16,
    defaultLayout: 'straight',
  },
  {
    id: 'foyer',
    group: 'Living and Entry',
    label: 'Foyer / Entry',
    woodwork: true,
    designRows: ['tall', 'floor', 'panel'],
    quoteTitle: 'Foyer',
    defaultWidthFt: 6,
    defaultLengthFt: 8,
    defaultLayout: 'straight',
  },
  {
    id: 'puja',
    group: 'Living and Entry',
    label: 'Puja / Mandir',
    woodwork: true,
    designRows: ['tall', 'panel'],
    quoteTitle: 'Puja Unit',
    defaultWidthFt: 5,
    defaultLengthFt: 6,
    defaultLayout: 'straight',
  },
  {
    id: 'study',
    group: 'Living and Entry',
    label: 'Study',
    woodwork: true,
    designRows: ['desk', 'panel'],
    quoteTitle: 'Study',
    defaultWidthFt: 9,
    defaultLengthFt: 10,
    defaultLayout: 'straight',
  },
  {
    id: 'bathroom',
    group: 'Bath and Outdoor',
    label: 'Bathroom / Vanity',
    woodwork: true,
    designRows: ['desk', 'panel'],
    quoteTitle: 'Bathroom',
    defaultWidthFt: 5,
    defaultLengthFt: 8,
    defaultLayout: 'straight',
  },
  {
    id: 'balcony',
    group: 'Bath and Outdoor',
    label: 'Balcony / Utility',
    woodwork: true,
    designRows: ['tall', 'floor'],
    quoteTitle: 'Balcony',
    defaultWidthFt: 5,
    defaultLengthFt: 10,
    defaultLayout: 'straight',
  },
  {
    id: 'civil',
    group: 'Whole House',
    label: 'Civil, Ceiling and Painting',
    woodwork: false,
    designRows: [],
    quoteTitle: 'Civil Work',
    defaultWidthFt: 0,
    defaultLengthFt: 0,
    defaultLayout: 'straight',
  },
  {
    id: 'gifts',
    group: 'Whole House',
    label: 'Free Gifts / Upgrades',
    woodwork: false,
    designRows: [],
    quoteTitle: 'Free Upgrade',
    defaultWidthFt: 0,
    defaultLengthFt: 0,
    defaultLayout: 'straight',
  },
];

export const ROOM_TYPE_MAP = Object.fromEntries(ROOM_TYPES.map((r) => [r.id, r]));

export function getRoomType(typeId) {
  return ROOM_TYPE_MAP[typeId] || ROOM_TYPE_MAP.bedroom;
}

export function isWoodworkRoom(typeId) {
  const rt = ROOM_TYPE_MAP[typeId];
  return rt ? Boolean(rt.woodwork) : false;
}

export function getRoomTypesByGroup() {
  return ROOM_GROUPS.map((group) => ({
    group,
    types: ROOM_TYPES.filter((t) => t.group === group),
  }));
}

export function groupRoomsByCategory(rooms = []) {
  return ROOM_GROUPS.map((group) => ({
    group,
    rooms: rooms.filter((r) => getRoomType(r.type).group === group),
  })).filter((g) => g.rooms.length > 0);
}

export function nextRoomName(typeId, existingRooms = []) {
  const rt = getRoomType(typeId);
  const base = rt.label;
  const same = existingRooms.filter((r) => r.type === typeId);
  if (same.length === 0) return base;
  return `${base} ${same.length + 1}`;
}
