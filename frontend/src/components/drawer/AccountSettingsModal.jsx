import { useRef, useState } from "react";
import { AlertCircle, Camera, CheckCircle2, Download, Trash2, X } from "lucide-react";
import { api } from "../../api/client";

// Account settings: avatar, username/email, and password
export default function AccountSettingsModal({ token, user, onClose, onUpdateUser, onAccountDeleted }) {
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

  const [dataBusy, setDataBusy] = useState(false);
  const [dataError, setDataError] = useState("");
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  async function handleExport() {
    setDataError("");
    setDataBusy(true);
    try {
      const data = await api.exportMyData(token);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "mes-donnees.json";
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setDataError(err.message);
    } finally {
      setDataBusy(false);
    }
  }

  async function handleDeleteAccount(e) {
    e.preventDefault();
    setDeleteError("");
    setDeleteBusy(true);
    try {
      await api.deleteAccount(token, deletePassword);
      onAccountDeleted?.();
    } catch (err) {
      setDeleteError(err.message);
      setDeleteBusy(false);
    }
  }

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

        <div className="flex flex-col gap-3 border-t border-white/10 pt-4">
          <p className="text-xs font-medium text-white/70">Mes données</p>
          <button
            type="button"
            onClick={handleExport}
            disabled={dataBusy}
            className="flex self-start appearance-none items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-4 py-1.5 text-xs font-semibold text-white/80 transition hover:border-indigo-400 hover:text-white disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            {dataBusy ? "Préparation…" : "Télécharger mes données"}
          </button>
          {dataError && <p className="text-xs text-red-300">{dataError}</p>}

          {!confirmingDelete ? (
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              className="flex self-start appearance-none items-center gap-1.5 rounded-lg border border-red-400/30 bg-red-500/10 px-4 py-1.5 text-xs font-semibold text-red-300 transition hover:border-red-400 hover:text-red-200"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Supprimer mon compte
            </button>
          ) : (
            <form
              onSubmit={handleDeleteAccount}
              className="flex flex-col gap-2 rounded-lg border border-red-400/30 bg-red-500/5 p-3"
            >
              <p className="text-xs text-red-200">
                Cette action est définitive : ton compte, tes decks, tes amis et tes messages seront effacés. Entre
                ton mot de passe pour confirmer.
              </p>
              <input
                type="password"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                autoComplete="current-password"
                placeholder="Mot de passe"
                className="rounded-md border border-white/10 bg-white/5 px-2.5 py-1.5 text-sm text-white outline-none transition focus:border-red-400"
              />
              {deleteError && (
                <p className="flex items-center gap-1.5 text-xs text-red-300">
                  <AlertCircle className="h-3.5 w-3.5 flex-shrink-0" />
                  {deleteError}
                </p>
              )}
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={deleteBusy || deletePassword.length === 0}
                  className="appearance-none rounded-lg bg-red-500 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-red-400 disabled:opacity-50"
                >
                  {deleteBusy ? "Suppression…" : "Supprimer définitivement"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmingDelete(false);
                    setDeletePassword("");
                    setDeleteError("");
                  }}
                  className="appearance-none rounded-lg border border-white/10 px-4 py-1.5 text-xs font-semibold text-white/70 transition hover:text-white"
                >
                  Annuler
                </button>
              </div>
            </form>
          )}
        </div>

        <nav className="flex flex-wrap gap-x-4 gap-y-1 border-t border-white/10 pt-4 text-[0.7rem] text-white/40">
          <a href="/legal" target="_blank" rel="noreferrer" className="transition hover:text-white">Mentions légales</a>
          <a href="/privacy" target="_blank" rel="noreferrer" className="transition hover:text-white">Confidentialité</a>
          <a href="/terms" target="_blank" rel="noreferrer" className="transition hover:text-white">Conditions</a>
        </nav>
      </div>
    </div>
  );
}
