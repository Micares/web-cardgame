import { useEffect, useState } from "react";
import cardFrontImg from "../assets/CardFront.webp";
import cardBackImg from "../assets/CardBack.webp";
import placeholderIllustration from "../assets/GoblinTest.webp";
import attackBadgeImg from "../assets/Attaque.webp";
import defenseBadgeImg from "../assets/Defense.webp";
import manaBadgeImg from "../assets/Mana.webp";
import { getCardFrontTexture, getCardBackTexture } from "./blueprint/cardTextures";
import { CARD_H } from "./game3d/layout";

const WIDTH_PX = { default: 160, small: 96, large: 320 };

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
const dataUrlCache = new WeakMap();

function encodedSrc(texture) {
  let url = dataUrlCache.get(texture);
  if (!url) {
    url = texture.image.toDataURL();
    dataUrlCache.set(texture, url);
  }
  return url;
}

export default function Card2D({ card, onClick, className = "", size, faceDown = false }) {
  const widthPx = WIDTH_PX[size] ?? WIDTH_PX.default;
  const heightPx = widthPx * CARD_H;
  const [src, setSrc] = useState(null);

  useEffect(() => {
    let cancelled = false;
    loadSharedImages().then((images) => {
      if (cancelled) return;
      const texture = faceDown ? getCardBackTexture(images) : getCardFrontTexture(card, images);
      setSrc(encodedSrc(texture));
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
