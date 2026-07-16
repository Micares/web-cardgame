import Battlefield from "./Battlefield";
import Hand from "./Hand";
import CardPile from "./CardPile";
import PlayerBar from "./PlayerBar";

// One player's "plateau": a battlefield, a hand, a draw pile ("pioche") and a
// graveyard ("cimetière"), plus a bar with the player's profile/life/mana.
// The opponent gets the exact same shape, except their hand is rendered face
// down and their battlefield isn't a drop target or attack-selectable.
export default function Board({
  player,
  name,
  isOpponent = false,
  isTurnPlayer = false,
  canPlayCards = false,
  combatSelectable = false,
  selectedAttackers = [],
  onToggleAttacker,
  onPlayCard,
}) {
  const battlefield = (
    <Battlefield
      cards={player.Board ?? []}
      isDropTarget={!isOpponent && canPlayCards}
      onDropCard={onPlayCard}
      selectable={!isOpponent && combatSelectable}
      selectedIds={selectedAttackers}
      onToggleCard={onToggleAttacker}
    />
  );

  const piles = (
    <div className="board-piles-row">
      <CardPile label="Cimetière" count={player.Graveyard?.length ?? 0} />
      <Hand cards={player.Hand ?? []} hidden={isOpponent} draggable={canPlayCards} />
      <CardPile label="Pioche" count={player.Deck?.length ?? 0} />
    </div>
  );

  const bar = (
    <PlayerBar name={name} life={player.Life} mana={player.Mana} isTurnPlayer={isTurnPlayer} />
  );

  return (
    <div className={`board ${isOpponent ? "board--opponent" : "board--me"}`}>
      {isOpponent ? (
        <>
          {bar}
          {piles}
          {battlefield}
        </>
      ) : (
        <>
          {battlefield}
          {piles}
          {bar}
        </>
      )}
    </div>
  );
}
