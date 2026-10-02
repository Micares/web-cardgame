import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, LoaderCircle } from "lucide-react";
import { api } from "../../api/client";
import ParallaxBackground from "../../components/shared/ParallaxBackground";
import GameLogo3D from "../../components/auth/GameLogo3D";

export default function VerifyEmailPage({ token, onDone }) {
  const [status, setStatus] = useState(token ? "pending" : "invalid");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    api
      .verifyEmail(token)
      .then(() => {
        if (!cancelled) setStatus("success");
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.message);
        setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-neutral-950 text-white">
      <ParallaxBackground opacity={0.9} tint="#7c8fff" parallaxStrength={1} />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_0%,rgba(10,10,14,0.55)_55%,rgba(10,10,14,0.92)_100%)]" />

      <div className="relative z-10 flex min-h-screen w-full items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-white/10 bg-white/[0.06] p-8 text-center shadow-2xl shadow-black/60 backdrop-blur-xl sm:p-10">
          <GameLogo3D size={56} className="mx-auto mb-4" />

          {status === "pending" && (
            <div className="flex flex-col items-center gap-3">
              <LoaderCircle size={24} className="animate-spin text-white/60" />
              <p className="text-sm text-white/60">Vérification en cours…</p>
            </div>
          )}

          {status === "success" && (
            <div className="flex flex-col items-center gap-4">
              <div className="flex items-center gap-2 rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300">
                <CheckCircle2 size={16} className="flex-shrink-0" />
                <span>Email vérifié !</span>
              </div>
              <button
                type="button"
                onClick={onDone}
                className="w-full appearance-none rounded-lg bg-indigo-500 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-400"
              >
                Se connecter
              </button>
            </div>
          )}

          {(status === "error" || status === "invalid") && (
            <div className="flex flex-col items-center gap-4">
              <div className="flex items-center gap-2 rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
                <AlertCircle size={16} className="flex-shrink-0" />
                <span>{error || "Lien de vérification invalide."}</span>
              </div>
              <p className="text-xs text-white/50">
                Connecte-toi pour demander un nouvel email de vérification.
              </p>
              <button
                type="button"
                onClick={onDone}
                className="w-full appearance-none rounded-lg border border-white/10 bg-white/5 py-2.5 text-sm font-semibold text-white/80 transition hover:text-white"
              >
                Se connecter
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
