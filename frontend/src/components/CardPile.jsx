export default function CardPile({ label, count }) {
  // Small stack of cards with a count and label. Used for the deck, graveyard piles and soon the exile pile. The actual cards are not rendered, just a back-of-card placeholder.
  return (
    <div className="card-pile">
      <div className="card-pile-stack">
        <div className="game-card game-card--small game-card--back game-card--pile" />
        <span className="card-pile-count">{count}</span>
      </div>
      <p className="card-pile-label">{label}</p>
    </div>
  );
}
