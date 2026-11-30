package handlers

import "net/http"

// Admin routes managing the bot's decks: the same deck operations as a
// player's own, applied to the bot account. The bot picks one of its complete
// duel decks at random for each game (see pickBotDeck).

func (h *DeckHandler) botReady(w http.ResponseWriter) bool {
	if h.botUserID == 0 {
		http.Error(w, "bot unavailable", http.StatusServiceUnavailable)
		return false
	}
	return true
}

func (h *DeckHandler) ListBotDecks(w http.ResponseWriter, r *http.Request) {
	if h.botReady(w) {
		h.listDecksFor(w, r, h.botUserID)
	}
}

func (h *DeckHandler) CreateBotDeck(w http.ResponseWriter, r *http.Request) {
	if h.botReady(w) {
		h.createDeckFor(w, r, h.botUserID)
	}
}

func (h *DeckHandler) GetBotDeck(w http.ResponseWriter, r *http.Request) {
	if h.botReady(w) {
		h.getDeckFor(w, r, h.botUserID)
	}
}

func (h *DeckHandler) SetBotDeckCards(w http.ResponseWriter, r *http.Request) {
	if h.botReady(w) {
		h.setDeckCardsFor(w, r, h.botUserID)
	}
}

func (h *DeckHandler) DeleteBotDeck(w http.ResponseWriter, r *http.Request) {
	if h.botReady(w) {
		h.deleteDeckFor(w, r, h.botUserID)
	}
}
