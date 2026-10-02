import { useState } from "react";
import { AlertCircle, ArrowLeft, CheckCircle2, LoaderCircle } from "lucide-react";
import { api } from "../../api/client";
import ParallaxBackground from "../../components/shared/ParallaxBackground";
import GameLogo3D from "../../components/auth/GameLogo3D";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPasswordPage({ onBack }) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState("");
  const [sent, setSent] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!EMAIL_RE.test(email)) {
      setServerError("Adresse email invalide");
      return;
    }
    setServerError("");
    setBusy(true);
    try {
      await api.forgotPassword(email);
      setSent(true);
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
              Mot de passe oublié
            </h1>
            <p className="mt-1 text-sm text-white/50">
              Entre ton email, on t'envoie un lien pour le réinitialiser.
            </p>
          </div>

          {sent ? (
            <div className="flex flex-col items-center gap-4 text-center">
              <div className="flex items-center gap-2 rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300">
                <CheckCircle2 size={16} className="flex-shrink-0" />
                <span>Si un compte existe avec cette adresse, un email a été envoyé.</span>
              </div>
              <button
                type="button"
                onClick={onBack}
                className="flex appearance-none items-center gap-1.5 text-sm font-medium text-white/60 transition hover:text-white"
              >
                <ArrowLeft size={16} />
                Retour à la connexion
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div>
                <label htmlFor="email" className="mb-1 block text-xs font-medium text-white/70">
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder-white/30 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30"
                  placeholder="toi@example.com"
                  autoComplete="email"
                />
              </div>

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
                {busy ? "Envoi..." : "Envoyer le lien"}
              </button>

              <button
                type="button"
                onClick={onBack}
                className="flex w-full appearance-none items-center justify-center gap-1.5 text-sm font-medium text-white/60 transition hover:text-white"
              >
                <ArrowLeft size={16} />
                Retour à la connexion
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
