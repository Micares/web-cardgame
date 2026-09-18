import { useEffect, useState } from "react";
import { api, setAuthExpiredHandler } from "./api/client";
import AuthPage from "./pages/AuthPage";
import HomePage from "./pages/HomePage";
import DeckBuilderPage from "./pages/DeckBuilderPage";
import RoomPage from "./pages/RoomPage";
import GamePage from "./pages/GamePage";
import AdminPage from "./pages/AdminPage";
import MatchmakingPage from "./pages/MatchmakingPage";

function tokenExpiryMs(token) {
  try {
    const { exp } = JSON.parse(atob(token.split(".")[1]));
    return typeof exp === "number" ? exp * 1000 : null;
  } catch {
    return null;
  }
}

function App() {
  const [token, setToken] = useState(() => localStorage.getItem("token"));
  const [user, setUser] = useState(() => {
    const raw = localStorage.getItem("user");
    return raw ? JSON.parse(raw) : null;
  });
  const [page, setPage] = useState("home");
  const [gameId, setGameId] = useState(null);
  const [joinGameId, setJoinGameId] = useState(null);
  const [matchmakingMode, setMatchmakingMode] = useState(null);
  const [checkingActiveGame, setCheckingActiveGame] = useState(true);

  function handleLogout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setToken(null);
    setUser(null);
    setPage("home");
  }

  useEffect(() => {
    setAuthExpiredHandler(handleLogout);
    if (!token) return;
    const expiry = tokenExpiryMs(token);
    if (expiry === null) return;
    const timer = setTimeout(handleLogout, Math.max(0, expiry - Date.now()));
    return () => clearTimeout(timer);
  }, [token]);

  useEffect(() => {
    if (!token || !user) return;
    let cancelled = false;
    api
      .getActiveGame(token)
      .then((activeGame) => {
        if (!cancelled && activeGame) {
          setGameId(activeGame.id);
          setPage("game");
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setCheckingActiveGame(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, user]);

  function handleAuth(newToken, newUser) {
    localStorage.setItem("token", newToken);
    localStorage.setItem("user", JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
  }

  function handleUpdateUser(updatedUser) {
    localStorage.setItem("user", JSON.stringify(updatedUser));
    setUser(updatedUser);
  }

  if (!token || !user) {
    return <AuthPage onAuth={handleAuth} />;
  }

  if (checkingActiveGame) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-neutral-950 text-white">
        <p className="text-sm text-white/60">Chargement…</p>
      </div>
    );
  }

  let pageContent;

  if (page === "deckbuilder") {
    pageContent = (<DeckBuilderPage token={token} user={user} onLogout={handleLogout} onUpdateUser={handleUpdateUser} onBack={() => setPage("home")}/>);
  } else if (page === "admin") {
    if (user.role !== "admin") {
      setPage("home");
      return null;
    }
    pageContent = (<AdminPage token={token} user={user} onLogout={handleLogout} onUpdateUser={handleUpdateUser} onBack={() => setPage("home")}/>);
  } else if (page === "room") {
    pageContent = (
      <RoomPage
        token={token}
        user={user}
        onLogout={handleLogout}
        onUpdateUser={handleUpdateUser}
        joinGameId={joinGameId}
        onStart={(id) => {
          setGameId(id);
          setPage("game");
        }}
        onExit={() => {
          setJoinGameId(null);
          setPage("home");
        }}
      />
    );
  } else if (page === "matchmaking") {
    pageContent = (
      <MatchmakingPage
        token={token}
        user={user}
        onLogout={handleLogout}
        onUpdateUser={handleUpdateUser}
        mode={matchmakingMode}
        onMatchFound={(id) => {
          setMatchmakingMode(null);
          setGameId(id);
          setPage("game");
        }}
        onCancel={() => {
          setMatchmakingMode(null);
          setPage("home");
        }}
        onOpenDeckBuilder={() => {
          setMatchmakingMode(null);
          setPage("deckbuilder");
        }}
      />
    );
  } else if (page === "game") {
    pageContent = (
      <GamePage
        token={token}
        user={user}
        gameId={gameId}
        onExit={() => {
          setGameId(null);
          setPage("home");
        }}
        onLogout={handleLogout}
        onUpdateUser={handleUpdateUser}
      />
    );
  } else {
    pageContent = (
      <HomePage
        user={user}
        token={token}
        onLogout={handleLogout}
        onUpdateUser={handleUpdateUser}
        onOpenDeckBuilder={() => setPage("deckbuilder")}
        onOpenAdmin={user.role === "admin" ? () => setPage("admin") : undefined}
        onCreateRoom={() => {
          setJoinGameId(null);
          setPage("room");
        }}
        onJoinRoom={(id) => {
          setJoinGameId(id);
          setPage("room");
        }}
        onStartMatchmaking={(mode) => {
          setMatchmakingMode(mode);
          setPage("matchmaking");
        }}
      />
    );
  }

  return pageContent;
}

export default App;
