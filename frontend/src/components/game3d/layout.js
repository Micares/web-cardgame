// Screen layout for the TCG-Arena-style table: the screen is tiled into one
// rectangular zone (playmat) per player, and the scene is rendered with an
// orthographic camera at zoom 1 — so 1 world unit = 1 CSS pixel, with the
// origin at the center of the screen. Zones are expressed as fractions of the
// screen (DOM convention: origin top-left) so the DOM overlays in GamePage
// can position HUD chips with plain CSS percentages from the same data.

// Same 480x660 aspect ratio as the card art. Card3D geometry is 1 unit wide;
// multiply by a scale to get on-screen pixels.
export const CARD_RATIO = 480 / 660;
export const CARD_W = 1.0;
export const CARD_H = CARD_W / CARD_RATIO;

// Card heights as fractions of the screen height.
export const HAND_CARD_H = 0.21;
export const BOARD_CARD_H = 0.155;
export const OPP_HAND_CARD_H = 0.1;
export const PILE_CARD_H = 0.115;

export function cardScale(viewportHeight, heightFraction) {
  return (viewportHeight * heightFraction) / CARD_H;
}

// The local player always owns the bottom half of the screen; opponents share
// the top half (full width, halves, or thirds depending on how many).
const MY_ZONE = { x: 0, y: 0.5, w: 1, h: 0.5 };

function opponentZones(count) {
  if (count <= 1) return [{ x: 0, y: 0, w: 1, h: 0.5 }];
  const w = 1 / count;
  return Array.from({ length: count }, (_, i) => ({ x: i * w, y: 0, w, h: 0.5 }));
}

// Seats in screen order: the local player first, then the other players in
// turn order, laid out left-to-right across the top.
export function buildSeats(turnOrder, meId) {
  const order = (turnOrder ?? []).map(Number);
  const myIdx = order.indexOf(Number(meId));
  const rotated = myIdx >= 0 ? [...order.slice(myIdx), ...order.slice(0, myIdx)] : order;
  const others = rotated.filter((id) => id !== Number(meId));
  const zones = opponentZones(others.length);
  return [
    { id: Number(meId), isMe: true, zone: MY_ZONE },
    ...others.map((id, i) => ({ id, isMe: false, zone: zones[i] })),
  ];
}

// Fraction rect (top-left origin) -> world rect (centered origin, +Y up).
export function zoneToWorld(zone, viewport) {
  const { width, height } = viewport;
  const minX = (zone.x - 0.5) * width;
  const maxY = (0.5 - zone.y) * height;
  return {
    minX,
    maxX: minX + zone.w * width,
    maxY,
    minY: maxY - zone.h * height,
    cx: minX + (zone.w * width) / 2,
    cy: maxY - (zone.h * height) / 2,
    w: zone.w * width,
    h: zone.h * height,
  };
}

export function pointInWorldRect(x, y, rect) {
  return x >= rect.minX && x <= rect.maxX && y >= rect.minY && y <= rect.maxY;
}

function clamp(v, min, max) {
  return Math.min(Math.max(v, min), max);
}

// Clamp a card center into a zone (with a small margin so the card never
// bleeds outside), then store it as fractions of the zone so free-placed
// cards survive window resizes.
export function worldToZoneFraction(x, y, rect, cardW, cardH) {
  const hx = cardW / 2 + 4;
  const hy = cardH / 2 + 4;
  const cx = clamp(x, rect.minX + hx, rect.maxX - hx);
  const cy = clamp(y, rect.minY + hy, rect.maxY - hy);
  return { fx: (cx - rect.minX) / rect.w, fy: (cy - rect.minY) / rect.h };
}

export function zoneFractionToWorld(fx, fy, rect) {
  return { x: rect.minX + fx * rect.w, y: rect.minY + fy * rect.h };
}
