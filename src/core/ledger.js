// src/core/ledger.js — Project-wide measurement ledger & verification helpers (§6.6). PURE.

export function collectRoomMeasurements(room) {
  if (!room || room.type === 'civil' || room.type === 'gifts') return [];
  const entries = [];
  const push = (id, target, label, dim, extra = {}) => {
    if (!dim || typeof dim !== 'object' || typeof dim.v !== 'number') return;
    entries.push({
      id,
      roomId: room.id,
      roomName: room.name,
      target, // 'room' | 'wall' | 'opening'
      label,
      v: dim.v,
      src: dim.src || 'typed',
      verified: Boolean(dim.verified),
      ...extra,
    });
  };

  push(`${room.id}:width`, 'room', 'Room width', room.widthFt, { field: 'widthFt' });
  push(`${room.id}:length`, 'room', 'Room length', room.lengthFt, { field: 'lengthFt' });
  push(`${room.id}:ceiling`, 'room', 'Ceiling height', room.ceilingFt, { field: 'ceilingFt' });

  for (const w of room.walls || []) {
    push(`${room.id}:wall:${w.side}`, 'wall', `Wall ${w.side} length`, w.lengthFt, { side: w.side });
    for (const op of w.openings || []) {
      push(
        `${room.id}:op:${w.side}:${op.id}:offset`,
        'opening',
        `Wall ${w.side} ${op.kind} offset`,
        op.offsetFt,
        { side: w.side, openingId: op.id, field: 'offsetFt' }
      );
      push(
        `${room.id}:op:${w.side}:${op.id}:width`,
        'opening',
        `Wall ${w.side} ${op.kind} width`,
        op.widthFt,
        { side: w.side, openingId: op.id, field: 'widthFt' }
      );
      push(
        `${room.id}:op:${w.side}:${op.id}:height`,
        'opening',
        `Wall ${w.side} ${op.kind} height`,
        op.heightFt,
        { side: w.side, openingId: op.id, field: 'heightFt' }
      );
    }
  }

  return entries;
}

export function collectProjectMeasurements(project) {
  const entries = [];
  for (const room of project?.rooms || []) {
    entries.push(...collectRoomMeasurements(room));
  }
  const unverifiedCount = entries.filter((e) => !e.verified).length;
  return { entries, unverifiedCount };
}

export function toggleEntryVerifiedInRoom(room, entry, nextVerified) {
  if (!room || room.id !== entry.roomId) return room;
  const ver = Boolean(nextVerified);

  if (entry.target === 'room' && entry.field) {
    return { ...room, [entry.field]: { ...(room[entry.field] || { v: 0, src: 'typed' }), verified: ver } };
  }

  if (entry.target === 'wall') {
    return {
      ...room,
      walls: (room.walls || []).map((w) =>
        w.side === entry.side ? { ...w, lengthFt: { ...w.lengthFt, verified: ver } } : w
      ),
    };
  }

  if (entry.target === 'opening') {
    return {
      ...room,
      walls: (room.walls || []).map((w) =>
        w.side === entry.side
          ? {
              ...w,
              openings: (w.openings || []).map((op) =>
                op.id === entry.openingId
                  ? { ...op, [entry.field]: { ...op[entry.field], verified: ver } }
                  : op
              ),
            }
          : w
      ),
    };
  }

  return room;
}

export function verifyAllMeasurementsInRoom(room) {
  if (!room) return room;
  const mark = (d) => (d && typeof d === 'object' ? { ...d, verified: true } : d);
  return {
    ...room,
    widthFt: mark(room.widthFt),
    lengthFt: mark(room.lengthFt),
    ceilingFt: mark(room.ceilingFt),
    walls: (room.walls || []).map((w) => ({
      ...w,
      lengthFt: mark(w.lengthFt),
      openings: (w.openings || []).map((op) => ({
        ...op,
        offsetFt: mark(op.offsetFt),
        widthFt: mark(op.widthFt),
        heightFt: mark(op.heightFt),
      })),
    })),
  };
}
