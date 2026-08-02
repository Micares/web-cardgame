import { useState } from "react";
import Card from "./Card";

export default function Battlefield({
  cards = [],
  isDropTarget = false,
  onDropCard,
  selectable = false,
  selectedIds = [],
  onToggleCard,
  badges,
  compact = false,
}) {
  const [dragActive, setDragActive] = useState(false);

  const borderClass = dragActive
    ? "border-indigo-400 bg-indigo-500/10"
    : isDropTarget
      ? "border-indigo-400/25"
      : "border-transparent";

  return (
    <div
      className={`flex flex-wrap items-center justify-center gap-3 rounded-xl border border-dashed p-2 transition-colors duration-150 ${
        compact ? "min-h-[108px]" : "min-h-[148px]"
      } ${borderClass}`}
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
        <div key={card.instance_id} className="flex flex-col items-center gap-1">
          <Card
            card={card}
            selected={selectedIds.includes(card.instance_id)}
            onClick={selectable ? () => onToggleCard?.(card.instance_id) : undefined}
            className={selectable ? "cursor-pointer" : ""}
          />
          {badges?.[card.instance_id] && (
            <span className="max-w-[140px] truncate rounded-full border border-indigo-400/40 bg-indigo-500/15 px-2 py-0.5 text-[0.68rem] text-indigo-100">
              {badges[card.instance_id]}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
