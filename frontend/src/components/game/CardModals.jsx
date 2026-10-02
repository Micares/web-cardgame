import { X } from "lucide-react";
import Card2D from "../shared/Card2D";

// Full-screen backdrop showing one card large enough to actually read its
// text — opened by clicking any visible Card3D on the board/in hand.
export function CardZoomModal({ card, onClose }) {
  if (!card) return null;
  const hidden = !!card.hidden;
  const keywords = card.keywords ?? [];
  return (
    <div
      className="absolute inset-0 z-40 flex items-center justify-center bg-neutral-950/80 p-6 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-full flex-col items-center gap-3"
        onClick={(e) => e.stopPropagation()}
      >
        <Card2D card={card} size="large" className="shadow-2xl" faceDown={hidden} />
        {hidden && (
          <p className="w-80 text-center text-sm text-white/60">
            Carte cachée — cette carte a la discrétion et n'a pas encore été révélée.
          </p>
        )}
        {!hidden && keywords.length > 0 && (
          <div className="w-80 rounded-xl border border-white/10 bg-neutral-900/95 p-3 shadow-xl">
            <ul className="space-y-1.5">
              {keywords.map((k) => (
                <li key={k.id ?? k.name} className="text-sm leading-snug">
                  <span className="font-semibold capitalize text-white">{k.name}</span>
                  {k.description && <span className="text-white/70"> — {k.description}</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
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
