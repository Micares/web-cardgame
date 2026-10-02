import { useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Eye, EyeOff, LoaderCircle } from "lucide-react";
import { api } from "../../api/client";
import ParallaxBackground from "../../components/shared/ParallaxBackground";
import GameLogo3D from "../../components/auth/GameLogo3D";

const MIN_PASSWORD_LEN = 6;

export default function ResetPasswordPage({ token, onDone, onRequestNewLink }) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState("");
  const [done, setDone] = useState(false);

  const error = useMemo(() => {
    if (password && password.length < MIN_PASSWORD_LEN) {
      return `${MIN_PASSWORD_LEN} caractères minimum`;
    }
    if (confirmPassword && password !== confirmPassword) {
      return "Les mots de passe ne correspondent pas";
    }
    return "";
  }, [password, confirmPassword]);

  const canSubmit = password.length >= MIN_PASSWORD_LEN && password === confirmPassword;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!canSubmit || !token) return;
    setServerError("");
    setBusy(true);
    try {
      await api.resetPassword(token, password);
      setDone(true);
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

      <div className="relative z-10 flex min-h-screen w-full items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-white/10 bg-white/[0.06] p-8 shadow-2xl shadow-black/60 backdrop-blur-xl sm:p-10">
          <div className="mb-6 flex flex-col items-center text-center">
            <GameLogo3D size={56} className="mb-2" />
            <h1 className="bg-gradient-to-r from-indigo-300 via-white to-indigo-300 bg-clip-text text-2xl font-bold tracking-tight text-transparent">
              Nouveau mot de passe
            </h1>
          </div>

          {!token ? (
            <div className="flex items-center gap-2 rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
              <AlertCircle size={16} className="flex-shrink-0" />
              <span>Lien invalide.</span>
            </div>
          ) : done ? (
            <div className="flex flex-col items-center gap-4 text-center">
              <div className="flex items-center gap-2 rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300">
                <CheckCircle2 size={16} className="flex-shrink-0" />
                <span>Mot de passe mis à jour.</span>
              </div>
              <button
                type="button"
                onClick={onDone}
                className="w-full appearance-none rounded-lg bg-indigo-500 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-400"
              >
                Se connecter
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div>
                <label htmlFor="password" className="mb-1 block text-xs font-medium text-white/70">
                  Nouveau mot de passe
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 pr-10 text-sm text-white placeholder-white/30 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30"
                    placeholder="••••••••"
                    autoComplete="new-password"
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
              </div>

              <div>
                <label htmlFor="confirmPassword" className="mb-1 block text-xs font-medium text-white/70">
                  Confirmer le mot de passe
                </label>
                <input
                  id="confirmPassword"
                  type={showPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder-white/30 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30"
                  placeholder="••••••••"
                  autoComplete="new-password"
                />
              </div>

              {error && <p className="text-xs text-red-400">{error}</p>}

              {serverError && (
                <div className="flex items-center gap-2 rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
                  <AlertCircle size={16} className="flex-shrink-0" />
                  <span>{serverError}</span>
                  {onRequestNewLink && (
                    <button
                      type="button"
                      onClick={onRequestNewLink}
                      className="ml-auto appearance-none whitespace-nowrap font-medium underline hover:text-red-200"
                    >
                      Nouveau lien
                    </button>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={busy || !canSubmit}
                className="flex w-full appearance-none items-center justify-center gap-2 rounded-lg bg-indigo-500 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy && <LoaderCircle size={16} className="animate-spin" />}
                {busy ? "Mise à jour..." : "Réinitialiser"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
