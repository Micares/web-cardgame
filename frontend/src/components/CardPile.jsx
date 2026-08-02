// Small stack of cards with a count and label. Used for the deck, graveyard piles and soon the exile pile. The actual cards are not rendered, just a back-of-card placeholder.
export default function CardPile({ label, count }) {
  return (
    <div className="flex flex-shrink-0 flex-col items-center gap-1.5">
      <div className="relative">
        <div className="game-card game-card--small game-card--back game-card--pile" />
        <span className="absolute -bottom-1.5 -right-2.5 rounded-full border border-neutral-950 bg-indigo-500 px-1.5 py-0.5 text-[0.65rem] font-bold leading-none text-white">
          {count}
        </span>
      </div>
      <p className="text-[0.68rem] text-white/50">{label}</p>
    </div>
  );
}
