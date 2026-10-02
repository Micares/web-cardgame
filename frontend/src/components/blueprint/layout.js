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

export function computeBoardPositions(seats, players, viewport, cardW, cardH) {
  const map = {};
  const attachedByHost = {};
  const liveInstanceIds = new Set();
  for (const seat of seats) {
    for (const card of players[seat.id]?.Board ?? []) {
      liveInstanceIds.add(card.instance_id);
    }
  }

  for (const seat of seats) {
    const player = players[seat.id];
    if (!player) continue;
    const rect = zoneToWorld(seat.zone, viewport);
    const mainCards = [];
    for (const card of player.Board ?? []) {
      if (card.equipped_to && liveInstanceIds.has(card.equipped_to)) {
        (attachedByHost[card.equipped_to] ??= []).push(card);
      } else {
        mainCards.push(card);
      }
    }
    const rowSpacing =
      mainCards.length > 1
        ? Math.min(cardW + 12, (rect.w - cardW - 24) / (mainCards.length - 1))
        : 0;

    const rowY = seat.isMe ? rect.cy + rect.h * 0.22 - cardH * 0.1 : rect.cy - cardH * 0.1;
    mainCards.forEach((card, index) => {
      map[card.instance_id] = [
        rect.cx + (index - (mainCards.length - 1) / 2) * rowSpacing,
        rowY,
        6 + index * 0.01,
        1,
      ];
    });
  }

  for (const [hostId, items] of Object.entries(attachedByHost)) {
    const hostPos = map[hostId];
    if (!hostPos) continue; // host card vanished from view this frame - drop the ride-along too
    items.forEach((card, i) => {
      const revealFraction = 0.16 + i * 0.05;
      map[card.instance_id] = [
        hostPos[0],
        hostPos[1] - cardH * revealFraction,
        hostPos[2] - 0.5 - i * 0.01,
        revealFraction,
      ];
    });
  }

  return map;
}
