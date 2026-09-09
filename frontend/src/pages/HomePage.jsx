import { useState } from "react";
import Drawer from "../components/Drawer";
import ParallaxBackground from "../components/ParallaxBackground";
import GuildPoster from "../components/GuildPoster";
import GameLogo3D from "../components/GameLogo3D";
import { ArrowLeft, Layers, ShieldCheck, Swords, Users } from "lucide-react";

export default function HomePage({
  user,
  token,
  onLogout,
  onUpdateUser,
  onOpenDeckBuilder,
  onOpenAdmin,
  onCreateRoom,
  onJoinRoom,
  onStartMatchmaking,
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [joinId, setJoinId] = useState("");
  const [playMode, setPlayMode] = useState(null); // null | "private" | "matchmaking"

  function handleJoin(e) {
    e.preventDefault();
    if (!joinId.trim()) return;
    onJoinRoom(joinId.trim());
  }

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-neutral-950 text-white">
      <ParallaxBackground opacity={0.6} tint="#d9a066" parallaxStrength={0.4} />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,transparent_0%,rgba(12,9,7,0.55)_60%,rgba(8,6,5,0.92)_100%)]" />

      <header className="sticky top-0 z-20 border-b border-white/10 bg-neutral-950/70 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <GameLogo3D size={36} />
            <div>
              <h1 className="bg-gradient-to-r from-indigo-300 via-white to-indigo-300 bg-clip-text text-lg font-bold tracking-tight text-transparent">
                Work: The Assembly
              </h1>
              <p className="text-xs text-white/50">Bienvenue, {user.username}</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Ouvrir le menu"
            onClick={() => setDrawerOpen(true)}
            className="flex h-10 w-10 appearance-none flex-col items-center justify-center gap-[5px] rounded-lg border border-white/10 bg-white/5 transition hover:border-indigo-400"
          >
            <span className="block h-0.5 w-5 bg-white/70" />
            <span className="block h-0.5 w-5 bg-white/70" />
            <span className="block h-0.5 w-5 bg-white/70" />
          </button>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-5xl px-4 py-8 sm:py-10">
        <div className="grid gap-10 pt-2 sm:grid-cols-2">
          <GuildPoster
            title="Jouer une partie"
            description="Affronte tes amis dans une partie privée ou lance-toi en matchmaking."
            icon={Swords}
            accent="indigo"
            rotate="left"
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
                    placeholder="ID de la partie"
                    value={joinId}
                    onChange={(e) => setJoinId(e.target.value)}
                    className="w-full min-w-0 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder-white/30 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30"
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
            icon={Layers}
            accent="amber"
            rotate="right"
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
              description="Crée ou modifie les cartes du catalogue."
              icon={ShieldCheck}
              accent="rose"
              rotate="left"
            >
              <button
                type="button"
                onClick={onOpenAdmin}
                className="w-full appearance-none rounded-lg bg-rose-500 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-400"
              >
                Gérer les cartes
              </button>
            </GuildPoster>
          )}
        </div>
      </main>

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        user={user}
        token={token}
        onLogout={onLogout}
        onUpdateUser={onUpdateUser}
      />
    </div>
  );
}
