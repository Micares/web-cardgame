// Reusable visual card: name on top, illustration area in the middle (empty
// for now), attack (red, bottom-left corner) and defense (blue, bottom-right
// corner). Used anywhere cards are shown: deck builder, shop, in-game board/hand.
export default function Card({
  card,
  draggable = false,
  onDragStart,
  onDragEnd,
  quantity,
  size,
  className = "",
  onClick,
  faceDown = false,
  selected = false,
}) {
  const classes = [
    "game-card",
    size === "small" ? "game-card--small" : "",
    faceDown ? "game-card--back" : "",
    selected ? "game-card--selected" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  if (faceDown) {
    return <div className={classes} />;
  }

  return (
    <div
      className={classes}
      draggable={draggable}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onClick={onClick}
    >
      <p className="game-card-name">{card.name}</p>
      <div className="game-card-art" />
      <div className="game-card-corner-attack">{card.attack}</div>
      <div className="game-card-corner-defense">{card.defense}</div>
      {quantity != null && <span className="game-card-quantity">×{quantity}</span>}
    </div>
  );
}
