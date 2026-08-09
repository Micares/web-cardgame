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

const frontCache = new Map();
let backTexture = null;
let glowTexture = null;

// images: { frame, back, illustration } — decoded images shared by every card
// (loaded once via useTexture in the scene and passed down).
export function getCardFrontTexture(card, images) {
  const key = `${card.id}:${card.name}:${card.attack}/${card.defense}:${card.mana_cost}`;
  const cached = frontCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement("canvas");
  canvas.width = TEX_W;
  canvas.height = TEX_H;
  const ctx = canvas.getContext("2d");

  ctx.beginPath();
  roundedPath(ctx, 0, 0, TEX_W, TEX_H, CORNER_RADIUS);
  ctx.clip();

  // Same placement as .game-card-illustration / .game-card-frame in App.css.
  drawCover(ctx, images.illustration, TEX_W * 0.105, TEX_H * 0.055, TEX_W * 0.79, TEX_H * 0.7);
  ctx.drawImage(images.frame, 0, 0, TEX_W, TEX_H);

  // Name, centered near the top.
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

  // Attack / defense sit on the tabs painted into the frame art.
  ctx.font = "800 40px system-ui, sans-serif";
  ctx.fillStyle = "#1a1208";
  ctx.fillText(String(card.attack ?? 0), TEX_W * 0.147, TEX_H * 0.88);
  ctx.fillText(String(card.defense ?? 0), TEX_W * 0.856, TEX_H * 0.88);

  // Mana badge, top-right (partially clipped by the card edge, like the CSS).
  const manaR = TEX_W * 0.11;
  const manaX = TEX_W * 0.95;
  const manaY = TEX_H * 0.08;
  const gradient = ctx.createRadialGradient(
    manaX - manaR * 0.3,
    manaY - manaR * 0.4,
    manaR * 0.15,
    manaX,
    manaY,
    manaR
  );
  gradient.addColorStop(0, "#5fa8ff");
  gradient.addColorStop(0.7, "#1450c4");
  gradient.addColorStop(1, "#1450c4");
  ctx.beginPath();
  ctx.arc(manaX, manaY, manaR, 0, Math.PI * 2);
  ctx.fillStyle = gradient;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = "#0a2a66";
  ctx.stroke();
  ctx.font = "800 44px system-ui, sans-serif";
  ctx.fillStyle = "#ffffff";
  ctx.fillText(String(card.mana_cost ?? 0), manaX, manaY + 2);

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
