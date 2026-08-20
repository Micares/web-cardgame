package handlers

import (
	"encoding/json"
	"net/http"

	"github.com/Micares/web-cardgame/internal/repository"
)

type KeywordHandler struct {
	repo repository.Repository
}

func NewKeywordHandler(repo repository.Repository) *KeywordHandler {
	return &KeywordHandler{repo: repo}
}

func (h *KeywordHandler) ListKeywords(w http.ResponseWriter, r *http.Request) {
	keywords, err := h.repo.ListKeywords()
	if err != nil {
		http.Error(w, "server error", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(toModelKeywords(keywords))
}
