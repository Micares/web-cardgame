import { useEffect, useLayoutEffect, useState } from "react";
import { api, setAuthExpiredHandler } from "./api/client";
import AuthPage from "./pages/auth/AuthPage";
import HomePage from "./pages/lobby/HomePage";
import DeckBuilderPage from "./pages/lobby/DeckBuilderPage";
import RoomPage from "./pages/lobby/RoomPage";
import GamePage from "./pages/game/GamePage";
import AdminPage from "./pages/lobby/AdminPage";
import MatchmakingPage from "./pages/lobby/MatchmakingPage";
import ForgotPasswordPage from "./pages/auth/ForgotPasswordPage";
import ResetPasswordPage from "./pages/auth/ResetPasswordPage";
import VerifyEmailPage from "./pages/auth/VerifyEmailPage";
import LegalPage from "./pages/legal/LegalPage";
import GuidePage from "./pages/lobby/GuidePage";
import { LEGAL_PATHS } from "./pages/legal/legalPaths";

function initialPreAuthRoute() {
  const path = window.location.pathname;
  const params = new URLSearchParams(window.location.search);
  const token = params.get("token");
  if (path === "/reset-password" && token) return { page: "reset-password", token };
  if (path === "/verify-email" && token) return { page: "verify-email", token };
  if (LEGAL_PATHS[path]) return { page: "legal", doc: LEGAL_PATHS[path], token: null };
  return { page: "home", token: null };
}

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
  const [preAuthRoute] = useState(initialPreAuthRoute);
  const [page, setPage] = useState(preAuthRoute.page);
  const [gameId, setGameId] = useState(null);
  const [joinCode, setJoinCode] = useState(null);
  const [matchmakingMode, setMatchmakingMode] = useState(null);
  const [adminTab, setAdminTab] = useState("cards");
  const [checkingActiveGame, setCheckingActiveGame] = useState(true);

  function handleLogout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setToken(null);
    setUser(null);
    setPage("home");
  }

  // Pages are swapped in place (no router), so the previous page's scroll
  // position would carry over and shift the new one. Reset it before paint.
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [page]);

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


  if (page === "legal") {
    return (
      <LegalPage
        doc={preAuthRoute.doc}
        onBack={() => {
          window.history.replaceState(null, "", "/");
          setPage("home");
        }}
      />
    );
  }
  if (page === "reset-password") {
    return <ResetPasswordPage token={preAuthRoute.token} onDone={() => setPage("home")} />;
  }
  if (page === "verify-email") {
    return <VerifyEmailPage token={preAuthRoute.token} onDone={() => setPage("home")} />;
  }
  if (page === "forgot-password") {
    return <ForgotPasswordPage onBack={() => setPage("home")} />;
  }

  if (!token || !user) {
    return <AuthPage onAuth={handleAuth} onForgotPassword={() => setPage("forgot-password")} />;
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
  } else if (page === "guide") {
    pageContent = (<GuidePage token={token} user={user} onLogout={handleLogout} onUpdateUser={handleUpdateUser} onBack={() => setPage("home")}/>);
  } else if (page === "admin") {
    if (user.role !== "admin") {
      setPage("home");
      return null;
    }
    pageContent = (<AdminPage token={token} user={user} onLogout={handleLogout} onUpdateUser={handleUpdateUser} initialTab={adminTab} onOpenBotDecks={() => setPage("botdecks")} onBack={() => setPage("home")}/>);
  } else if (page === "botdecks") {
    if (user.role !== "admin") {
      setPage("home");
      return null;
    }
    pageContent = (<DeckBuilderPage botMode token={token} user={user} onLogout={handleLogout} onUpdateUser={handleUpdateUser} onBack={() => setPage("admin")}/>);
  } else if (page === "room") {
    pageContent = (
      <RoomPage
        token={token}
        user={user}
        onLogout={handleLogout}
        onUpdateUser={handleUpdateUser}
        joinCode={joinCode}
        onStart={(id) => {
          setGameId(id);
          setPage("game");
        }}
        onExit={() => {
          setJoinCode(null);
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
        onOpenGuide={() => setPage("guide")}
        onOpenAdmin={
          user.role === "admin"
            ? (tab) => {
                setAdminTab(tab);
                setPage("admin");
              }
            : undefined
        }
        onCreateRoom={() => {
          setJoinCode(null);
          setPage("room");
        }}
        onJoinRoom={(code) => {
          setJoinCode(code);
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
