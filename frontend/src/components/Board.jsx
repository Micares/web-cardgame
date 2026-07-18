import Battlefield from "./Battlefield";
import Hand from "./Hand";
import CardPile from "./CardPile";
import PlayerBar from "./PlayerBar";

// One player's "plateau": a battlefield, a hand, a draw pile ("pioche") and a
// graveyard ("cimetière"), plus a bar with the player's profile/life/mana.
// The opponent gets the exact same shape, except their hand is rendered face
// down and only their own player can drop cards onto their battlefield.
// battlefieldSelectable/selectedIds/onToggleCard/badges are caller-driven
// (not tied to isOpponent) because during combat the local player needs to
// click cards on the *opponent's* board too — to assign a blocker to one of
// their attackers.
export default function Board({
  player,
  name,
  isOpponent = false,
  isTurnPlayer = false,
  canPlayCards = false,
  onPlayCard,
  battlefieldSelectable = false,
  selectedIds = [],
  onToggleCard,
  badges,
}) {
  const battlefield = (
    <Battlefield
      cards={player.Board ?? []}
      isDropTarget={!isOpponent && canPlayCards}
      onDropCard={onPlayCard}
      selectable={battlefieldSelectable}
      selectedIds={selectedIds}
      onToggleCard={onToggleCard}
      badges={badges}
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
