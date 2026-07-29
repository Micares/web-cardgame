export default function PlayerBar({ name, life, mana, isTurnPlayer }) {
  // Player info bar at the top of the board. Shows name, life and mana, and highlights if it's the player's turn.
  return (
    <div className={`player-bar ${isTurnPlayer ? "player-bar--active" : ""}`}>
      <div className="player-bar-profile">
        <div className="player-bar-avatar">{name?.[0]?.toUpperCase() ?? "?"}</div>
        <span className="player-bar-name">{name ?? "Joueur"}</span>
      </div>
      <div className="player-bar-life">
        <span className="player-bar-life-icon" aria-hidden="true">
          ♥
        </span>
        {life}
      </div>
      <div className="player-bar-mana">
        <span className="player-bar-mana-icon" aria-hidden="true">
          ◆
        </span>
        {mana}
      </div>
    </div>
  );
}
