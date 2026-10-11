import { useEffect, useRef, useState } from "react";
import { Send, X } from "lucide-react";
import { api } from "../../api/client";
import { connectToChat } from "../../api/socket";

// Small floating chat widget for a single friend conversation, docked next
// to the Drawer. History loads once via REST; new messages arrive live over
// a WebSocket connected to the current user's personal room (see
// backend/internal/websocket: PersonalRoomID / handleChatMessage).
export default function ChatPanel({ token, currentUserId, friend, onClose }) {
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [connected, setConnected] = useState(false);
  const listRef = useRef(null);
  const socketRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    api
      .listMessages(token, friend.user_id)
      .then((data) => {
        if (!cancelled) setMessages(data || []);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      });

    const socket = connectToChat(token);
    socketRef.current = socket;
    const unsubscribers = [
      socket.on("open", () => setConnected(true)),
      socket.on("close", () => setConnected(false)),
      socket.on("error", (_, err) => setError(err)),
      socket.on("chat_message", (message) => {
        const involvesFriend =
          (message.sender_id === friend.user_id && message.recipient_id === currentUserId) ||
          (message.sender_id === currentUserId && message.recipient_id === friend.user_id);
        if (!involvesFriend) return;
        setMessages((prev) => (prev.some((m) => m.id === message.id) ? prev : [...prev, message]));
      }),
    ];

    return () => {
      cancelled = true;
      unsubscribers.forEach((unsubscribe) => unsubscribe());
      socket.close();
    };
  }, [token, friend.user_id, currentUserId]);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages]);

  function handleSend(e) {
    e.preventDefault();
    const content = draft.trim();
    if (!content || !connected) return;
    setError("");
    socketRef.current.send("chat_message", { recipient_id: friend.user_id, content });
    setDraft("");
  }

  return (
    <aside
      role="dialog"
      aria-label={`Discussion avec ${friend.username}`}
      className="fixed bottom-0 right-80 z-40 flex h-[26rem] w-80 max-w-[85vw] flex-col overflow-hidden rounded-t-2xl border border-white/10 border-b-0 bg-neutral-950/95 shadow-2xl shadow-black/60 backdrop-blur-xl"
    >
      <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3">
        <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-400 to-indigo-600 text-xs font-bold text-white">
          {friend.username?.[0]?.toUpperCase()}
        </div>
        <p className="min-w-0 flex-1 truncate text-sm font-semibold text-white">{friend.username}</p>
        {!connected && <span className="flex-shrink-0 text-[0.65rem] text-white/40">Connexion…</span>}
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer la discussion"
          className="flex h-7 w-7 flex-shrink-0 appearance-none items-center justify-center rounded-lg text-white/50 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div ref={listRef} className="flex flex-1 flex-col gap-2 overflow-y-auto px-3 py-3">
        {messages.length === 0 && (
          <p className="mt-4 text-center text-xs text-white/40">Aucun message pour l'instant.</p>
        )}
        {messages.map((m) => {
          const mine = m.sender_id === currentUserId;
          return (
            <div
              key={m.id}
              className={`max-w-[85%] rounded-2xl px-3 py-1.5 text-sm ${
                mine
                  ? "self-end rounded-br-sm bg-indigo-500 text-white"
                  : "self-start rounded-bl-sm bg-white/10 text-white/90"
              }`}
            >
              {m.content}
            </div>
          );
        })}
      </div>

      {error && <p className="px-3 pb-1 text-xs text-red-300">{error}</p>}

      <form onSubmit={handleSend} className="flex items-center gap-2 border-t border-white/10 p-2.5">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={connected ? "Écrire un message…" : "Connexion…"}
          disabled={!connected}
          className="w-full min-w-0 flex-1 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-white placeholder-white/30 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30 disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={!draft.trim() || !connected}
          aria-label="Envoyer"
          className="flex h-8 w-8 flex-shrink-0 appearance-none items-center justify-center rounded-lg bg-indigo-500 text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </aside>
  );
}
