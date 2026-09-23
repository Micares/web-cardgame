package handlers

import (
	"net/http"

	"github.com/Micares/web-cardgame/internal/models"
	"github.com/Micares/web-cardgame/internal/repository"
)

type EffectHandler struct {
	repo repository.Repository
}

func NewEffectHandler(repo repository.Repository) *EffectHandler {
	return &EffectHandler{repo: repo}
}

func (h *EffectHandler) ListEffects(w http.ResponseWriter, r *http.Request) {
	effects, err := h.repo.ListEffects()
	if err != nil {
		http.Error(w, "server error", http.StatusInternalServerError)
		return
	}

	modelEffects := make([]models.Effect, len(effects))
	for i, e := range effects {
		modelEffects[i] = models.Effect{ID: e.ID, Name: e.Name, Description: e.Description}
	}

	writeJSON(w, http.StatusOK, modelEffects)
}
