import { useEffect, useState } from "react";
import cardFrontImg from "../assets/CardFront.webp";
import cardBackImg from "../assets/CardBack.webp";
import placeholderIllustration from "../assets/GoblinTest.webp";
import attackBadgeImg from "../assets/Attaque.webp";
import defenseBadgeImg from "../assets/Defense.webp";
import manaBadgeImg from "../assets/Mana.webp";
import { getCardFrontTexture, getCardBackTexture } from "./blueprint/cardTextures";
import { CARD_H } from "./game3d/layout";

const WIDTH_PX = { default: 160, small: 96 };

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

// The same badge/frame/illustration images used on the match board, loaded
// once and shared by every thumbnail on the page.
let sharedImagesPromise = null;
function loadSharedImages() {
  if (!sharedImagesPromise) {
    sharedImagesPromise = Promise.all([
      loadImage(cardFrontImg),
      loadImage(cardBackImg),
      loadImage(placeholderIllustration),
      loadImage(attackBadgeImg),
      loadImage(defenseBadgeImg),
      loadImage(manaBadgeImg),
    ]).then(([frame, back, illustration, attackBadge, defenseBadge, manaBadge]) => ({
      frame,
      back,
      illustration,
      attackBadge,
      defenseBadge,
      manaBadge,
    }));
  }
  return sharedImagesPromise;
}

// Renders a card with the exact same baked-texture pipeline as the 3D match
// board (getCardFrontTexture/getCardBackTexture in cardTextures.js), as a
// plain <img> instead of a live Three.js scene. A deck-builder grid can have
// dozens of cards on screen at once, and each Card3D normally needs its own
// WebGL context to render standalone - browsers cap that around ~16
// concurrent contexts, so one per thumbnail breaks past a handful of cards.
// Baking to a canvas and reading it back as an image sidesteps that entirely
// while looking identical to the board.
export default function Card2D({ card, onClick, className = "", size, faceDown = false }) {
  const widthPx = size === "small" ? WIDTH_PX.small : WIDTH_PX.default;
  const heightPx = widthPx * CARD_H;
  const [src, setSrc] = useState(null);

  useEffect(() => {
    let cancelled = false;
    loadSharedImages().then((images) => {
      if (cancelled) return;
      const texture = faceDown ? getCardBackTexture(images) : getCardFrontTexture(card, images);
      setSrc(texture.image.toDataURL());
    });
    return () => {
      cancelled = true;
    };
  }, [card, faceDown]);

  return (
    <div
      className={`flex-shrink-0 overflow-hidden rounded-lg ${className}`}
      style={{ width: widthPx, height: heightPx }}
      onClick={onClick}
    >
      {src && (
        <img src={src} alt={card.name} draggable={false} className="h-full w-full object-contain" />
      )}
    </div>
  );
}
