package handlers

import (
	"encoding/json"
	"net/http"
	"strconv"

	"github.com/Micares/web-cardgame/internal/models"
	"github.com/Micares/web-cardgame/internal/repository"
)

type CardHandler struct {
	repo repository.Repository
}

func NewCardHandler(repo repository.Repository) *CardHandler {
	return &CardHandler{repo: repo}
}

// TODO [WCG-2]: make a version that list only cards owned by the user
func (h *CardHandler) ListCards(w http.ResponseWriter, r *http.Request) {
	cards, err := h.repo.ListCards()
	if err != nil {
		http.Error(w, "server error", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(cards)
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
	json.NewEncoder(w).Encode(card)
}

// TODO [WCG-3]: add authentication and authorization checks for admin users only
func (h *CardHandler) CreateCard(w http.ResponseWriter, r *http.Request) {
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
	json.NewEncoder(w).Encode(card)
}
