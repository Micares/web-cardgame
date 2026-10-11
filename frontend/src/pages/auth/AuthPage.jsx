import { useMemo, useState } from "react";
import { AlertCircle, Eye, EyeOff, LoaderCircle } from "lucide-react";
import { api } from "../../api/client";
import ParallaxBackground from "../../components/shared/ParallaxBackground";
import GameLogo3D from "../../components/auth/GameLogo3D";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LEN = 6;
const MIN_USERNAME_LEN = 3;

const DEV_QUICK_LOGINS = [
  { label: "Regular", email: "dev_regular@test.local" },
  { label: "Premium", email: "dev_premium@test.local" },
  { label: "Admin", email: "dev_admin@test.local" },
];
const DEV_QUICK_LOGIN_PASSWORD = "devpass123";

function FieldError({ children }) {
  if (!children) return null;
  return <p className="mt-1 text-xs text-red-400">{children}</p>;
}

export default function AuthPage({ onAuth, onForgotPassword }) {
  const [mode, setMode] = useState("login");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [isOver13, setIsOver13] = useState(false);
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
    (!isRegister || (username.trim().length >= MIN_USERNAME_LEN && acceptTerms && isOver13));

  function markTouched(field) {
    setTouched((t) => ({ ...t, [field]: true }));
  }

  function switchMode(next) {
    setMode(next);
    setServerError("");
    setTouched({});
  }

  async function handleQuickLogin(quickLoginEmail) {
    setServerError("");
    setBusy(true);
    try {
      const resp = await api.login(quickLoginEmail, DEV_QUICK_LOGIN_PASSWORD);
      onAuth(resp.token, resp.user);
    } catch (err) {
      setServerError(err.message);
    } finally {
      setBusy(false);
    }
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
        ? await api.register(username.trim(), email, password, acceptTerms, isOver13)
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
      <ParallaxBackground opacity={0.9} tint="#7c8fff" parallaxStrength={1} />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_0%,rgba(10,10,14,0.55)_55%,rgba(10,10,14,0.92)_100%)]" />

      <div className="relative z-10 flex min-h-screen w-full items-start justify-center px-4 pb-4 pt-[8vh]">
        <div className="w-full max-w-md rounded-2xl border border-white/10 bg-white/[0.06] p-8 shadow-2xl shadow-black/60 backdrop-blur-xl sm:p-10">
          <div className="mb-6 flex flex-col items-center text-center">
            <GameLogo3D size={56} className="mb-2" />
            <h1 className="bg-gradient-to-r from-indigo-300 via-white to-indigo-300 bg-clip-text text-2xl font-bold tracking-tight text-transparent">
              Work: The Assembly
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
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
              <FieldError>{touched.password && errors.password}</FieldError>
              {!isRegister && onForgotPassword && (
                <button
                  type="button"
                  onClick={onForgotPassword}
                  className="mt-1.5 appearance-none text-xs font-medium text-white/50 transition hover:text-white"
                >
                  Mot de passe oublié ?
                </button>
              )}
            </div>

            {isRegister && (
              <div className="space-y-2 text-xs text-white/60">
                <label className="flex cursor-pointer items-start gap-2">
                  <input
                    type="checkbox"
                    checked={isOver13}
                    onChange={(e) => setIsOver13(e.target.checked)}
                    className="mt-0.5 h-4 w-4 flex-shrink-0 accent-indigo-500"
                  />
                  <span>J'ai 13 ans ou plus</span>
                </label>
                <label className="flex cursor-pointer items-start gap-2">
                  <input
                    type="checkbox"
                    checked={acceptTerms}
                    onChange={(e) => setAcceptTerms(e.target.checked)}
                    className="mt-0.5 h-4 w-4 flex-shrink-0 accent-indigo-500"
                  />
                  <span>
                    J'accepte les{" "}
                    <a href="/terms" target="_blank" rel="noreferrer" className="underline hover:text-white">
                      conditions d'utilisation
                    </a>{" "}
                    et la{" "}
                    <a href="/privacy" target="_blank" rel="noreferrer" className="underline hover:text-white">
                      politique de confidentialité
                    </a>
                  </span>
                </label>
              </div>
            )}

            {serverError && (
              <div className="flex items-center gap-2 rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
                <AlertCircle size={16} className="flex-shrink-0" />
                <span>{serverError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="flex w-full appearance-none items-center justify-center gap-2 rounded-lg bg-indigo-500 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy && <LoaderCircle size={16} className="animate-spin" />}
              {busy
                ? isRegister
                  ? "Création du compte..."
                  : "Connexion..."
                : isRegister
                  ? "Créer un compte"
                  : "Se connecter"}
            </button>
          </form>

          <nav className="mt-6 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[0.7rem] text-white/40">
            <a href="/legal" className="transition hover:text-white">Mentions légales</a>
            <a href="/privacy" className="transition hover:text-white">Confidentialité</a>
            <a href="/terms" className="transition hover:text-white">Conditions</a>
          </nav>

          {import.meta.env.DEV && (
            <div className="mt-6 border-t border-white/10 pt-5">
              <p className="mb-2 text-center text-xs font-medium uppercase tracking-widest text-white/30">
                Connexion rapide (dev)
              </p>
              <div className="grid grid-cols-3 gap-2">
                {DEV_QUICK_LOGINS.map(({ label, email: quickLoginEmail }) => (
                  <button
                    key={quickLoginEmail}
                    type="button"
                    disabled={busy}
                    onClick={() => handleQuickLogin(quickLoginEmail)}
                    className="appearance-none rounded-lg border border-dashed border-white/20 bg-white/5 py-2 text-xs font-medium text-white/70 transition hover:border-indigo-400 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
