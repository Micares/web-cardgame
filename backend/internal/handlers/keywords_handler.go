package handlers

import (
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
	if serverErr(w, err) {
		return
	}

	writeJSON(w, http.StatusOK, toModelKeywords(keywords))
}
