import { useEffect, useState } from "react";
import { Megaphone } from "lucide-react";
import { api } from "../../api/client";

const POLL_INTERVAL_MS = 60_000;
const ROTATE_INTERVAL_MS = 6_000;

// Static banner for the admin announcements
export default function AnnouncementBanner({ token }) {
  const [announcements, setAnnouncements] = useState([]);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    function refresh() {
      api
        .listActiveAnnouncements(token)
        .then((data) => {
          if (!cancelled) setAnnouncements(data || []);
        })
        .catch(() => {});
    }

    refresh();
    const timer = setInterval(refresh, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [token]);

  useEffect(() => {
    if (announcements.length <= 1) return;
    const timer = setInterval(() => {
      setIndex((i) => (i + 1) % announcements.length);
    }, ROTATE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [announcements.length]);

  if (announcements.length === 0) return null;

  const safeIndex = index % announcements.length;
  const current = announcements[safeIndex];

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-1.5 rounded-2xl border border-indigo-400/30 bg-indigo-950/70 px-4 py-2.5 text-center text-xs text-indigo-100 shadow-lg shadow-black/30 backdrop-blur-md">
      <div key={current.id} className="flex items-start gap-2 [animation:announcement-fade-in_0.3s_ease-out]">
        <Megaphone className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-indigo-300" />
        <p className="text-left">
          <span className="font-semibold text-indigo-200">{current.author_username}</span>
          <span className="mx-1 text-white/40">—</span>
          <span className="text-white/90">{current.content}</span>
        </p>
      </div>

      {announcements.length > 1 && (
        <div className="flex items-center gap-1">
          {announcements.map((a, i) => (
            <span
              key={a.id}
              className={`h-1.5 w-1.5 rounded-full transition ${
                i === safeIndex ? "bg-indigo-300" : "bg-white/20"
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
