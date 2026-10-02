import { useEffect, useState } from "react";
import { FRAME_URLS, framesFromList } from "../blueprint/cardFrames";
import cardBackImg from "../../assets/cards/CardBack.webp";
import placeholderIllustration from "../../assets/cards/GoblinTest.webp";
import attackBadgeImg from "../../assets/cards/Attaque.webp";
import defenseBadgeImg from "../../assets/cards/Defense.webp";
import manaBadgeImg from "../../assets/cards/Mana.webp";
import { getCardFrontTexture, getCardBackTexture, loadIllustration } from "../blueprint/cardTextures";
import { CARD_H } from "../blueprint/layout";

const WIDTH_PX = { default: 160, small: 96, medium: 116, large: 320 };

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
      Promise.all(FRAME_URLS.map(loadImage)),
      loadImage(cardBackImg),
      loadImage(placeholderIllustration),
      loadImage(attackBadgeImg),
      loadImage(defenseBadgeImg),
      loadImage(manaBadgeImg),
    ]).then(([frames, back, illustration, attackBadge, defenseBadge, manaBadge]) => ({
      frames: framesFromList(frames),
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
    loadSharedImages().then(async (images) => {
      if (cancelled) return;
      let finalImages = images;
      if (!faceDown && card.illustration_url) {
        try {
          const illustration = await loadIllustration(card.illustration_url);
          if (cancelled) return;
          finalImages = { ...images, illustration };
        } catch {
          // if the illustration fails to load, just use the shared placeholder instead of failing the whole card render
        }
      }
      const texture = faceDown ? getCardBackTexture(finalImages) : getCardFrontTexture(card, finalImages);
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
