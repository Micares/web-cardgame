import { useCallback, useEffect, useState } from "react";
import { Check, Trophy, UserPlus, Users, X } from "lucide-react";
import { api } from "../../api/client";

// Player profile popup: avatar, username, ELO, and a friend action button
// reflecting the caller's relationship with that player. Opened from an
// opponent's plate during a game.
export default function ProfileModal({ token, userId, currentUserId, onClose }) {
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setError("");
    api
      .getUserProfile(token, userId)
      .then(setProfile)
      .catch((err) => setError(err.message));
  }, [token, userId]);

  useEffect(() => {
    load();
  }, [load]);

  async function act(fn) {
    setBusy(true);
    setError("");
    try {
      await fn();
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const isSelf = userId === currentUserId;

  return (
    <div
      className="absolute inset-0 z-50 flex items-center justify-center bg-neutral-950/80 p-6 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative flex w-full max-w-xs flex-col items-center gap-4 rounded-2xl border border-white/10 bg-neutral-900/95 p-6 text-center shadow-2xl shadow-black/60"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer"
          className="absolute right-3 top-3 flex h-8 w-8 appearance-none items-center justify-center rounded-full border border-white/10 text-white/60 transition hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        {!profile && !error && <p className="text-sm text-white/50">Chargement…</p>}
        {error && <p className="text-sm text-red-300">{error}</p>}

        {profile && (
          <>
            <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border-2 border-white/20 bg-gradient-to-br from-indigo-500 to-indigo-700">
              {profile.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={profile.username}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-2xl font-bold text-white">
                  {profile.username?.[0]?.toUpperCase() ?? "?"}
                </span>
              )}
            </div>

            <div>
              <p className="text-base font-semibold text-white">{profile.username}</p>
              <p className="mt-0.5 flex items-center justify-center gap-1.5 text-sm text-amber-300">
                <Trophy className="h-3.5 w-3.5" />
                {profile.elo} ELO
              </p>
            </div>

            {!isSelf && (
              <FriendAction
                friendship={profile.friendship}
                busy={busy}
                onAdd={() => act(() => api.sendFriendRequest(token, profile.username))}
                onAccept={() => act(() => api.acceptFriendRequest(token, userId))}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}

function FriendAction({ friendship, busy, onAdd, onAccept }) {
  if (friendship === "friends") {
    return (
      <span className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm font-medium text-white/60">
        <Users className="h-4 w-4" />
        Déjà ami
      </span>
    );
  }
  if (friendship === "request_sent") {
    return (
      <span className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm font-medium text-white/60">
        Demande envoyée
      </span>
    );
  }
  if (friendship === "request_received") {
    return (
      <button
        type="button"
        onClick={onAccept}
        disabled={busy}
        className="flex appearance-none items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
      >
        <Check className="h-4 w-4" />
        Accepter la demande
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onAdd}
      disabled={busy}
      className="flex appearance-none items-center gap-1.5 rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-400 disabled:opacity-50"
    >
      <UserPlus className="h-4 w-4" />
      Ajouter en ami
    </button>
  );
}
