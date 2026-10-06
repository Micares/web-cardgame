// Thin wrapper around WebSocket for the game server and chat. Handles JSON encoding/decoding,

import { API_BASE_URL } from "./client";
function wsOrigin() {
  if (API_BASE_URL) return API_BASE_URL.replace(/^http/, "ws");
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.host}`;
}

const RECONNECT_BASE_MS = 500;
const RECONNECT_MAX_MS = 10000;

export const CLOSE_UNAUTHORIZED = 4401;
export const CLOSE_ROOM_NOT_FOUND = 4404;
const isRejection = (code) => code >= 4000 && code < 5000;

function createReconnectingSocket(buildUrl, messageTypes) {
  const listeners = Object.fromEntries(
    [...messageTypes, "open", "close", "rejected"].map((t) => [t, []]),
  );
  let socket = null;
  let closedByCaller = false;
  let attempt = 0;
  let reconnectTimer = null;

  function connect() {
    socket = new WebSocket(buildUrl());

    socket.addEventListener("open", () => {
      attempt = 0;
      listeners.open.forEach((cb) => cb());
    });

    socket.addEventListener("close", (event) => {
      listeners.close.forEach((cb) => cb());
      if (closedByCaller) return;
      if (isRejection(event.code)) {
        listeners.rejected.forEach((cb) => cb(event.code, event.reason));
        return;
      }
      const delay = Math.min(RECONNECT_MAX_MS, RECONNECT_BASE_MS * 2 ** attempt);
      attempt += 1;
      reconnectTimer = setTimeout(connect, delay);
    });

    socket.addEventListener("message", (event) => {
      let response;
      try {
        response = JSON.parse(event.data);
      } catch {
        return;
      }
      (listeners[response.type] || []).forEach((cb) => cb(response.payload, response.error));
    });
  }
  connect();

  return {
    on(type, callback) {
      const bucket = listeners[type] || (listeners[type] = []);
      bucket.push(callback);
      return () => {
        listeners[type] = listeners[type].filter((cb) => cb !== callback);
      };
    },
    send(type, payload) {
      if (socket?.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type, payload: payload ?? {} }));
      }
    },
    close() {
      closedByCaller = true;
      clearTimeout(reconnectTimer);
      if (socket.readyState === WebSocket.CONNECTING) {
        socket.addEventListener("open", () => socket.close(), { once: true });
      } else {
        socket.close();
      }
    },
  };
}

export function connectToGame(gameId, token) {
  return createReconnectingSocket(
    () => `${wsOrigin()}/ws/${gameId}?token=${encodeURIComponent(token)}`,
    ["game_state", "error", "game_over"],
  );
}

export function connectToChat(token) {
  return createReconnectingSocket(() => `${wsOrigin()}/ws/me?token=${encodeURIComponent(token)}`, [
    "chat_message",
    "error",
  ]);
}
