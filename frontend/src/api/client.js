// Thin wrapper around fetch() for the backend Rest API. Handles JSON encoding/decoding,
//  auth headers, and error handling.
export const API_BASE_URL = import.meta.env.VITE_API_URL || "";

let onAuthExpired = null;
export function setAuthExpiredHandler(fn) {
  onAuthExpired = fn;
}

async function request(path, { method = "GET", token, body } = {}) {
  const isFormData = body instanceof FormData;
  const headers = {};
  if (!isFormData) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text();
    //drop the session so the app redirects to the auth page.
    if (res.status === 401 && token) onAuthExpired?.();
    throw new Error(text || `Request failed with status ${res.status}`);
  }
  if (res.status === 204) return null;
  // A 200 with an HTML body means the request never reached the backend
  // (e.g. a route missing from the dev-server proxy) - surface that plainly
  // instead of letting res.json() throw an opaque parse error.
  if (!res.headers.get("content-type")?.includes("application/json")) {
    throw new Error(`Expected JSON from ${path} but got ${res.headers.get("content-type")}`);
  }
  return res.json();
}

export const api = {
  register: (username, email, password, acceptTerms, isOver13) =>
    request("/auth/register", {
      method: "POST",
      body: { username, email, password, accept_terms: acceptTerms, is_over_13: isOver13 },
    }),
  login: (email, password) =>
    request("/auth/login", { method: "POST", body: { email, password } }),
  forgotPassword: (email) =>
    request("/auth/forgot-password", { method: "POST", body: { email } }),
  resetPassword: (tokenValue, newPassword) =>
    request("/auth/reset-password", {
      method: "POST",
      body: { token: tokenValue, new_password: newPassword },
    }),
  verifyEmail: (tokenValue) =>
    request("/auth/verify-email", { method: "POST", body: { token: tokenValue } }),
  resendVerification: (token) => request("/auth/resend-verification", { method: "POST", token }),
  updateProfile: (token, username, email) =>
    request("/users/me", { method: "PATCH", token, body: { username, email } }),
  exportMyData: (token) => request("/users/me/export", { token }),
  deleteAccount: (token, password) =>
    request("/users/me", { method: "DELETE", token, body: { password } }),
  changePassword: (token, currentPassword, newPassword) =>
    request("/users/me/password", {
      method: "POST",
      token,
      body: { current_password: currentPassword, new_password: newPassword },
    }),

  listCards: (token) => request("/cards", { token }),
  createCard: (token, card) => request("/cards/create", { method: "POST", token, body: card }),
  updateCard: (token, cardId, card) =>
    request(`/cards/${cardId}`, { method: "PUT", token, body: card }),
  uploadCardIllustration: (token, cardId, file) => {
    const formData = new FormData();
    formData.append("illustration", file);
    return request(`/cards/${cardId}/illustration`, { method: "POST", token, body: formData });
  },
  uploadCardSound: (token, cardId, file) => {
    const formData = new FormData();
    formData.append("sound", file);
    return request(`/cards/${cardId}/sound`, { method: "POST", token, body: formData });
  },

  listKeywords: (token) => request("/keywords", { token }),
  addCardKeyword: (token, cardId, keywordId) =>
    request(`/cards/${cardId}/keywords`, { method: "POST", token, body: { keyword_id: keywordId } }),
  removeCardKeyword: (token, cardId, keywordId) =>
    request(`/cards/${cardId}/keywords/${keywordId}`, { method: "DELETE", token }),

  listEffects: (token) => request("/effects", { token }),
  addCardEffect: (token, cardId, effect) =>
    request(`/cards/${cardId}/effects`, { method: "POST", token, body: effect }),
  updateCardEffect: (token, cardId, cardEffectId, effect) =>
    request(`/cards/${cardId}/effects/${cardEffectId}`, { method: "PUT", token, body: effect }),
  removeCardEffect: (token, cardId, cardEffectId) =>
    request(`/cards/${cardId}/effects/${cardEffectId}`, { method: "DELETE", token }),

  listDecks: (token) => request("/decks", { token }),
  createDeck: (token, name, type, cards = []) =>
    request("/decks/create", { method: "POST", token, body: { name, type, cards } }),
  getDeck: (token, deckId) => request(`/decks/${deckId}`, { token }),
  setDeckCards: (token, deckId, cards) =>
    request(`/decks/${deckId}/cards`, { method: "PUT", token, body: { cards } }),

  // Admin: the decks the bot ("Automate") picks from at random for each game.
  listBotDecks: (token) => request("/admin/bot/decks", { token }),
  createBotDeck: (token, name, type, cards = []) =>
    request("/admin/bot/decks", { method: "POST", token, body: { name, type, cards } }),
  getBotDeck: (token, deckId) => request(`/admin/bot/decks/${deckId}`, { token }),
  setBotDeckCards: (token, deckId, cards) =>
    request(`/admin/bot/decks/${deckId}/cards`, { method: "PUT", token, body: { cards } }),
  deleteBotDeck: (token, deckId) =>
    request(`/admin/bot/decks/${deckId}`, { method: "DELETE", token }),

  createGame: (token, settings) =>
    request("/games/create", {
      method: "POST",
      token,
      body: {
        number_of_players: settings.numberOfPlayers,
        starting_life: settings.startingLife,
        starting_mana: settings.startingMana,
        max_mana: settings.maxMana,
        mana_per_turn: settings.manaPerTurn,
        deck_size: settings.deckSize,
      },
    }),
  getGame: (token, gameId) => request(`/games/${gameId}`, { token }),
  getPlayers: (token, gameId) => request(`/games/${gameId}/players`, { token }),
  joinGame: (token, code) => request("/games/join", { method: "POST", token, body: { code } }),
  setPlayerDeck: (token, gameId, userId, deckId) =>
    request(`/games/${gameId}/set_deck/${userId}`, {
      method: "POST",
      token,
      body: { deck_id: deckId },
    }),
  updateGameStatus: (token, gameId, status) =>
    request(`/games/${gameId}/status`, { method: "POST", token, body: { status } }),
  getActiveGame: (token) => request("/games/active", { token }),
  updateGameSettings: (token, gameId, settings) =>
    request(`/games/${gameId}/settings`, {
      method: "PUT",
      token,
      body: {
        number_of_players: settings.numberOfPlayers,
        starting_life: settings.startingLife,
        starting_mana: settings.startingMana,
        max_mana: settings.maxMana,
        mana_per_turn: settings.manaPerTurn,
        deck_size: settings.deckSize,
      },
    }),

  // Matchmaking: preset-rules queues (mode is "duel" or "assembly"), no
  // customization - see RoomPage.jsx's GAME_MODE_PRESETS for the same values
  // used when creating a game manually.
  joinMatchmaking: (token, mode, deckId) =>
    request("/matchmaking/join", { method: "POST", token, body: { mode, deck_id: deckId } }),
  leaveMatchmaking: (token) => request("/matchmaking/leave", { method: "POST", token }),
  getMatchmakingStatus: (token) => request("/matchmaking/status", { token }),
  // Starts an unranked duel against the bot right away; resolves to { game_id }.
  playBot: (token, deckId) =>
    request("/matchmaking/bot", { method: "POST", token, body: { deck_id: deckId } }),
  getMatchHistory: (token) => request("/matchmaking/history", { token }),

  listFriends: (token) => request("/friends", { token }),
  listFriendRequests: (token) => request("/friends/requests", { token }),
  sendFriendRequest: (token, username) =>
    request("/friends/requests", { method: "POST", token, body: { username } }),
  acceptFriendRequest: (token, userId) =>
    request(`/friends/requests/${userId}/accept`, { method: "POST", token }),
  removeFriend: (token, userId) => request(`/friends/${userId}`, { method: "DELETE", token }),
  searchUsers: (token, query) => request(`/users/search?q=${encodeURIComponent(query)}`, { token }),

  listMessages: (token, userId) => request(`/messages/${userId}`, { token }),

  listAnnouncements: (token) => request("/announcements", { token }),
  listActiveAnnouncements: (token) => request("/announcements/active", { token }),
  createAnnouncement: (token, content) =>
    request("/announcements", { method: "POST", token, body: { content } }),
  deactivateAnnouncement: (token, id) =>
    request(`/announcements/${id}/deactivate`, { method: "POST", token }),

  getUserProfile: (token, userId) => request(`/users/${userId}`, { token }),
  uploadAvatar: (token, file) => {
    const formData = new FormData();
    formData.append("avatar", file);
    return request("/users/me/avatar", { method: "POST", token, body: formData });
  },
};
