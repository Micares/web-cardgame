// Thin fetch wrapper for the Go REST API. Requests are same-origin in dev thanks
// to the Vite proxy configured in vite.config.js, so no absolute base URL is needed.

async function request(path, { method = "GET", token, body } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(path, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `Request failed with status ${res.status}`);
  }
  if (res.status === 204) return null;
  return res.json();
}

export const api = {
  register: (username, email, password) =>
    request("/auth/register", { method: "POST", body: { username, email, password } }),
  login: (email, password) =>
    request("/auth/login", { method: "POST", body: { email, password } }),

  listCards: (token) => request("/cards", { token }),

  listDecks: (token) => request("/decks", { token }),
  createDeck: (token, name) =>
    request("/decks/create", { method: "POST", token, body: { name } }),
  getDeck: (token, deckId) => request(`/decks/${deckId}`, { token }),
  setCardQuantity: (token, deckId, cardId, quantity) =>
    request(`/decks/${deckId}/cards`, {
      method: "POST",
      token,
      body: { card_id: cardId, quantity },
    }),

  createGame: (token, numberOfPlayers) =>
    request("/games/create", {
      method: "POST",
      token,
      body: { number_of_players: numberOfPlayers },
    }),
  getGame: (token, gameId) => request(`/games/${gameId}`, { token }),
  getPlayers: (token, gameId) => request(`/games/${gameId}/players`, { token }),
  joinGame: (token, gameId) => request(`/games/${gameId}/join`, { method: "POST", token }),
  setPlayerDeck: (token, gameId, userId, deckId) =>
    request(`/games/${gameId}/set_deck/${userId}`, {
      method: "POST",
      token,
      body: { deck_id: deckId },
    }),
  updateGameStatus: (token, gameId, status) =>
    request(`/games/${gameId}/status`, { method: "POST", token, body: { status } }),
};
