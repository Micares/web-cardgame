package handlers

import (
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strconv"

	db "github.com/Micares/web-cardgame/database/generated"
	"github.com/Micares/web-cardgame/internal/middleware"
	"github.com/Micares/web-cardgame/internal/models"
	"github.com/Micares/web-cardgame/internal/repository"
)

// Deck types and the max card count each allows - matches the two
// matchmaking modes (see game.model.go's GetActiveGame/CreateGame): a deck
// built for Duel can't be stuffed past 40 cards, Assembly past 60.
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
	repo repository.Repository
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
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	var req models.CreateDeckRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "invalid request body", http.StatusBadRequest)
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
	deck, err := h.repo.CreateDeck(userID, req.Name, req.Type)
	if err != nil {
		http.Error(w, "could not create deck", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(toModelDeck(deck))
}

func (h *DeckHandler) GetDeck(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		http.Error(w, "invalid deck id", http.StatusBadRequest)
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
	if err != nil {
		http.Error(w, "server error", http.StatusInternalServerError)
		return
	}
	modelDeck := toModelDeck(deck)
	modelDeck.Cards = make([]models.CardInDeck, len(cardRows))
	for i, row := range cardRows {
		modelDeck.Cards[i] = toModelCardInDeck(row)
		if err := loadCardAbilities(h.repo, &modelDeck.Cards[i].Card); err != nil {
			http.Error(w, "server error", http.StatusInternalServerError)
			return
		}
		modelDeck.CardCount += row.Quantity
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(modelDeck)
}

func (h *DeckHandler) ListDecks(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	decks, err := h.repo.ListDecksByUser(userID)
	if err != nil {
		http.Error(w, "server error", http.StatusInternalServerError)
		return
	}
	modelDecks := make([]models.Deck, len(decks))
	for i, d := range decks {
		modelDecks[i] = toModelDeck(d)
		cardRows, err := h.repo.ListCardsByDeck(d.ID)
		if err != nil {
			http.Error(w, "server error", http.StatusInternalServerError)
			return
		}
		for _, row := range cardRows {
			modelDecks[i].CardCount += row.Quantity
		}
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(modelDecks)
}

func (h *DeckHandler) DeleteDeck(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		http.Error(w, "invalid deck id", http.StatusBadRequest)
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
	deckID, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		http.Error(w, "invalid deck id", http.StatusBadRequest)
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
	var req models.DeckCardRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "invalid request body", http.StatusBadRequest)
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
		if err != nil {
			http.Error(w, "server error", http.StatusInternalServerError)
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
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(toDeckCardResponse(deckCard))
}

func (h *DeckHandler) RemoveCard(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	deckID, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		http.Error(w, "invalid deck id", http.StatusBadRequest)
		return
	}
	cardID, err := strconv.ParseInt(r.PathValue("card_id"), 10, 64)
	if err != nil {
		http.Error(w, "invalid card id", http.StatusBadRequest)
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
	deckID, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		http.Error(w, "invalid deck id", http.StatusBadRequest)
		return
	}
	cards, err := h.repo.ListCardsByDeck(deckID)
	if err != nil {
		http.Error(w, "server error", http.StatusInternalServerError)
		return
	}
	cardsInDeck := make([]models.CardInDeck, len(cards))
	for i, row := range cards {
		cardsInDeck[i] = toModelCardInDeck(row)
		if err := loadCardAbilities(h.repo, &cardsInDeck[i].Card); err != nil {
			http.Error(w, "server error", http.StatusInternalServerError)
			return
		}
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(cardsInDeck)
}
