import Card from "./Card";
// The player's hand of cards. Cards can be hidden (face-down) or draggable (for the local player).
export default function Hand({ cards = [], hidden = false, draggable = false, onDragStartCard }) {
  return (
    <div className="flex min-h-[140px] flex-1 flex-wrap items-end justify-center gap-2">
      {(cards ?? []).map((card, index) =>
        hidden ? (
          <Card key={`${card.id}-${index}`} card={card} size="small" faceDown />
        ) : (
          <Card
            key={`${card.id}-${index}`}
            card={card}
            draggable={draggable}
            className={draggable ? "" : "cursor-not-allowed opacity-60"}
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
