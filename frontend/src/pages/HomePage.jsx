import { useState } from "react";
import Drawer from "../components/Drawer";

export default function HomePage({ user, onLogout, onOpenDeckBuilder }) {
  const [drawerOpen, setDrawerOpen] = useState(false);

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
        <section className="home-actions">
          <button type="button" className="primary-button" onClick={onOpenDeckBuilder}>
            Deck Builder
          </button>
        </section>
        <p className="home-hint">Les parties arrivent bientôt ici.</p>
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
