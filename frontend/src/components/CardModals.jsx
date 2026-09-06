import { X } from "lucide-react";
import Card2D from "./Card2D";

// Full-screen backdrop showing one card large enough to actually read its
// text — opened by clicking any visible Card3D on the board/in hand.
export function CardZoomModal({ card, onClose }) {
  if (!card) return null;
  return (
    <div
      className="absolute inset-0 z-40 flex items-center justify-center bg-neutral-950/80 p-6 backdrop-blur-sm"
      onClick={onClose}
    >
      <div className="relative" onClick={(e) => e.stopPropagation()}>
        <Card2D card={card} size="large" className="shadow-2xl" />
      </div>
    </div>
  );
}

export function HandOverflowModal({ drawnCard, hand = [], onKeep, onDiscardDrawn }) {
  if (!drawnCard) return null;
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-neutral-950/85 p-6 backdrop-blur-sm">
      <div className="flex max-h-full w-full max-w-4xl flex-col gap-4 rounded-2xl border border-amber-400/30 bg-neutral-900/95 p-5">
        <div>
          <h2 className="text-sm font-semibold text-white">Main pleine (10 cartes)</h2>
          <p className="text-xs text-white/60">
            Vous avez pioché « {drawnCard.name} ». Choisissez une carte à sacrifier pour la
            garder, ou abandonnez la carte piochée.
          </p>
        </div>
        <div className="flex flex-wrap items-start gap-5 overflow-y-auto">
          <div className="flex flex-col items-center gap-2">
            <span className="text-[0.7rem] font-semibold uppercase tracking-wide text-amber-300">
              Carte piochée
            </span>
            <Card2D card={drawnCard} size="large" className="shadow-2xl" />
            <button
              type="button"
              onClick={onDiscardDrawn}
              className="appearance-none rounded-lg border border-red-400/40 bg-red-500/15 px-3 py-1.5 text-xs font-semibold text-red-200 transition hover:bg-red-500/30 hover:text-white"
            >
              Abandonner la carte piochée
            </button>
          </div>
          <div className="flex flex-1 flex-col gap-2">
            <span className="text-[0.7rem] font-semibold uppercase tracking-wide text-white/50">
              Votre main — cliquez la carte à sacrifier
            </span>
            <div className="flex flex-wrap gap-3">
              {hand.map((card, i) => (
                <Card2D
                  key={card.instance_id ?? `${card.id}-${i}`}
                  card={card}
                  onClick={() => onKeep(card.id)}
                  className="cursor-pointer transition hover:scale-105 hover:ring-2 hover:ring-red-400"
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Full-screen backdrop showing every card in a pile
export function CardListModal({ title, cards = [], onClose, onCardClick }) {
  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center bg-neutral-950/80 p-6 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-full w-full max-w-4xl flex-col rounded-2xl border border-white/10 bg-neutral-900/95 p-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-white">
            {title} — {cards.length} carte{cards.length > 1 ? "s" : ""}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="flex h-8 w-8 flex-shrink-0 appearance-none items-center justify-center rounded-full border border-white/10 text-white/70 transition hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex flex-wrap gap-3 overflow-y-auto">
          {cards.length === 0 && <p className="text-sm text-white/50">Vide.</p>}
          {cards.map((card, i) => (
            <Card2D
              key={card.instance_id ?? `${card.id}-${i}`}
              card={card}
              onClick={() => onCardClick?.(card)}
              className="cursor-pointer transition hover:scale-105"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
