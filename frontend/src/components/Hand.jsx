import Card from "./Card";

// Row of hand cards. Opponent hands render as face-down backs (count only —
// the actual card data is ignored even though the server currently sends it,
// see GamePage's MVP-scope note) until they're played to the board.
export default function Hand({ cards = [], hidden = false, draggable = false, onDragStartCard }) {
  return (
    <div className="hand">
      {(cards ?? []).map((card, index) =>
        // Hand cards share catalog IDs across duplicate copies (no instance_id
        // is assigned until a card is played), so the index disambiguates keys.
        hidden ? (
          <Card key={`${card.id}-${index}`} card={card} size="small" faceDown />
        ) : (
          <Card
            key={`${card.id}-${index}`}
            card={card}
            draggable={draggable}
            className={draggable ? "" : "game-card--locked"}
            onDragStart={(e) => {
              e.dataTransfer.setData("text/card-id", String(card.id));
              e.dataTransfer.effectAllowed = "move";
              onDragStartCard?.(card.id);
            }}
          />
        )
      )}
    </div>
  );
}
