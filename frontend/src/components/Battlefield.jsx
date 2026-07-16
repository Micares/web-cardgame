import { useState } from "react";
import Card from "./Card";

// The "terrain" row where played cards live. For the local player it's also
// the drop target for cards dragged out of the hand, and — during the combat
// phase — a click-to-select surface for declaring attackers.
export default function Battlefield({
  cards = [],
  isDropTarget = false,
  onDropCard,
  selectable = false,
  selectedIds = [],
  onToggleCard,
}) {
  const [dragActive, setDragActive] = useState(false);

  const classes = [
    "battlefield",
    isDropTarget ? "battlefield--drop-target" : "",
    dragActive ? "battlefield--drag-active" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      className={classes}
      onDragOver={
        isDropTarget
          ? (e) => {
              e.preventDefault();
              setDragActive(true);
            }
          : undefined
      }
      onDragLeave={isDropTarget ? () => setDragActive(false) : undefined}
      onDrop={
        isDropTarget
          ? (e) => {
              e.preventDefault();
              setDragActive(false);
              const cardId = e.dataTransfer.getData("text/card-id");
              if (cardId) onDropCard?.(Number(cardId));
            }
          : undefined
      }
    >
      {(cards ?? []).map((card) => (
        <Card
          key={card.id}
          card={card}
          selected={selectable && selectedIds.includes(card.id)}
          onClick={selectable ? () => onToggleCard?.(card.id) : undefined}
          className={selectable ? "game-card--selectable" : ""}
        />
      ))}
    </div>
  );
}
