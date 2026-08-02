import Battlefield from "./Battlefield";
import Hand from "./Hand";
import CardPile from "./CardPile";
import PlayerBar from "./PlayerBar";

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
      compact={isOpponent}
    />
  );

  const piles = (
    <div className="flex items-center justify-center gap-5">
      <CardPile label="Cimetière" count={player.Graveyard?.length ?? 0} />
      <Hand cards={player.Hand ?? []} hidden={isOpponent} draggable={canPlayCards} />
      <CardPile label="Pioche" count={player.Deck?.length ?? 0} />
    </div>
  );

  const bar = (
    <PlayerBar name={name} life={player.Life} mana={player.Mana} isTurnPlayer={isTurnPlayer} />
  );

  return (
    <div
      className={`flex flex-col gap-2.5 rounded-2xl border border-white/10 p-3 backdrop-blur-sm ${
        isOpponent ? "bg-rose-950/10" : "bg-white/5"
      }`}
    >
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
