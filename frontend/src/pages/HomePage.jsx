import { useState } from "react";
import Drawer from "../components/Drawer";

export default function HomePage({ user, onLogout, onOpenDeckBuilder, onCreateRoom, onJoinRoom }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [joinId, setJoinId] = useState("");

  function handleJoin(e) {
    e.preventDefault();
    if (!joinId.trim()) return;
    onJoinRoom(joinId.trim());
  }

  return (
    <div className="home-page">
      <header className="home-header">
        <h1>Web Cardgame</h1>
        <button
          type="button"
          className="menu-button"
          aria-label="Ouvrir le menu"
          onClick={() => setDrawerOpen(true)}
        >
          <span />
          <span />
          <span />
        </button>
      </header>

      <main className="home-content">
        <h2>Bienvenue, {user.username}</h2>

        <div className="play-card">
          <h3>Jouer</h3>
          <button type="button" className="primary-button" onClick={onCreateRoom}>
            Créer une partie
          </button>
          <div className="play-card-divider">ou</div>
          <form className="join-form" onSubmit={handleJoin}>
            <input
              placeholder="ID de la partie"
              value={joinId}
              onChange={(e) => setJoinId(e.target.value)}
            />
            <button type="submit">Rejoindre</button>
          </form>
        </div>

        <section className="home-actions">
          <button type="button" className="primary-button" onClick={onOpenDeckBuilder}>
            Deck Builder
          </button>
        </section>
      </main>

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        user={user}
        onLogout={onLogout}
      />
    </div>
  );
}
