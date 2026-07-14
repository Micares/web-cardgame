// Reusable visual card: name on top, illustration area in the middle (empty
// for now), attack (red, bottom-left corner) and defense (blue, bottom-right
// corner). Used anywhere cards are shown: deck builder, shop, in-game board/hand.
export default function Card({
  card,
  draggable = false,
  onDragStart,
  quantity,
  size,
  className = "",
  onClick,
}) {
  const classes = ["game-card", size === "small" ? "game-card--small" : "", className]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={classes} draggable={draggable} onDragStart={onDragStart} onClick={onClick}>
      <p className="game-card-name">{card.name}</p>
      <div className="game-card-art" />
      <div className="game-card-corner-attack">{card.attack}</div>
      <div className="game-card-corner-defense">{card.defense}</div>
      {quantity != null && <span className="game-card-quantity">×{quantity}</span>}
    </div>
  );
}
