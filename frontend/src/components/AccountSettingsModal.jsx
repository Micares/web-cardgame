import { useRef, useState } from "react";
import { AlertCircle, Camera, CheckCircle2, X } from "lucide-react";
import { api } from "../api/client";

// Account settings: avatar, username/email, and password
export default function AccountSettingsModal({ token, user, onClose, onUpdateUser }) {
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarError, setAvatarError] = useState("");
  const avatarInputRef = useRef(null);

  const [username, setUsername] = useState(user.username);
  const [email, setEmail] = useState(user.email);
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileSaved, setProfileSaved] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordSaved, setPasswordSaved] = useState(false);

  async function handleAvatarChange(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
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

  async function handleProfileSubmit(e) {
    e.preventDefault();
    setProfileError("");
    setProfileSaved(false);
    setProfileBusy(true);
    try {
      const updated = await api.updateProfile(token, username.trim(), email.trim());
      onUpdateUser?.(updated);
      setProfileSaved(true);
    } catch (err) {
      setProfileError(err.message);
    } finally {
      setProfileBusy(false);
    }
  }

  async function handlePasswordSubmit(e) {
    e.preventDefault();
    setPasswordError("");
    setPasswordSaved(false);
    if (newPassword.length < 6) {
      setPasswordError("6 caractères minimum");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError("Les mots de passe ne correspondent pas");
      return;
    }
    setPasswordBusy(true);
    try {
      await api.changePassword(token, currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      setPasswordSaved(true);
    } catch (err) {
      setPasswordError(err.message);
    } finally {
      setPasswordBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[85vh] w-full max-w-md flex-col gap-6 overflow-y-auto rounded-2xl border border-white/10 bg-neutral-900/95 p-6 shadow-2xl shadow-black/60"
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

        <h2 className="text-lg font-semibold text-white">Paramètres du profil</h2>

        <div className="flex items-center gap-3">
          <div className="flex h-16 w-16 flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-indigo-400 to-indigo-600 text-lg font-bold text-white">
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

        <form onSubmit={handleProfileSubmit} className="flex flex-col gap-3 border-t border-white/10 pt-4">
          <label className="flex flex-col gap-1 text-xs text-white/50">
            Nom d'utilisateur
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="rounded-md border border-white/10 bg-white/5 px-2.5 py-1.5 text-sm text-white outline-none transition focus:border-indigo-400"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-white/50">
            Email
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="rounded-md border border-white/10 bg-white/5 px-2.5 py-1.5 text-sm text-white outline-none transition focus:border-indigo-400"
            />
          </label>
          {profileError && (
            <p className="flex items-center gap-1.5 text-xs text-red-300">
              <AlertCircle className="h-3.5 w-3.5 flex-shrink-0" />
              {profileError}
            </p>
          )}
          {profileSaved && !profileError && (
            <p className="flex items-center gap-1.5 text-xs text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5 flex-shrink-0" />
              Profil mis à jour.
            </p>
          )}
          <button
            type="submit"
            disabled={profileBusy}
            className="self-start appearance-none rounded-lg bg-indigo-500 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-400 disabled:opacity-50"
          >
            {profileBusy ? "Enregistrement…" : "Enregistrer"}
          </button>
        </form>

        <form onSubmit={handlePasswordSubmit} className="flex flex-col gap-3 border-t border-white/10 pt-4">
          <p className="text-xs font-medium text-white/70">Changer le mot de passe</p>
          <label className="flex flex-col gap-1 text-xs text-white/50">
            Mot de passe actuel
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoComplete="current-password"
              className="rounded-md border border-white/10 bg-white/5 px-2.5 py-1.5 text-sm text-white outline-none transition focus:border-indigo-400"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-white/50">
            Nouveau mot de passe
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
              className="rounded-md border border-white/10 bg-white/5 px-2.5 py-1.5 text-sm text-white outline-none transition focus:border-indigo-400"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-white/50">
            Confirmer le nouveau mot de passe
            <input
              type="password"
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
              autoComplete="new-password"
              className="rounded-md border border-white/10 bg-white/5 px-2.5 py-1.5 text-sm text-white outline-none transition focus:border-indigo-400"
            />
          </label>
          {passwordError && (
            <p className="flex items-center gap-1.5 text-xs text-red-300">
              <AlertCircle className="h-3.5 w-3.5 flex-shrink-0" />
              {passwordError}
            </p>
          )}
          {passwordSaved && !passwordError && (
            <p className="flex items-center gap-1.5 text-xs text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5 flex-shrink-0" />
              Mot de passe mis à jour.
            </p>
          )}
          <button
            type="submit"
            disabled={passwordBusy}
            className="self-start appearance-none rounded-lg border border-white/10 bg-white/5 px-4 py-1.5 text-xs font-semibold text-white/80 transition hover:border-indigo-400 hover:text-white disabled:opacity-50"
          >
            {passwordBusy ? "Mise à jour…" : "Changer le mot de passe"}
          </button>
        </form>
      </div>
    </div>
  );
}
