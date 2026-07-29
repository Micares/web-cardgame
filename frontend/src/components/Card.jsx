import cardFrontImg from "../assets/CardFront.webp";
import cardBackImg from "../assets/CardBack.webp";
// TODO [KAN-14]: swap for real per-card art (e.g. card.image_url) once each card has its own illustration
import placeholderIllustration from "../assets/GoblinTest.webp";

// Single card component. Can be face-down (back), small (hand) or large (board), and optionally draggable/selectable.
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
    return <div className={classes} style={{ backgroundImage: `url(${cardBackImg})` }} />;
  }

  return (
    <div
      className={classes}
      draggable={draggable}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onClick={onClick}
    >
      <div
        className="game-card-illustration"
        style={{ backgroundImage: `url(${placeholderIllustration})` }}
      />
      <div className="game-card-frame" style={{ backgroundImage: `url(${cardFrontImg})` }} />
      <p className="game-card-name">{card.name}</p>
      <span className="game-card-attack">{card.attack}</span>
      <span className="game-card-defense">{card.defense}</span>
      <span className="game-card-mana">{card.mana_cost}</span>
      {quantity != null && <span className="game-card-quantity">×{quantity}</span>}
    </div>
  );
}
