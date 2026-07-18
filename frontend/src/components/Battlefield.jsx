import { useState } from "react";
import Card from "./Card";

// The "terrain" row where played cards live. For the local player it's also
// the drop target for cards dragged out of the hand, and — during combat —
// a click-to-select surface for declaring attackers or assigning blockers.
// Selection/targeting is always keyed by instance_id (not id), since two
// creatures on the board can be copies of the same catalog card.
export default function Battlefield({
  cards = [],
  isDropTarget = false,
  onDropCard,
  selectable = false,
  selectedIds = [],
  onToggleCard,
  badges,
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
        <div key={card.instance_id} className="battlefield-slot">
          <Card
            card={card}
            selected={selectedIds.includes(card.instance_id)}
            onClick={selectable ? () => onToggleCard?.(card.instance_id) : undefined}
            className={selectable ? "game-card--selectable" : ""}
          />
          {badges?.[card.instance_id] && <span className="card-badge">{badges[card.instance_id]}</span>}
        </div>
      ))}
    </div>
  );
}
