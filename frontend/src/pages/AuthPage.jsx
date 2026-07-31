import { useMemo, useState } from "react";
import { api } from "../api/client";
import AuthCardsBackground from "../components/AuthCardsBackground";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LEN = 6;
const MIN_USERNAME_LEN = 3;

function FieldError({ children }) {
  if (!children) return null;
  return <p className="mt-1 text-xs text-red-400">{children}</p>;
}

// Icons render as direct children of a <button> elsewhere in this file. A
// Chromium quirk in this environment silently drops an explicit CSS width on
// an <svg> that's a direct button child (height still applies fine) — so the
// size lives on a wrapping <span> instead, and the svg just fills it.
function EyeIcon({ open }) {
  return (
    <span className="flex h-5 w-5">
      {open ? (
        <svg viewBox="0 0 24 24" fill="none" className="h-full w-full">
          <path
            d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8M9.3 5.4A9.9 9.9 0 0112 5c5 0 9 4 10 7-.4 1.1-1.2 2.4-2.3 3.6M6.2 6.9C4 8.3 2.4 10.4 2 12c.8 2.3 3 4.9 6 6.3"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" fill="none" className="h-full w-full">
          <path
            d="M2 12c1-3 5-7 10-7s9 4 10 7c-1 3-5 7-10 7s-9-4-10-7z"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      )}
    </span>
  );
}

function Spinner() {
  return (
    <span className="flex h-4 w-4">
      <svg className="h-full w-full animate-spin" viewBox="0 0 24 24" fill="none">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
        <path
          className="opacity-90"
          d="M22 12a10 10 0 00-10-10"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

export default function AuthPage({ onAuth }) {
  const [mode, setMode] = useState("login");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState({});
  const [serverError, setServerError] = useState("");
  const [busy, setBusy] = useState(false);

  const isRegister = mode === "register";

  const errors = useMemo(() => {
    const next = {};
    if (isRegister && username && username.trim().length < MIN_USERNAME_LEN) {
      next.username = `${MIN_USERNAME_LEN} caractères minimum`;
    }
    if (email && !EMAIL_RE.test(email)) {
      next.email = "Adresse email invalide";
    }
    if (password && password.length < MIN_PASSWORD_LEN) {
      next.password = `${MIN_PASSWORD_LEN} caractères minimum`;
    }
    return next;
  }, [isRegister, username, email, password]);

  const canSubmit =
    email.length > 0 &&
    password.length >= MIN_PASSWORD_LEN &&
    EMAIL_RE.test(email) &&
    (!isRegister || username.trim().length >= MIN_USERNAME_LEN);

  function markTouched(field) {
    setTouched((t) => ({ ...t, [field]: true }));
  }

  function switchMode(next) {
    setMode(next);
    setServerError("");
    setTouched({});
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setServerError("");

    if (!canSubmit) {
      setTouched({ username: true, email: true, password: true });
      return;
    }

    setBusy(true);
    try {
      const resp = isRegister
        ? await api.register(username.trim(), email, password)
        : await api.login(email, password);
      onAuth(resp.token, resp.user);
    } catch (err) {
      setServerError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-neutral-950 text-white">
      <AuthCardsBackground />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_0%,rgba(10,10,14,0.55)_55%,rgba(10,10,14,0.92)_100%)]" />

      <div className="relative z-10 flex min-h-screen w-full items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-white/10 bg-white/[0.06] p-8 shadow-2xl shadow-black/60 backdrop-blur-xl sm:p-10">
          <div className="mb-6 text-center">
            <h1 className="bg-gradient-to-r from-indigo-300 via-white to-indigo-300 bg-clip-text text-2xl font-bold tracking-tight text-transparent">
              Web Cardgame
            </h1>
            <p className="mt-1 text-sm text-white/50">
              {isRegister ? "Crée ton compte pour rejoindre la partie" : "Connecte-toi pour rejoindre la partie"}
            </p>
          </div>

          <div className="mb-6 grid grid-cols-2 gap-1 rounded-xl bg-white/5 p-1">
            <button
              type="button"
              onClick={() => switchMode("login")}
              className={`appearance-none rounded-lg py-2 text-sm font-medium transition ${
                mode === "login" ? "bg-indigo-500 text-white shadow" : "text-white/60 hover:text-white"
              }`}
            >
              Connexion
            </button>
            <button
              type="button"
              onClick={() => switchMode("register")}
              className={`appearance-none rounded-lg py-2 text-sm font-medium transition ${
                mode === "register" ? "bg-indigo-500 text-white shadow" : "text-white/60 hover:text-white"
              }`}
            >
              Inscription
            </button>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {isRegister && (
              <div>
                <label htmlFor="username" className="mb-1 block text-xs font-medium text-white/70">
                  Nom d'utilisateur
                </label>
                <input
                  id="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  onBlur={() => markTouched("username")}
                  className={`w-full rounded-lg border bg-white/5 px-3 py-2 text-sm text-white placeholder-white/30 outline-none transition focus:ring-2 ${
                    touched.username && errors.username
                      ? "border-red-400/60 focus:ring-red-400/30"
                      : "border-white/10 focus:border-indigo-400 focus:ring-indigo-400/30"
                  }`}
                  placeholder="ton_pseudo"
                  autoComplete="username"
                />
                <FieldError>{touched.username && errors.username}</FieldError>
              </div>
            )}

            <div>
              <label htmlFor="email" className="mb-1 block text-xs font-medium text-white/70">
                Email
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onBlur={() => markTouched("email")}
                className={`w-full rounded-lg border bg-white/5 px-3 py-2 text-sm text-white placeholder-white/30 outline-none transition focus:ring-2 ${
                  touched.email && errors.email
                    ? "border-red-400/60 focus:ring-red-400/30"
                    : "border-white/10 focus:border-indigo-400 focus:ring-indigo-400/30"
                }`}
                placeholder="toi@example.com"
                autoComplete="email"
              />
              <FieldError>{touched.email && errors.email}</FieldError>
            </div>

            <div>
              <label htmlFor="password" className="mb-1 block text-xs font-medium text-white/70">
                Mot de passe
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onBlur={() => markTouched("password")}
                  className={`w-full rounded-lg border bg-white/5 px-3 py-2 pr-10 text-sm text-white placeholder-white/30 outline-none transition focus:ring-2 ${
                    touched.password && errors.password
                      ? "border-red-400/60 focus:ring-red-400/30"
                      : "border-white/10 focus:border-indigo-400 focus:ring-indigo-400/30"
                  }`}
                  placeholder="••••••••"
                  autoComplete={isRegister ? "new-password" : "current-password"}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                  className="absolute inset-y-0 right-0 flex appearance-none items-center justify-center px-2.5 text-white/40 hover:text-white/80"
                >
                  <EyeIcon open={showPassword} />
                </button>
              </div>
              <FieldError>{touched.password && errors.password}</FieldError>
            </div>

            {serverError && (
              <div className="flex items-center gap-2 rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
                <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4 flex-shrink-0">
                  <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.6" />
                  <path d="M12 8v5M12 16h.01" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
                <span>{serverError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="flex w-full appearance-none items-center justify-center gap-2 rounded-lg bg-indigo-500 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy && <Spinner />}
              {busy
                ? isRegister
                  ? "Création du compte..."
                  : "Connexion..."
                : isRegister
                  ? "Créer un compte"
                  : "Se connecter"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
