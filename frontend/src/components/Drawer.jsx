import { useState } from "react";
// Side drawer for user profile, settings and logout. Can be toggled open/closed.

export default function Drawer({ open, onClose, user, onLogout }) {
  const [darkMode, setDarkMode] = useState(false);
  const [showProfile, setShowProfile] = useState(false);

  return (
    <>
      <div className={`drawer-overlay ${open ? "open" : ""}`} onClick={onClose} />
      <aside className={`drawer ${open ? "open" : ""}`}>
        <div className="drawer-user">
          <div className="drawer-avatar">{user.username?.[0]?.toUpperCase()}</div>
          <div>
            <p className="drawer-username">{user.username}</p>
            <p className="drawer-email">{user.email}</p>
          </div>
        </div>

        <nav className="drawer-nav">
          <button
            type="button"
            className="drawer-button"
            onClick={() => setShowProfile((v) => !v)}
          >
            Paramètres du profil
          </button>
          {showProfile && (
            <div className="profile-panel">
              <label>
                Nom d'utilisateur
                <input value={user.username} readOnly />
              </label>
              <label>
                Email
                <input value={user.email} readOnly />
              </label>
            </div>
          )}

          <div className="drawer-row">
            <span>Mode sombre</span>
            <label className="switch">
              <input
                type="checkbox"
                checked={darkMode}
                onChange={() => setDarkMode((v) => !v)}
              />
              <span className="switch-slider" />
            </label>
          </div>

          <button type="button" className="drawer-button drawer-logout" onClick={onLogout}>
            Se déconnecter
          </button>
        </nav>
      </aside>
    </>
  );
}
