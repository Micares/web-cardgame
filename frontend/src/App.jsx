import { useState } from "react";
import AuthPage from "./pages/AuthPage";
import HomePage from "./pages/HomePage";
import DeckBuilderPage from "./pages/DeckBuilderPage";
import RoomPage from "./pages/RoomPage";
import GamePage from "./pages/GamePage";
import AdminPage from "./pages/AdminPage";
import "./App.css";

function App() {
  const [token, setToken] = useState(() => localStorage.getItem("token"));
  const [user, setUser] = useState(() => {
    const raw = localStorage.getItem("user");
    return raw ? JSON.parse(raw) : null;
  });
  const [page, setPage] = useState("home");
  const [gameId, setGameId] = useState(null);
  const [joinGameId, setJoinGameId] = useState(null);

  function handleAuth(newToken, newUser) {
    localStorage.setItem("token", newToken);
    localStorage.setItem("user", JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
  }

  function handleLogout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setToken(null);
    setUser(null);
    setPage("home");
  }

  if (!token || !user) {
    return <AuthPage onAuth={handleAuth} />;
  }

  if (page === "deckbuilder") {
    return <DeckBuilderPage token={token} onBack={() => setPage("home")} />;
  }

  if (page === "admin") {
    if (user.role !== "admin") {
      setPage("home");
      return null;
    }
    return <AdminPage token={token} onBack={() => setPage("home")} />;
  }

  if (page === "room") {
    return (
      <RoomPage
        token={token}
        user={user}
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
  }

  if (page === "game") {
    return (
      <GamePage
        token={token}
        user={user}
        gameId={gameId}
        onExit={() => {
          setGameId(null);
          setPage("home");
        }}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <HomePage
      user={user}
      onLogout={handleLogout}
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
    />
  );
}

export default App;
