import { useEffect, useState } from "react";
import { api } from "../../api/client";
import FloatingHeader from "../../components/lobby/FloatingHeader";
import ParallaxBackground from "../../components/shared/ParallaxBackground";
import GuildPoster from "../../components/lobby/GuildPoster";
import AnnouncementBanner from "../../components/lobby/AnnouncementBanner";
import { DeckFanScene, DuelScene, ForgeScene } from "../../components/lobby/PosterScenes";
 import { ArrowLeft, BookOpen, Layers, Megaphone, ShieldCheck, Swords, Users } from "lucide-react";

export default function HomePage({
  user,
  token,
  onLogout,
  onUpdateUser,
  onOpenDeckBuilder,
  onOpenGuide,
  onOpenAdmin,
  onCreateRoom,
  onJoinRoom,
  onStartMatchmaking,
}) {
  const [joinCode, setJoinCode] = useState("");
  const [playMode, setPlayMode] = useState(null); // null | "private" | "matchmaking"
  const [deckCards, setDeckCards] = useState([]);

  useEffect(() => {
    let cancelled = false;
    api
      .listDecks(token)
      .then((decks) => {
        const best = (decks || []).reduce(
          (acc, d) => (acc === null || d.card_count > acc.card_count ? d : acc),
          null
        );
        if (!best || best.card_count === 0) return null;
        return api.getDeck(token, best.id);
      })
      .then((deck) => {
        if (cancelled || !deck?.cards) return;
        setDeckCards(deck.cards.slice(0, 5).map((entry) => entry.card));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [token]);

  function handleJoin(e) {
    e.preventDefault();
    const code = joinCode.trim().toUpperCase();
    if (!code) return;
    onJoinRoom(code);
  }

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-neutral-950 text-white">
      <ParallaxBackground opacity={0.6} tint="#d9a066" parallaxStrength={0.4} />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,transparent_0%,rgba(12,9,7,0.55)_60%,rgba(8,6,5,0.92)_100%)]" />

      <FloatingHeader
        title="Work: The Assembly"
        user={user}
        token={token}
        onLogout={onLogout}
        onUpdateUser={onUpdateUser}
      />

      <main className="relative z-10 mx-auto max-w-5xl px-4 pb-8 pt-24 sm:pb-10 sm:pt-28">
        <div className="mb-8 flex justify-center sm:-mt-4">
          <AnnouncementBanner token={token} />
        </div>

        <div className="grid gap-8 sm:grid-cols-2">
          <GuildPoster
            title="Jouer une partie"
            description="Affronte tes amis dans une partie privée ou lance-toi en matchmaking."
            eyebrow="Arène"
            icon={Swords}
            accent="indigo"
            scene={<DuelScene />}
            badge={
              <button
                type="button"
                onClick={onOpenGuide}
                className="flex appearance-none items-center gap-1.5 rounded-full border border-indigo-300/40 bg-neutral-950/70 px-3 py-1 text-xs font-semibold text-indigo-100 shadow-lg backdrop-blur-sm transition hover:border-indigo-300 hover:bg-indigo-500/30"
              >
                <BookOpen className="h-3.5 w-3.5" />
                Comment jouer ?
              </button>
            }
          >
            {playMode === null && (
              <>
                <button
                  type="button"
                  onClick={() => setPlayMode("matchmaking")}
                  className="w-full appearance-none rounded-lg bg-indigo-500 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-400"
                >
                  Matchmaking
                </button>
                <button
                  type="button"
                  onClick={() => setPlayMode("private")}
                  className="w-full appearance-none rounded-lg border border-white/15 bg-white/5 py-2.5 text-sm font-semibold text-white transition hover:border-indigo-400"
                >
                  Partie privée
                </button>
              </>
            )}

            {playMode === "private" && (
              <>
                <button
                  type="button"
                  onClick={onCreateRoom}
                  className="w-full appearance-none rounded-lg bg-indigo-500 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-400"
                >
                  Créer une partie
                </button>
                <div className="flex items-center gap-2 text-xs text-white/30">
                  <span className="h-px flex-1 bg-white/10" />
                  ou
                  <span className="h-px flex-1 bg-white/10" />
                </div>
                <form onSubmit={handleJoin} className="flex gap-2">
                  <input
                    placeholder="Code de la partie"
                    value={joinCode}
                    maxLength={6}
                    autoComplete="off"
                    spellCheck={false}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    className="w-full min-w-0 rounded-lg font-mono tracking-widest border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder-white/30 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30"
                  />
                  <button
                    type="submit"
                    className="shrink-0 appearance-none rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-white transition hover:border-indigo-400"
                  >
                    Rejoindre
                  </button>
                </form>
                <button
                  type="button"
                  onClick={() => setPlayMode(null)}
                  className="flex items-center gap-1.5 self-start text-xs font-medium text-white/50 transition hover:text-white"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Retour
                </button>
              </>
            )}

            {playMode === "matchmaking" && (
              <>
                <button
                  type="button"
                  onClick={() => onStartMatchmaking("duel")}
                  className="flex w-full appearance-none items-center gap-3 rounded-lg bg-indigo-500 px-4 py-2.5 text-left text-white transition hover:bg-indigo-400"
                >
                  <Swords className="h-6 w-6 flex-shrink-0" />
                  <span>
                    <span className="block text-sm font-semibold">Duel</span>
                    <span className="block text-xs text-white/70">1v1 — adversaire de ton niveau</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onStartMatchmaking("assembly")}
                  className="flex w-full appearance-none items-center gap-3 rounded-lg bg-amber-500 px-4 py-2.5 text-left text-neutral-950 transition hover:bg-amber-400"
                >
                  <Users className="h-6 w-6 flex-shrink-0" />
                  <span>
                    <span className="block text-sm font-semibold">Assembly</span>
                    <span className="block text-xs text-neutral-900/70">4 joueurs — la mêlée complète</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setPlayMode(null)}
                  className="flex items-center gap-1.5 self-start text-xs font-medium text-white/50 transition hover:text-white"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Retour
                </button>
              </>
            )}
          </GuildPoster>

          <GuildPoster
            title="Gérer mon deck"
            description="Compose ton deck en piochant dans le catalogue de cartes disponibles."
            eyebrow="Atelier"
            icon={Layers}
            accent="amber"
            scene={<DeckFanScene cards={deckCards} />}
          >
            <button
              type="button"
              onClick={onOpenDeckBuilder}
              className="w-full appearance-none rounded-lg bg-amber-500 py-2.5 text-sm font-semibold text-neutral-950 transition hover:bg-amber-400"
            >
              Ouvrir le deck builder
            </button>
          </GuildPoster>

          {onOpenAdmin && (
            <GuildPoster
              title="Administration"
              description="Crée ou modifie les cartes du catalogue et publie des annonces."
              eyebrow="Console"
              icon={ShieldCheck}
              accent="rose"
              scene={<ForgeScene />}
            >
              <button
                type="button"
                onClick={() => onOpenAdmin("cards")}
                className="w-full appearance-none rounded-lg bg-rose-500 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-400"
              >
                Gérer les cartes
              </button>
              <button
                type="button"
                onClick={() => onOpenAdmin("announcements")}
                className="flex w-full appearance-none items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 py-2.5 text-sm font-semibold text-white transition hover:border-rose-400"
              >
                <Megaphone className="h-4 w-4" />
                Publier une annonce
              </button>
            </GuildPoster>
          )}
        </div>
      </main>
    </div>
  );
}
