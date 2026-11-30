package handlers

import (
	"database/sql"
	"errors"
	"fmt"
	"net/http"

	db "github.com/Micares/web-cardgame/database/generated"
	"github.com/Micares/web-cardgame/internal/middleware"
	"github.com/Micares/web-cardgame/internal/models"
	"github.com/Micares/web-cardgame/internal/repository"
)

// Deck types and the max card count each allows
const (
	DeckTypeDuel     = "duel"
	DeckTypeAssembly = "assembly"

	maxCopiesPerCard = 4
)

var deckTypeMaxSize = map[string]int32{
	DeckTypeDuel:     40,
	DeckTypeAssembly: 60,
}

type DeckHandler struct {
	repo      repository.Repository
	botUserID int64
}

func NewDeckHandler(repo repository.Repository) *DeckHandler {
	return &DeckHandler{repo: repo}
}

// toModelDeck converts a sqlc-generated row into JSON responses
func toModelDeck(d db.Deck) models.Deck {
	return models.Deck{
		ID:        d.ID,
		UserID:    d.UserID,
		Name:      d.Name,
		Type:      d.Type,
		CreatedAt: d.CreatedAt,
	}
}

func toModelCardInDeck(row db.ListCardsByDeckRow) models.CardInDeck {
	card := models.Card{
		ID:       row.ID,
		Name:     row.Name,
		CardType: row.CardType,
		Rarity:   row.Rarity,
		Attack:   row.Attack,
		Defense:  row.Defense,
		ManaCost: row.ManaCost,
	}
	if row.Description.Valid {
		card.Description = row.Description.String
	}
	if row.IllustrationUrl.Valid {
		card.IllustrationURL = row.IllustrationUrl.String
	}
	if row.SoundUrl.Valid {
		card.SoundURL = row.SoundUrl.String
	}
	return models.CardInDeck{Card: card, Quantity: row.Quantity}
}

type deckCardResponse struct {
	DeckID   int64 `json:"deck_id"`
	CardID   int64 `json:"card_id"`
	Quantity int32 `json:"quantity"`
}

func toDeckCardResponse(dc db.DeckCard) deckCardResponse {
	return deckCardResponse{DeckID: dc.DeckID, CardID: dc.CardID, Quantity: dc.Quantity}
}

func (h *DeckHandler) CreateDeck(w http.ResponseWriter, r *http.Request) {
	if userID, ok := r.Context().Value(middleware.UserIDKey).(int64); ok {
		h.createDeckFor(w, r, userID)
		return
	}
	http.Error(w, "unauthorized", http.StatusUnauthorized)
}

// createDeckFor is CreateDeck acting on userID's decks: the caller's own, or the bot's for the admin routes.
func (h *DeckHandler) createDeckFor(w http.ResponseWriter, r *http.Request, userID int64) {
	req, ok := decodeJSON[models.CreateDeckRequest](w, r)
	if !ok {
		return
	}
	if req.Name == "" {
		http.Error(w, "name is required", http.StatusBadRequest)
		return
	}
	if _, ok := deckTypeMaxSize[req.Type]; !ok {
		http.Error(w, `type must be "duel" or "assembly"`, http.StatusBadRequest)
		return
	}
	cards, total, err := validateDeckCards(req.Type, req.Cards)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	deck, err := h.repo.CreateDeck(userID, req.Name, req.Type, cards)
	if err != nil {
		http.Error(w, "could not create deck", http.StatusInternalServerError)
		return
	}
	modelDeck := toModelDeck(deck)
	modelDeck.CardCount = total
	writeJSON(w, http.StatusCreated, modelDeck)
}

func validateDeckCards(deckType string, reqCards []models.DeckCardRequest) ([]repository.DeckCardInput, int32, error) {
	cards := make([]repository.DeckCardInput, 0, len(reqCards))
	seen := make(map[int64]bool, len(reqCards))
	var total int32
	for _, c := range reqCards {
		if c.CardID == 0 {
			return nil, 0, errors.New("card_id is required")
		}
		if seen[c.CardID] {
			return nil, 0, fmt.Errorf("card %d is listed more than once", c.CardID)
		}
		seen[c.CardID] = true
		if c.Quantity < 1 {
			return nil, 0, errors.New("quantity must be at least 1")
		}
		if c.Quantity > maxCopiesPerCard {
			return nil, 0, fmt.Errorf("cannot have more than %d copies of the same card", maxCopiesPerCard)
		}
		total += c.Quantity
		cards = append(cards, repository.DeckCardInput{CardID: c.CardID, Quantity: c.Quantity})
	}
	if maxSize, ok := deckTypeMaxSize[deckType]; ok && total > maxSize {
		return nil, 0, fmt.Errorf("a %s deck can have at most %d cards total", deckType, maxSize)
	}
	return cards, total, nil
}

func (h *DeckHandler) GetDeck(w http.ResponseWriter, r *http.Request) {
	if userID, ok := r.Context().Value(middleware.UserIDKey).(int64); ok {
		h.getDeckFor(w, r, userID)
		return
	}
	http.Error(w, "unauthorized", http.StatusUnauthorized)
}

// getDeckFor is GetDeck acting on userID's decks: the caller's own, or the bot's for the admin routes.
func (h *DeckHandler) getDeckFor(w http.ResponseWriter, r *http.Request, userID int64) {
	id, ok := parseIDParam(w, r, "id", "deck id")
	if !ok {
		return
	}
	deck, err := h.repo.GetDeck(id)
	if err != nil {
		http.Error(w, "deck not found", http.StatusNotFound)
		return
	}
	if deck.UserID != userID {
		http.Error(w, "forbidden", http.StatusForbidden)
		return
	}
	cardRows, err := h.repo.ListCardsByDeck(id)
	if serverErr(w, err) {
		return
	}
	modelDeck := toModelDeck(deck)
	modelDeck.Cards = make([]models.CardInDeck, len(cardRows))
	for i, row := range cardRows {
		modelDeck.Cards[i] = toModelCardInDeck(row)
		if err := loadCardAbilities(h.repo, &modelDeck.Cards[i].Card); serverErr(w, err) {
			return
		}
		modelDeck.CardCount += row.Quantity
	}
	writeJSON(w, http.StatusOK, modelDeck)
}

func (h *DeckHandler) ListDecks(w http.ResponseWriter, r *http.Request) {
	if userID, ok := r.Context().Value(middleware.UserIDKey).(int64); ok {
		h.listDecksFor(w, r, userID)
		return
	}
	http.Error(w, "unauthorized", http.StatusUnauthorized)
}

// listDecksFor is ListDecks acting on userID's decks: the caller's own, or the bot's for the admin routes.
func (h *DeckHandler) listDecksFor(w http.ResponseWriter, r *http.Request, userID int64) {
	decks, err := h.repo.ListDecksByUser(userID)
	if serverErr(w, err) {
		return
	}
	modelDecks := make([]models.Deck, len(decks))
	for i, d := range decks {
		modelDecks[i] = toModelDeck(d)
		cardRows, err := h.repo.ListCardsByDeck(d.ID)
		if serverErr(w, err) {
			return
		}
		for _, row := range cardRows {
			modelDecks[i].CardCount += row.Quantity
		}
	}
	writeJSON(w, http.StatusOK, modelDecks)
}

func (h *DeckHandler) DeleteDeck(w http.ResponseWriter, r *http.Request) {
	if userID, ok := r.Context().Value(middleware.UserIDKey).(int64); ok {
		h.deleteDeckFor(w, r, userID)
		return
	}
	http.Error(w, "unauthorized", http.StatusUnauthorized)
}

// deleteDeckFor is DeleteDeck acting on userID's decks: the caller's own, or the bot's for the admin routes.
func (h *DeckHandler) deleteDeckFor(w http.ResponseWriter, r *http.Request, userID int64) {
	id, ok := parseIDParam(w, r, "id", "deck id")
	if !ok {
		return
	}
	deck, err := h.repo.GetDeck(id)
	if err != nil {
		http.Error(w, "deck not found", http.StatusNotFound)
		return
	}
	if deck.UserID != userID {
		http.Error(w, "forbidden", http.StatusForbidden)
		return
	}
	if err := h.repo.DeleteDeck(id); err != nil {
		http.Error(w, "could not delete deck", http.StatusInternalServerError)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *DeckHandler) SetCardQuantity(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	deckID, ok := parseIDParam(w, r, "id", "deck id")
	if !ok {
		return
	}
	deck, err := h.repo.GetDeck(deckID)
	if err != nil {
		http.Error(w, "deck not found", http.StatusNotFound)
		return
	}
	if deck.UserID != userID {
		http.Error(w, "forbidden", http.StatusForbidden)
		return
	}
	req, ok := decodeJSON[models.DeckCardRequest](w, r)
	if !ok {
		return
	}
	if req.CardID == 0 {
		http.Error(w, "card_id is required", http.StatusBadRequest)
		return
	}
	if req.Quantity == 0 {
		if err := h.repo.RemoveCardFromDeck(deckID, req.CardID); err != nil {
			http.Error(w, "could not remove card from deck", http.StatusInternalServerError)
			return
		}
		w.WriteHeader(http.StatusNoContent)
		return
	}
	if req.Quantity > maxCopiesPerCard {
		http.Error(w, fmt.Sprintf("cannot have more than %d copies of the same card", maxCopiesPerCard), http.StatusBadRequest)
		return
	}
	if maxSize, ok := deckTypeMaxSize[deck.Type]; ok {
		rows, err := h.repo.ListCardsByDeck(deckID)
		if serverErr(w, err) {
			return
		}
		total := req.Quantity // this card's new quantity, counted once below
		for _, row := range rows {
			if row.ID == req.CardID {
				continue // superseded by req.Quantity
			}
			total += row.Quantity
		}
		if total > maxSize {
			http.Error(w, fmt.Sprintf("a %s deck can have at most %d cards total", deck.Type, maxSize), http.StatusBadRequest)
			return
		}
	}
	deckCard, err := h.repo.UpdateCardQuantity(deckID, req.CardID, req.Quantity)
	if errors.Is(err, sql.ErrNoRows) {
		deckCard, err = h.repo.AddCardToDeck(deckID, req.CardID, req.Quantity)
	}
	if err != nil {
		http.Error(w, "could not set card quantity", http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, toDeckCardResponse(deckCard))
}

// SetDeckCards replaces the deck's whole card list in one request, so the deck
// builder saves with a single call instead of one per changed card.
func (h *DeckHandler) SetDeckCards(w http.ResponseWriter, r *http.Request) {
	if userID, ok := r.Context().Value(middleware.UserIDKey).(int64); ok {
		h.setDeckCardsFor(w, r, userID)
		return
	}
	http.Error(w, "unauthorized", http.StatusUnauthorized)
}

// setDeckCardsFor is SetDeckCards acting on userID's decks: the caller's own, or the bot's for the admin routes.
func (h *DeckHandler) setDeckCardsFor(w http.ResponseWriter, r *http.Request, userID int64) {
	deckID, ok := parseIDParam(w, r, "id", "deck id")
	if !ok {
		return
	}
	deck, err := h.repo.GetDeck(deckID)
	if err != nil {
		http.Error(w, "deck not found", http.StatusNotFound)
		return
	}
	if deck.UserID != userID {
		http.Error(w, "forbidden", http.StatusForbidden)
		return
	}
	req, ok := decodeJSON[models.SetDeckCardsRequest](w, r)
	if !ok {
		return
	}
	cards, _, err := validateDeckCards(deck.Type, req.Cards)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	if err := h.repo.ReplaceDeckCards(deckID, cards); err != nil {
		http.Error(w, "could not save deck cards", http.StatusInternalServerError)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *DeckHandler) RemoveCard(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	deckID, ok := parseIDParam(w, r, "id", "deck id")
	if !ok {
		return
	}
	cardID, ok := parseIDParam(w, r, "card_id", "card id")
	if !ok {
		return
	}
	deck, err := h.repo.GetDeck(deckID)
	if err != nil {
		http.Error(w, "deck not found", http.StatusNotFound)
		return
	}
	if deck.UserID != userID {
		http.Error(w, "forbidden", http.StatusForbidden)
		return
	}
	if err := h.repo.RemoveCardFromDeck(deckID, cardID); err != nil {
		http.Error(w, "could not remove card from deck", http.StatusInternalServerError)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *DeckHandler) ListCards(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	deckID, ok := parseIDParam(w, r, "id", "deck id")
	if !ok {
		return
	}
	deck, err := h.repo.GetDeck(deckID)
	if err != nil {
		http.Error(w, "deck not found", http.StatusNotFound)
		return
	}
	if deck.UserID != userID {
		http.Error(w, "forbidden", http.StatusForbidden)
		return
	}
	cards, err := h.repo.ListCardsByDeck(deckID)
	if serverErr(w, err) {
		return
	}
	cardsInDeck := make([]models.CardInDeck, len(cards))
	for i, row := range cards {
		cardsInDeck[i] = toModelCardInDeck(row)
		if err := loadCardAbilities(h.repo, &cardsInDeck[i].Card); serverErr(w, err) {
			return
		}
	}
	writeJSON(w, http.StatusOK, cardsInDeck)
}
