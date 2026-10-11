import { useState } from "react";
import { ArrowLeft, Settings } from "lucide-react";
import Drawer from "../drawer/Drawer";

export default function FloatingHeader({
  title,
  onBack,
  backLabel = "Retour",
  user,
  token,
  onLogout,
  onUpdateUser,
  onLeaveGame,
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <>
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-center px-16 pt-5 sm:px-20">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label={backLabel}
            title={backLabel}
            className="pointer-events-auto absolute left-4 flex h-11 w-11 flex-shrink-0 appearance-none items-center justify-center rounded-full border border-white/10 bg-white/5 text-white/80 backdrop-blur-md transition hover:border-indigo-400 hover:text-white"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
        )}
        <h1 className="truncate bg-gradient-to-r from-indigo-300 via-white to-indigo-300 bg-clip-text text-center text-xl font-bold tracking-tight text-transparent drop-shadow-[0_2px_12px_rgba(0,0,0,0.7)] sm:text-2xl">
          {title}
        </h1>
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Ouvrir le menu"
          className="pointer-events-auto absolute right-4 flex h-11 w-11 flex-shrink-0 appearance-none items-center justify-center rounded-full border border-white/10 bg-white/5 text-white/80 backdrop-blur-md transition hover:border-indigo-400 hover:text-white"
        >
          <Settings className="h-5 w-5" />
        </button>
      </div>

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        user={user}
        token={token}
        onLogout={onLogout}
        onUpdateUser={onUpdateUser}
        onLeaveGame={onLeaveGame}
      />
    </>
  );
}
