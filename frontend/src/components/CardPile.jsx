// Face-down stack used for both the draw pile ("pioche") and the graveyard
// ("cimetière"). Purely a count indicator — nobody can see individual cards
// in either pile.
export default function CardPile({ label, count }) {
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
