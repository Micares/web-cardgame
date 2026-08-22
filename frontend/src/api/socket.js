// Thin wrapper around WebSocket for the game server. Handles JSON encoding/decoding,

import { API_BASE_URL } from "./client";
function wsOrigin() {
  if (API_BASE_URL) return API_BASE_URL.replace(/^http/, "ws");
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.host}`;
}
export function connectToGame(gameId, token) {
  const url = `${wsOrigin()}/ws/${gameId}?token=${encodeURIComponent(token)}`;
  const socket = new WebSocket(url);

  const listeners = { game_state: [], error: [], game_over: [], open: [], close: [] };

  socket.addEventListener("open", () => listeners.open.forEach((cb) => cb()));
  socket.addEventListener("close", () => listeners.close.forEach((cb) => cb()));
  socket.addEventListener("message", (event) => {
    let response;
    try {
      response = JSON.parse(event.data);
    } catch {
      return;
    }
    const handlers = listeners[response.type] || [];
    handlers.forEach((cb) => cb(response.payload, response.error));
  });

  return {
    on(type, callback) {
      (listeners[type] || (listeners[type] = [])).push(callback);
    },
    send(type, payload) {
      socket.send(JSON.stringify({ type, payload: payload ?? {} }));
    },
    close() {
      if (socket.readyState === WebSocket.CONNECTING) {
        socket.addEventListener("open", () => socket.close(), { once: true });
      } else {
        socket.close();
      }
    },
  };
}
