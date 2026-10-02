import { ShieldCheck, Swords } from "lucide-react";
import Card2D from "../shared/Card2D";

// Illustration scenes for the home-page posters. Each one fills the 16:9 art
// area of a GuildPoster and reacts to the tile's `group` hover.

const BACK = { name: "Carte" };

// Duel: two cards crossed over a glowing orb, with a radial glow behind them.
export function DuelScene() {
  return (
    <div className="absolute inset-0 flex items-end justify-center">
      <div className="relative h-full w-full max-w-xs">
        <div className="absolute bottom-[-8%] left-[14%] origin-bottom transition-transform duration-500 ease-out [transform:rotate(-14deg)] group-hover:[transform:rotate(-8deg)_translateX(18px)_translateY(-6px)] motion-reduce:transition-none">
          <div className="animate-[poster-float_6s_ease-in-out_infinite] motion-reduce:animate-none">
            <Card2D card={BACK} faceDown size="medium" className="shadow-xl shadow-black/60" />
          </div>
        </div>
        <div className="absolute bottom-[-8%] right-[14%] origin-bottom transition-transform duration-500 ease-out [transform:rotate(14deg)] group-hover:[transform:rotate(8deg)_translateX(-18px)_translateY(-6px)] motion-reduce:transition-none">
          <div className="animate-[poster-float_6s_ease-in-out_infinite_-3s] motion-reduce:animate-none">
            <Card2D card={BACK} faceDown size="medium" className="shadow-xl shadow-black/60" />
          </div>
        </div>

        <div className="absolute left-1/2 top-[38%] -translate-x-1/2 -translate-y-1/2">
          <div
            aria-hidden="true"
            className="absolute inset-0 -m-6 rounded-full bg-indigo-400/40 opacity-40 blur-xl transition-opacity duration-500 group-hover:opacity-100"
          />
          <Swords className="relative h-12 w-12 text-indigo-100 drop-shadow-[0_0_14px_rgba(129,140,248,0.9)] transition-transform duration-500 group-hover:rotate-6 group-hover:scale-125" />
        </div>
      </div>
    </div>
  );
}


const FAN_SLOTS = 5;
function fanTransforms(index, count) {
  const mid = (count - 1) / 2;
  const offset = index - mid;
  const rest = `translateX(-50%) rotate(${offset * 2.5}deg) translateY(${Math.abs(offset) * 2}px)`;
  const fan = `translateX(-50%) translateX(${offset * 46}px) rotate(${offset * 13}deg) translateY(${
    Math.abs(offset) * 10
  }px)`;
  return { rest, fan };
}

// Deck: five cards fanned out. On hover they spread into a hand, each with its own rotation and offset.
export function DeckFanScene({ cards = [] }) {
  const slots = Array.from({ length: FAN_SLOTS }, (_, i) => cards[i] ?? null);

  return (
    <div className="absolute inset-0 flex items-end justify-center">
      <div
        aria-hidden="true"
        className="absolute bottom-2 left-1/2 h-16 w-48 -translate-x-1/2 rounded-full bg-amber-400/30 opacity-0 blur-2xl transition-opacity duration-700 group-hover:opacity-100"
      />
      <div className="relative h-full w-full">
        {slots.map((card, i) => {
          const { rest, fan } = fanTransforms(i, FAN_SLOTS);
          return (
            <div
              key={card ? `${card.id}-${i}` : `back-${i}`}
              style={{ "--rest": rest, "--fan": fan, zIndex: i }}
              className="absolute bottom-[-4%] left-1/2 origin-[50%_120%] transition-transform duration-500 ease-[cubic-bezier(.2,.8,.2,1)] [transform:var(--rest)] group-hover:[transform:var(--fan)] motion-reduce:transition-none"
            >
              <div
                style={{ animationDelay: `${i * 90}ms` }}
                className="animate-[poster-deal_.6s_cubic-bezier(.2,.8,.2,1)_both] motion-reduce:animate-none"
              >
                <div
                  style={{ animationDelay: `${-i * 1.1}s` }}
                  className="animate-[poster-float_6s_ease-in-out_infinite] motion-reduce:animate-none"
                >
                  <Card2D
                    card={card ?? BACK}
                    faceDown={!card}
                    size="medium"
                    className="shadow-xl shadow-black/60 ring-1 ring-white/10"
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Admin: a shield on a blueprint grid with pulsing rings.
export function ForgeScene() {
  return (
    <div className="absolute inset-0 flex items-center justify-center">
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-20 [background-image:linear-gradient(rgba(255,255,255,.25)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.25)_1px,transparent_1px)] [background-size:28px_28px]"
      />
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          aria-hidden="true"
          style={{ animationDelay: `${i * 1.2}s` }}
          className="absolute h-16 w-16 animate-[poster-ring_3.6s_ease-out_infinite] rounded-full border border-rose-300/60 motion-reduce:animate-none"
        />
      ))}
      <div className="relative flex h-20 w-20 items-center justify-center rounded-2xl border border-rose-300/30 bg-rose-500/15 shadow-[0_0_40px_rgba(244,63,94,0.35)] backdrop-blur transition-transform duration-500 group-hover:rotate-3 group-hover:scale-110">
        <ShieldCheck className="h-10 w-10 text-rose-100 drop-shadow-[0_0_12px_rgba(251,113,133,0.9)]" />
      </div>
    </div>
  );
}
