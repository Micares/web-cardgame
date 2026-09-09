import { useEffect, useRef, useState } from "react";
import {
  Camera,
  Check,
  ChevronDown,
  Flag,
  LogOut,
  Music,
  Search,
  Settings,
  Trophy,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { api } from "../api/client";
import { useAudio } from "../audio/AudioProvider";
import ChatPanel from "./ChatPanel";

const SEARCH_DEBOUNCE_MS = 300;

// Side drawer for user profile, settings, friends and logout. Can be toggled open/closed.
export default function Drawer({ open, onClose, user, token, onLogout, onUpdateUser, onLeaveGame }) {
  const [showProfile, setShowProfile] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarError, setAvatarError] = useState("");
  const avatarInputRef = useRef(null);
  const [showSound, setShowSound] = useState(false);
  const [showFriends, setShowFriends] = useState(false);
  const { musicVolume, sfxVolume, muted, setMusicVolume, setSfxVolume, setMuted } = useAudio();
  const [friends, setFriends] = useState([]);
  const [requests, setRequests] = useState([]);
  const [friendsError, setFriendsError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [activeChatFriend, setActiveChatFriend] = useState(null);

  useEffect(() => {
    if (!open) {
      setActiveChatFriend(null);
      return;
    }
    refreshFriends();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refreshFriends is stable enough for this
  }, [open]);

  useEffect(() => {
    const query = searchQuery.trim();
    if (!query) {
      setSearchResults([]);
      return undefined;
    }
    const timer = setTimeout(() => {
      api
        .searchUsers(token, query)
        .then((data) => setSearchResults(data || []))
        .catch((err) => setFriendsError(err.message));
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchQuery, token]);

  function refreshFriends() {
    api
      .listFriends(token)
      .then((data) => setFriends(data || []))
      .catch((err) => setFriendsError(err.message));
    api
      .listFriendRequests(token)
      .then((data) => setRequests(data || []))
      .catch((err) => setFriendsError(err.message));
  }

  async function handleSendRequest(username) {
    setFriendsError("");
    try {
      await api.sendFriendRequest(token, username);
      setSearchQuery("");
      setSearchResults([]);
      refreshFriends();
    } catch (err) {
      setFriendsError(err.message);
    }
  }

  async function handleAccept(userId) {
    setFriendsError("");
    try {
      await api.acceptFriendRequest(token, userId);
      refreshFriends();
    } catch (err) {
      setFriendsError(err.message);
    }
  }

  async function handleRemove(userId) {
    setFriendsError("");
    try {
      await api.removeFriend(token, userId);
      if (activeChatFriend?.user_id === userId) setActiveChatFriend(null);
      refreshFriends();
    } catch (err) {
      setFriendsError(err.message);
    }
  }

  async function handleAvatarChange(e) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-picking the same file later
    if (!file) return;
    setAvatarError("");
    setAvatarUploading(true);
    try {
      const updated = await api.uploadAvatar(token, file);
      onUpdateUser?.(updated);
    } catch (err) {
      setAvatarError(err.message);
    } finally {
      setAvatarUploading(false);
    }
  }

  const incomingRequests = requests.filter((r) => r.direction === "incoming");
  const outgoingRequests = requests.filter((r) => r.direction === "outgoing");

  return (
    <>
      <div
        onClick={onClose}
        aria-hidden="true"
        className={`fixed inset-0 z-30 bg-black/60 backdrop-blur-sm transition-opacity duration-300 ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Menu utilisateur"
        className={`fixed right-0 top-0 z-40 flex h-full w-80 max-w-[85vw] flex-col border-l border-white/10 bg-neutral-950/95 shadow-2xl shadow-black/60 backdrop-blur-xl transition-transform duration-300 ease-out ${
          open ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex items-center gap-3 border-b border-white/10 px-5 py-5">
          <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-indigo-400 to-indigo-600 text-sm font-bold text-white shadow-md shadow-indigo-900/40">
            {user.avatar_url ? (
              <img src={user.avatar_url} alt={user.username} className="h-full w-full object-cover" />
            ) : (
              user.username?.[0]?.toUpperCase()
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">{user.username}</p>
            <p className="truncate text-xs text-white/50">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le menu"
            className="flex h-8 w-8 flex-shrink-0 appearance-none items-center justify-center rounded-lg text-white/50 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-4">
          <button
            type="button"
            onClick={() => setShowProfile((v) => !v)}
            className="flex w-full appearance-none items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-white/80 transition hover:bg-white/5 hover:text-white"
          >
            <Settings className="h-4 w-4 flex-shrink-0 text-white/50" />
            <span className="flex-1">Paramètres du profil</span>
            <ChevronDown
              className={`h-4 w-4 flex-shrink-0 text-white/40 transition-transform duration-200 ${
                showProfile ? "rotate-180" : ""
              }`}
            />
          </button>

          {showProfile && (
            <div className="mb-1 flex flex-col gap-3 rounded-lg bg-white/5 px-3 py-3">
              <div className="flex items-center gap-3">
                <div className="flex h-14 w-14 flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-indigo-400 to-indigo-600 text-base font-bold text-white">
                  {user.avatar_url ? (
                    <img src={user.avatar_url} alt={user.username} className="h-full w-full object-cover" />
                  ) : (
                    user.username?.[0]?.toUpperCase()
                  )}
                </div>
                <div className="flex flex-col items-start gap-1">
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    disabled={avatarUploading}
                    className="flex appearance-none items-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-white/80 transition hover:border-indigo-400 hover:text-white disabled:opacity-50"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    {avatarUploading ? "Envoi…" : "Changer la photo"}
                  </button>
                  {avatarError && <p className="text-[0.65rem] text-red-300">{avatarError}</p>}
                </div>
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarChange}
                  className="hidden"
                />
              </div>

              <p className="flex items-center gap-1.5 text-xs text-white/50">
                <Trophy className="h-3.5 w-3.5 text-amber-300" />
                ELO : <span className="font-semibold text-white/80">{user.elo ?? "—"}</span>
              </p>

              <label className="flex flex-col gap-1 text-xs text-white/50">
                Nom d'utilisateur
                <input
                  value={user.username}
                  readOnly
                  className="rounded-md border border-white/10 bg-white/5 px-2.5 py-1.5 text-sm text-white/80 outline-none"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs text-white/50">
                Email
                <input
                  value={user.email}
                  readOnly
                  className="rounded-md border border-white/10 bg-white/5 px-2.5 py-1.5 text-sm text-white/80 outline-none"
                />
              </label>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowSound((v) => !v)}
            className="flex w-full appearance-none items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-white/80 transition hover:bg-white/5 hover:text-white"
          >
            <Volume2 className="h-4 w-4 flex-shrink-0 text-white/50" />
            <span className="flex-1">Son</span>
            <ChevronDown
              className={`h-4 w-4 flex-shrink-0 text-white/40 transition-transform duration-200 ${
                showSound ? "rotate-180" : ""
              }`}
            />
          </button>

          {showSound && (
            <div className="mb-1 flex flex-col gap-4 rounded-lg bg-white/5 px-3 py-3">
              <button
                type="button"
                onClick={() => setMuted(!muted)}
                className="flex appearance-none items-center gap-2 self-start rounded-md border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-white/80 transition hover:border-indigo-400 hover:text-white"
              >
                {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                {muted ? "Réactiver le son" : "Couper le son"}
              </button>

              <label className={`flex flex-col gap-1.5 text-xs ${muted ? "opacity-40" : "text-white/60"}`}>
                <span className="flex items-center gap-1.5">
                  <Music className="h-3.5 w-3.5" />
                  Musique
                  <span className="ml-auto tabular-nums text-white/40">
                    {Math.round(musicVolume * 100)}%
                  </span>
                </span>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={musicVolume}
                  disabled={muted}
                  onChange={(e) => setMusicVolume(Number(e.target.value))}
                  className="w-full accent-indigo-400"
                />
              </label>

              <label className={`flex flex-col gap-1.5 text-xs ${muted ? "opacity-40" : "text-white/60"}`}>
                <span className="flex items-center gap-1.5">
                  <Volume2 className="h-3.5 w-3.5" />
                  Effets
                  <span className="ml-auto tabular-nums text-white/40">
                    {Math.round(sfxVolume * 100)}%
                  </span>
                </span>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={sfxVolume}
                  disabled={muted}
                  onChange={(e) => setSfxVolume(Number(e.target.value))}
                  className="w-full accent-indigo-400"
                />
              </label>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowFriends((v) => !v)}
            className="flex w-full appearance-none items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-white/80 transition hover:bg-white/5 hover:text-white"
          >
            <Users className="h-4 w-4 flex-shrink-0 text-white/50" />
            <span className="flex-1">Amis</span>
            {incomingRequests.length > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-indigo-500 px-1.5 text-[0.65rem] font-bold text-white">
                {incomingRequests.length}
              </span>
            )}
            <ChevronDown
              className={`h-4 w-4 flex-shrink-0 text-white/40 transition-transform duration-200 ${
                showFriends ? "rotate-180" : ""
              }`}
            />
          </button>

          {showFriends && (
            <div className="mb-1 flex flex-col gap-3 rounded-lg bg-white/5 px-3 py-3">
              {friendsError && <p className="text-xs text-red-300">{friendsError}</p>}

              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/40" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Chercher un joueur…"
                  className="w-full rounded-lg border border-white/10 bg-white/5 py-1.5 pl-8 pr-2.5 text-xs text-white placeholder-white/30 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30"
                />
              </div>
              {searchResults.length > 0 && (
                <ul className="flex flex-col gap-1">
                  {searchResults.map((u) => (
                    <li key={u.id} className="flex items-center justify-between gap-2 text-xs text-white/80">
                      <span className="min-w-0 flex-1 truncate">{u.username}</span>
                      <button
                        type="button"
                        onClick={() => handleSendRequest(u.username)}
                        className="flex flex-shrink-0 appearance-none items-center gap-1 rounded-md border border-white/10 bg-white/5 px-2 py-1 text-[0.65rem] font-medium text-white/80 transition hover:border-indigo-400 hover:text-white"
                      >
                        <UserPlus className="h-3 w-3" />
                        Ajouter
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {incomingRequests.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <p className="text-[0.65rem] font-semibold uppercase tracking-widest text-white/40">
                    Demandes reçues
                  </p>
                  {incomingRequests.map((req) => (
                    <div key={req.user_id} className="flex items-center justify-between gap-2 text-xs text-white/80">
                      <span className="min-w-0 flex-1 truncate">{req.username}</span>
                      <div className="flex flex-shrink-0 items-center gap-1">
                        <button
                          type="button"
                          aria-label="Accepter"
                          onClick={() => handleAccept(req.user_id)}
                          className="flex h-6 w-6 appearance-none items-center justify-center rounded-md border border-white/10 bg-white/5 text-emerald-400 transition hover:border-emerald-400"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Refuser"
                          onClick={() => handleRemove(req.user_id)}
                          className="flex h-6 w-6 appearance-none items-center justify-center rounded-md border border-white/10 bg-white/5 text-red-400 transition hover:border-red-400"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {outgoingRequests.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <p className="text-[0.65rem] font-semibold uppercase tracking-widest text-white/40">
                    Demandes envoyées
                  </p>
                  {outgoingRequests.map((req) => (
                    <div key={req.user_id} className="flex items-center justify-between gap-2 text-xs text-white/60">
                      <span className="min-w-0 flex-1 truncate">{req.username}</span>
                      <button
                        type="button"
                        onClick={() => handleRemove(req.user_id)}
                        className="flex-shrink-0 text-[0.65rem] font-medium text-white/50 transition hover:text-white"
                      >
                        Annuler
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-col gap-1">
                <p className="text-[0.65rem] font-semibold uppercase tracking-widest text-white/40">Mes amis</p>
                {friends.length === 0 && <p className="text-xs text-white/40">Aucun ami pour l'instant.</p>}
                {friends.map((friend) => (
                  <button
                    key={friend.user_id}
                    type="button"
                    onClick={() => setActiveChatFriend(friend)}
                    className={`flex w-full appearance-none items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs font-medium transition ${
                      activeChatFriend?.user_id === friend.user_id
                        ? "bg-indigo-500/20 text-white"
                        : "text-white/80 hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-400 to-indigo-600 text-[0.6rem] font-bold text-white">
                      {friend.username?.[0]?.toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{friend.username}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </nav>

        <div className="flex flex-col gap-1 border-t border-white/10 px-3 py-4">
          {onLeaveGame && (
            <button
              type="button"
              onClick={onLeaveGame}
              className="flex w-full appearance-none items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-amber-300 transition hover:bg-amber-500/10"
            >
              <Flag className="h-4 w-4 flex-shrink-0" />
              Quitter la partie
            </button>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="flex w-full appearance-none items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-red-400 transition hover:bg-red-500/10"
          >
            <LogOut className="h-4 w-4 flex-shrink-0" />
            Se déconnecter
          </button>
        </div>
      </aside>

      {activeChatFriend && (
        <ChatPanel
          token={token}
          currentUserId={user.id}
          friend={activeChatFriend}
          onClose={() => setActiveChatFriend(null)}
        />
      )}
    </>
  );
}
