package handlers

import (
	"encoding/json"
	"net/http"
	"strconv"

	db "github.com/Micares/web-cardgame/database/generated"
	"github.com/Micares/web-cardgame/internal/middleware"
	"github.com/Micares/web-cardgame/internal/models"
	"github.com/Micares/web-cardgame/internal/repository"
)

// toModelCard converts a sqlc-generated row into JSON responses
func toModelCard(c db.Card) models.Card {
	card := models.Card{
		ID:       c.ID,
		Name:     c.Name,
		CardType: c.CardType,
		Rarity:   c.Rarity,
		Attack:   c.Attack,
		Defense:  c.Defense,
		ManaCost: c.ManaCost,
	}
	if c.Description.Valid {
		card.Description = c.Description.String
	}
	return card
}

type CardHandler struct {
	repo     repository.Repository
	adminIDs map[int64]bool
}

func NewCardHandler(repo repository.Repository, adminIDs map[int64]bool) *CardHandler {
	return &CardHandler{repo: repo, adminIDs: adminIDs}
}

// TODO [KAN-5]: make a version that list only cards owned by the user
func (h *CardHandler) ListCards(w http.ResponseWriter, r *http.Request) {
	cards, err := h.repo.ListCards()
	if err != nil {
		http.Error(w, "server error", http.StatusInternalServerError)
		return
	}

	modelCards := make([]models.Card, len(cards))
	for i, c := range cards {
		modelCards[i] = toModelCard(c)
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(modelCards)
}

func (h *CardHandler) GetCard(w http.ResponseWriter, r *http.Request) {
	idStr := r.PathValue("id")
	//Parse sur base 10, int64
	id, err := strconv.ParseInt(idStr, 10, 64)
	if err != nil {
		http.Error(w, "invalid card id", http.StatusBadRequest)
		return
	}

	card, err := h.repo.GetCard(id)
	if err != nil {
		http.Error(w, "card not found", http.StatusNotFound)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(toModelCard(card))
}

func (h *CardHandler) CreateCard(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	if !h.adminIDs[userID] {
		http.Error(w, "forbidden: admin only", http.StatusForbidden)
		return
	}

	var req models.CreateCardRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "invalid request body", http.StatusBadRequest)
		return
	}

	if req.Name == "" || req.CardType == "" || req.Rarity == "" {
		http.Error(w, "name, type and rarity are required", http.StatusBadRequest)
		return
	}

	card, err := h.repo.CreateCard(req.Name, req.Description, req.CardType, req.Rarity, req.Attack, req.Defense, req.ManaCost)
	if err != nil {
		http.Error(w, "could not create card", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(toModelCard(card))
}
