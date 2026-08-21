import { useState } from "react";
import Drawer from "../components/Drawer";
import ParallaxBackground from "../components/ParallaxBackground";
import GuildPoster from "../components/GuildPoster";
import GameLogo3D from "../components/GameLogo3D";
import { Layers, Megaphone, ShieldCheck, Swords } from "lucide-react";

export default function HomePage({ user, onLogout, onOpenDeckBuilder, onOpenAdmin, onCreateRoom, onJoinRoom }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [joinId, setJoinId] = useState("");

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
        <h2 className="mb-6 text-sm font-semibold uppercase tracking-widest text-amber-300/70">
          Tableau de guilde
        </h2>

        <section className="mb-10 flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-amber-500/25 bg-amber-950/10 px-6 py-10 text-center">
          <Megaphone className="h-8 w-8 text-amber-300/60" />
          <p className="font-semibold text-amber-100/80">Aucune annonce pour le moment</p>
          <p className="max-w-sm text-sm text-white/50">
            Les annonces de la guilde (événements, changements, actualités) apparaîtront ici.
          </p>
          <span className="mt-1 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/40">
            Bientôt disponible
          </span>
        </section>

        <div className="grid gap-10 pt-2 sm:grid-cols-2">
          <GuildPoster
            title="Jouer une partie"
            description="Crée ta propre table ou rejoins une partie déjà ouverte avec son identifiant."
            icon={Swords}
            accent="indigo"
            rotate="left"
          >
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

      <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)} user={user} onLogout={onLogout} />
    </div>
  );
}
