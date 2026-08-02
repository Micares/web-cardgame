import { useState } from "react";
import { ChevronDownIcon, CloseIcon, LogoutIcon, MoonIcon, SettingsIcon } from "./icons";

// Side drawer for user profile, settings and logout. Can be toggled open/closed.
export default function Drawer({ open, onClose, user, onLogout }) {
  const [darkMode, setDarkMode] = useState(false);
  const [showProfile, setShowProfile] = useState(false);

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
          <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-400 to-indigo-600 text-sm font-bold text-white shadow-md shadow-indigo-900/40">
            {user.username?.[0]?.toUpperCase()}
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
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-4">
          <button
            type="button"
            onClick={() => setShowProfile((v) => !v)}
            className="flex w-full appearance-none items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-white/80 transition hover:bg-white/5 hover:text-white"
          >
            <SettingsIcon className="h-4 w-4 flex-shrink-0 text-white/50" />
            <span className="flex-1">Paramètres du profil</span>
            <ChevronDownIcon
              className={`h-4 w-4 flex-shrink-0 text-white/40 transition-transform duration-200 ${
                showProfile ? "rotate-180" : ""
              }`}
            />
          </button>

          {showProfile && (
            <div className="mb-1 flex flex-col gap-3 rounded-lg bg-white/5 px-3 py-3">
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

          <div className="flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium text-white/80">
            <span className="flex items-center gap-3">
              <MoonIcon className="h-4 w-4 flex-shrink-0 text-white/50" />
              Mode sombre
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={darkMode}
              onClick={() => setDarkMode((v) => !v)}
              className={`relative h-6 w-11 flex-shrink-0 appearance-none rounded-full transition-colors duration-200 ${
                darkMode ? "bg-indigo-500" : "bg-white/15"
              }`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                  darkMode ? "translate-x-[22px]" : "translate-x-0.5"
                }`}
              />
            </button>
          </div>
        </nav>

        <div className="border-t border-white/10 px-3 py-4">
          <button
            type="button"
            onClick={onLogout}
            className="flex w-full appearance-none items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-red-400 transition hover:bg-red-500/10"
          >
            <LogoutIcon className="h-4 w-4 flex-shrink-0" />
            Se déconnecter
          </button>
        </div>
      </aside>
    </>
  );
}
