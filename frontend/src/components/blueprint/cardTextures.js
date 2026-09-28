import * as THREE from "three";
import { frameFor } from "./cardFrames";
const TEX_W = 480;
const TEX_H = 660;
const CORNER_RADIUS = 24;
const CARD_FONT = "Verdana, Tahoma, 'Segoe UI', sans-serif";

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

const illustrationCache = new Map();

export function loadIllustration(url) {
  let cached = illustrationCache.get(url);
  if (!cached) {
    cached = new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = url;
    });
    illustrationCache.set(url, cached);
  }
  return cached;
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
function drawBadge(ctx, image, cx, cy, r, value, baseValue = null) {
  ctx.drawImage(image, cx - r, cy - r, r * 2, r * 2);
  ctx.font = `800 ${Math.round(r * 0.8)}px ${CARD_FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const delta = baseValue != null ? (value ?? 0) - baseValue : 0;
  ctx.fillStyle = delta > 0 ? "#4ade80" : delta < 0 ? "#f87171" : "#ffffff";
  ctx.shadowColor = "rgba(0, 0, 0, 0.7)";
  ctx.shadowBlur = 5;
  ctx.fillText(String(value ?? 0), cx, cy + r * 0.03);
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;

  if (delta !== 0) {
    drawStatArrow(ctx, cx + r * 0.68, cy - r * 0.68, r * 0.34, delta > 0);
  }
}

function drawStatArrow(ctx, cx, cy, size, up) {
  ctx.beginPath();
  if (up) {
    ctx.moveTo(cx, cy - size);
    ctx.lineTo(cx + size, cy + size);
    ctx.lineTo(cx - size, cy + size);
  } else {
    ctx.moveTo(cx, cy + size);
    ctx.lineTo(cx + size, cy - size);
    ctx.lineTo(cx - size, cy - size);
  }
  ctx.closePath();
  ctx.fillStyle = up ? "#4ade80" : "#f87171";
  ctx.strokeStyle = "rgba(0, 0, 0, 0.6)";
  ctx.lineWidth = 2;
  ctx.fill();
  ctx.stroke();
}

function wrapLines(ctx, text, maxWidth) {
  const lines = [];
  let line = "";
  for (const word of text.split(" ")) {
    const test = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(test).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

const TYPE_LABELS = {
  creature: "Créature",
  spell: "Sort",
  equipment: "Équipement",
  building: "Bâtiment",
};

// Small card type caption centered at the very bottom, between the creature stat badges.
function drawTypeLabel(ctx, cardType) {
  const label = TYPE_LABELS[cardType];
  if (!label) return;
  ctx.font = `700 17px ${CARD_FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#1b130c";
  ctx.shadowColor = "rgba(255, 250, 240, 0.9)";
  ctx.shadowBlur = 4;
  ctx.fillText(label.toUpperCase(), TEX_W / 2, TEX_H * 0.952);
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
}

const DESC_SIZE_CREATURE = 30;
const DESC_SIZE_OTHER = 34;

function drawDescription(ctx, card, centerX, y, maxWidth, maxY, isCreature) {
  if (!card.description) return y;
  ctx.fillStyle = "#1b130c";
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.shadowColor = "rgba(255, 250, 240, 0.9)";
  ctx.shadowBlur = 5;

  let endY;
  if (isCreature) {
    ctx.font = `700 ${DESC_SIZE_CREATURE}px ${CARD_FONT}`;
    endY = wrapText(ctx, card.description, centerX, y, maxWidth, 37, maxY);
  } else {
    const size = DESC_SIZE_OTHER;
    const lineH = Math.round(size * 1.22);
    ctx.font = `700 ${size}px ${CARD_FONT}`;
    const top = y - 24;
    const boxH = maxY - top;
    const lines = wrapLines(ctx, card.description, maxWidth).slice(0, Math.max(1, Math.floor(boxH / lineH)));
    endY = top + Math.max(0, (boxH - lines.length * lineH) / 2) + size * 0.8;
    for (const line of lines) {
      ctx.fillText(line, centerX, endY);
      endY += lineH;
    }
  }
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  return endY;
}

// Keyword pills only - effects are explained in the description text instead of
// being listed separately here. Rows are centered in the body box.
function drawAbilities(ctx, card, boxX, y, boxW) {
  const keywords = card.keywords || [];
  if (keywords.length === 0) return y;

  const centerX = boxX + boxW / 2;
  const gap = 6;
  const padX = 20;

  ctx.font = `800 18px ${CARD_FONT}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const lines = [];
  let line = [];
  let lineW = 0;
  for (const keyword of keywords) {
    const label = keyword.name.toUpperCase();
    const w = ctx.measureText(label).width + padX;
    if (line.length && lineW + gap + w > boxW) {
      lines.push({ items: line, width: lineW });
      line = [];
      lineW = 0;
    }
    lineW += (line.length ? gap : 0) + w;
    line.push({ label, w });
  }
  if (line.length) lines.push({ items: line, width: lineW });

  for (const l of lines) {
    let x = centerX - l.width / 2;
    for (const { label, w } of l.items) {
      ctx.beginPath();
      roundedPath(ctx, x, y - 13, w, 26, 13);
      ctx.fillStyle = "#4ade80";
      ctx.fill();
      ctx.fillStyle = "#0a2a0a";
      ctx.fillText(label, x + padX / 2, y + 1);
      x += w + gap;
    }
    y += 30;
  }
  return y;
}

const frontCache = new Map();
const frontCanvasCache = new Map();
const glowFrontCache = new Map();
let backTexture = null;
let glowTexture = null;

function frontCacheKey(card, images, baseAttack, baseDefense) {
  const abilityKey = [
    ...(card.keywords || []).map((k) => k.name),
    ...(card.effects || []).map((e) => `${e.trigger}:${e.name}`),
  ].join(",");
  return `${card.id}:${card.card_type}:${card.name}:${card.attack}/${card.defense}:${baseAttack}/${baseDefense}:${card.mana_cost}:${card.description}:${abilityKey}:${images.illustration?.src ?? ""}`;
}

function getCardFrontCanvas(card, images) {
  const inPlay = card.instance_id != null;
  const baseAttack = inPlay ? (card.base_attack ?? card.attack) : card.attack;
  const baseDefense = inPlay ? (card.base_defense ?? card.defense) : card.defense;

  const key = frontCacheKey(card, images, baseAttack, baseDefense);
  const cachedCanvas = frontCanvasCache.get(key);
  if (cachedCanvas) return { key, canvas: cachedCanvas };

  const isCreature = card.card_type === "creature";
  const canvas = document.createElement("canvas");
  canvas.width = TEX_W;
  canvas.height = TEX_H;
  const ctx = canvas.getContext("2d");

  ctx.beginPath();
  roundedPath(ctx, 0, 0, TEX_W, TEX_H, CORNER_RADIUS);
  ctx.clip();

  // Illustration
  const illustrationBottom = TEX_H * 0.65;
  drawCover(ctx, images.illustration, TEX_W * 0.06, TEX_H * 0.06, TEX_W * 0.88, illustrationBottom - TEX_H * 0.06);
  ctx.drawImage(frameFor(images, card.card_type), 0, 0, TEX_W, TEX_H);

  // Name over the illustration.
  ctx.font = `800 32px ${CARD_FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffffff";
  ctx.shadowColor = "rgba(0, 0, 0, 0.9)";
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 2;
  ctx.fillText(drawNameWithEllipsis(ctx, card.name, TEX_W * 0.8), TEX_W / 2, TEX_H * 0.035);
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // Body of the card. Creatures reserve room at the bottom for the
  // attack/defense badges (centered at 0.92*TEX_H, radius 0.115*TEX_W, so
  // their top edge sits around 0.84*TEX_H) - the description must stay clear
  // of that.
  const bodyX = TEX_W * 0.08;
  const bodyW = TEX_W * 0.84;
  const bodyMaxY = isCreature ? TEX_H * 0.83 : TEX_H * 0.93;
  const y = illustrationBottom + 24;
  const afterAbilities = drawAbilities(ctx, card, bodyX, y, bodyW);
  drawDescription(ctx, card, TEX_W / 2, afterAbilities + 18, bodyW, bodyMaxY, isCreature);

  drawTypeLabel(ctx, card.card_type);

  if (isCreature) {
    const statR = TEX_W * 0.115;
    drawBadge(ctx, images.attackBadge, TEX_W * 0.12, TEX_H * 0.92, statR, card.attack, baseAttack);
    drawBadge(ctx, images.defenseBadge, TEX_W * 0.88, TEX_H * 0.92, statR, card.defense, baseDefense);
  }

  // Mana badge, top-right (partially clipped by the card edge, like the CSS).
  drawBadge(ctx, images.manaBadge, TEX_W * 0.95, TEX_H * 0.08, TEX_W * 0.11, card.mana_cost);

  frontCanvasCache.set(key, canvas);
  return { key, canvas };
}

export function getCardFrontTexture(card, images) {
  const { key, canvas } = getCardFrontCanvas(card, images);
  const cached = frontCache.get(key);
  if (cached) return cached;
  const texture = makeTexture(canvas);
  frontCache.set(key, texture);
  return texture;
}

export function getCardFrontTextureGlow(card, images, glowColor) {
  const { key, canvas } = getCardFrontCanvas(card, images);
  const glowKey = `${key}|${glowColor}`;
  const cached = glowFrontCache.get(glowKey);
  if (cached) return cached;

  const out = document.createElement("canvas");
  out.width = TEX_W;
  out.height = TEX_H;
  const ctx = out.getContext("2d");
  ctx.drawImage(canvas, 0, 0);

  ctx.beginPath();
  roundedPath(ctx, 0, 0, TEX_W, TEX_H, CORNER_RADIUS);
  ctx.clip();
  ctx.beginPath();
  const inset = 5;
  roundedPath(ctx, inset, inset, TEX_W - inset * 2, TEX_H - inset * 2, CORNER_RADIUS);
  ctx.strokeStyle = glowColor;
  ctx.shadowColor = glowColor;
  ctx.lineWidth = 6;
  ctx.shadowBlur = 10;
  ctx.globalAlpha = 0.85;
  ctx.stroke();
  ctx.shadowBlur = 22;
  ctx.globalAlpha = 0.4;
  ctx.stroke();
  ctx.globalAlpha = 1;

  const texture = makeTexture(out);
  glowFrontCache.set(glowKey, texture);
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
