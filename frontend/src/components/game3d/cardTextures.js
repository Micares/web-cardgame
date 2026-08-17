import * as THREE from "three";

// The 3D cards bake illustration + frame + name/stats into a single canvas
// texture per catalog card (mirroring the CSS layout of the 2D .game-card),
// so a card is one crisp textured plane instead of a pile of meshes/labels.

const TEX_W = 480;
const TEX_H = 660;
const CORNER_RADIUS = 24;

function roundedPath(ctx, x, y, w, h, r) {
  if (typeof ctx.roundRect === "function") {
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function makeTexture(canvas) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// drawImage with CSS background-size:cover semantics (center crop).
function drawCover(ctx, image, dx, dy, dw, dh) {
  const iw = image.width;
  const ih = image.height;
  if (!iw || !ih) return;
  const scale = Math.max(dw / iw, dh / ih);
  const sw = dw / scale;
  const sh = dh / scale;
  ctx.drawImage(image, (iw - sw) / 2, (ih - sh) / 2, sw, sh, dx, dy, dw, dh);
}

function drawNameWithEllipsis(ctx, name, maxWidth) {
  let text = name ?? "";
  if (ctx.measureText(text).width <= maxWidth) return text;
  while (text.length > 1 && ctx.measureText(`${text}…`).width > maxWidth) {
    text = text.slice(0, -1);
  }
  return `${text}…`;
}

// Greedy word-wrap, returning the y position after the last drawn line.
function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxY) {
  const words = text.split(" ");
  let line = "";
  for (const word of words) {
    if (y > maxY) return y;
    const test = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(test).width > maxWidth) {
      ctx.fillText(line, x, y);
      y += lineHeight;
      line = word;
    } else {
      line = test;
    }
  }
  if (line && y <= maxY) {
    ctx.fillText(line, x, y);
    y += lineHeight;
  }
  return y;
}

// Draws a round stat badge (attack/defense/mana)
function drawBadge(ctx, image, cx, cy, r, value) {
  ctx.drawImage(image, cx - r, cy - r, r * 2, r * 2);
  ctx.font = `800 ${Math.round(r * 0.8)}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffffff";
  ctx.shadowColor = "rgba(0, 0, 0, 0.7)";
  ctx.shadowBlur = 5;
  ctx.fillText(String(value ?? 0), cx, cy + r * 0.03);
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
}

// Card description
function drawDescription(ctx, card, x, y, maxWidth, maxY) {
  if (!card.description) return y;
  ctx.font = "italic 16px system-ui, sans-serif";
  ctx.fillStyle = "#2a2018";
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  return wrapText(ctx, card.description, x, y, maxWidth, 20, maxY);
}

// Plain-text placeholder for a card's keywords (pills) and effects
function drawAbilities(ctx, card, boxX, y, boxW, maxY) {
  const keywords = card.keywords || [];
  const effects = card.effects || [];
  if (keywords.length === 0 && effects.length === 0) return;

  const maxX = boxX + boxW;

  if (keywords.length > 0) {
    ctx.font = "700 16px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    let x = boxX;
    for (const keyword of keywords) {
      const label = keyword.name.toUpperCase();
      const w = ctx.measureText(label).width + 16;
      if (x !== boxX && x + w > maxX) {
        x = boxX;
        y += 24;
      }
      ctx.beginPath();
      roundedPath(ctx, x, y - 11, w, 22, 11);
      ctx.fillStyle = "#4ade80";
      ctx.fill();
      ctx.fillStyle = "#0a2a0a";
      ctx.fillText(label, x + 8, y + 1);
      x += w + 6;
    }
    y += 26;
  }

  ctx.font = "500 15px system-ui, sans-serif";
  ctx.fillStyle = "#1a1208";
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  for (const effect of effects) {
    if (y > maxY) break;
    const text = `[${effect.trigger}] ${effect.description || effect.name}`;
    y = wrapText(ctx, text, boxX, y, boxW, 19, maxY) + 4;
  }
}

const frontCache = new Map();
let backTexture = null;
let glowTexture = null;

// images: { frame, back, illustration } — decoded images shared by every card
// (loaded once via useTexture in the scene and passed down).
export function getCardFrontTexture(card, images) {
  const isCreature = card.card_type === "creature";
  const abilityKey = [
    ...(card.keywords || []).map((k) => k.name),
    ...(card.effects || []).map((e) => `${e.trigger}:${e.name}`),
  ].join(",");
  const key = `${card.id}:${card.name}:${card.attack}/${card.defense}:${card.mana_cost}:${card.description}:${abilityKey}`;
  const cached = frontCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement("canvas");
  canvas.width = TEX_W;
  canvas.height = TEX_H;
  const ctx = canvas.getContext("2d");

  ctx.beginPath();
  roundedPath(ctx, 0, 0, TEX_W, TEX_H, CORNER_RADIUS);
  ctx.clip();

  // Illustration
  const illustrationBottom = TEX_H * 0.62;
  drawCover(ctx, images.illustration, TEX_W * 0.06, TEX_H * 0.06, TEX_W * 0.88, illustrationBottom - TEX_H * 0.06);
  ctx.drawImage(images.frame, 0, 0, TEX_W, TEX_H);

  // Name over the illustration.
  ctx.font = "700 30px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffffff";
  ctx.shadowColor = "rgba(0, 0, 0, 0.9)";
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 2;
  ctx.fillText(drawNameWithEllipsis(ctx, card.name, TEX_W * 0.8), TEX_W / 2, TEX_H * 0.065);
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // Body of the card
  const bodyX = TEX_W * 0.08;
  const bodyW = TEX_W * 0.84;
  const bodyMaxY = isCreature ? TEX_H * 0.79 : TEX_H * 0.93;
  let y = illustrationBottom + 22;
  y = drawDescription(ctx, card, bodyX, y, bodyW, bodyMaxY);
  drawAbilities(ctx, card, bodyX, y + 4, bodyW, bodyMaxY);

  if (isCreature) {
    const statR = TEX_W * 0.115;
    drawBadge(ctx, images.attackBadge, TEX_W * 0.16, TEX_H * 0.93, statR, card.attack);
    drawBadge(ctx, images.defenseBadge, TEX_W * 0.84, TEX_H * 0.93, statR, card.defense);
  }

  // Mana badge, top-right (partially clipped by the card edge, like the CSS).
  drawBadge(ctx, images.manaBadge, TEX_W * 0.95, TEX_H * 0.08, TEX_W * 0.11, card.mana_cost);

  const texture = makeTexture(canvas);
  frontCache.set(key, texture);
  return texture;
}

export function getCardBackTexture(images) {
  if (backTexture) return backTexture;
  const canvas = document.createElement("canvas");
  canvas.width = TEX_W;
  canvas.height = TEX_H;
  const ctx = canvas.getContext("2d");
  ctx.beginPath();
  roundedPath(ctx, 0, 0, TEX_W, TEX_H, CORNER_RADIUS);
  ctx.clip();
  ctx.drawImage(images.back, 0, 0, TEX_W, TEX_H);
  backTexture = makeTexture(canvas);
  return backTexture;
}

// Soft radial white glow, tinted through material.color — used for selection
// rings under cards and highlight halos under mats.
export function getGlowTexture() {
  if (glowTexture) return glowTexture;
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createRadialGradient(size / 2, size / 2, size * 0.05, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, "rgba(255,255,255,0.9)");
  gradient.addColorStop(0.55, "rgba(255,255,255,0.32)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  glowTexture = makeTexture(canvas);
  return glowTexture;
}
