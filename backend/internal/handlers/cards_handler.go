package handlers

import (
	"encoding/json"
	"net/http"
	"strconv"
	"strings"

	db "github.com/Micares/web-cardgame/database/generated"
	"github.com/Micares/web-cardgame/internal/middleware"
	"github.com/Micares/web-cardgame/internal/models"
	"github.com/Micares/web-cardgame/internal/repository"
	"github.com/Micares/web-cardgame/internal/storage"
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
	if c.IllustrationUrl.Valid {
		card.IllustrationURL = c.IllustrationUrl.String
	}
	if c.SoundUrl.Valid {
		card.SoundURL = c.SoundUrl.String
	}
	return card
}

func toModelCardEffect(row db.ListCardEffectsByCardRow) models.CardEffect {
	return models.CardEffect{
		Effect: models.Effect{
			ID:          row.EffectID,
			Name:        row.EffectName,
			Description: row.EffectDescription,
		},
		CardEffectID:   row.ID,
		Trigger:        models.EffectTrigger(row.Trigger),
		TargetSelector: models.TargetSelector(row.TargetSelector),
		Params:         row.Params,
		OrderIndex:     row.OrderIndex,
	}
}

func toModelCardEffects(rows []db.ListCardEffectsByCardRow) []models.CardEffect {
	effects := make([]models.CardEffect, len(rows))
	for i, row := range rows {
		effects[i] = toModelCardEffect(row)
	}
	return effects
}

func toModelKeyword(k db.Keyword) models.Keyword {
	return models.Keyword{ID: k.ID, Name: k.Name, Description: k.Description}
}

func toModelKeywords(rows []db.Keyword) []models.Keyword {
	keywords := make([]models.Keyword, len(rows))
	for i, k := range rows {
		keywords[i] = toModelKeyword(k)
	}
	return keywords
}

// loadCardAbilities fills in a card's effects and keywords by ID - split out
// of toModelCard since most callers (deck/collection listings) don't need
// them and the extra queries would be wasted work there.
func loadCardAbilities(repo repository.Repository, card *models.Card) error {
	effects, err := repo.ListCardEffectsByCard(card.ID)
	if err != nil {
		return err
	}
	card.Effects = toModelCardEffects(effects)

	keywords, err := repo.ListKeywordsByCard(card.ID)
	if err != nil {
		return err
	}
	card.Keywords = toModelKeywords(keywords)
	return nil
}

type CardHandler struct {
	repo       repository.Repository
	adminIDs   map[int64]bool
	imageStore *storage.ImageStore
}

func NewCardHandler(repo repository.Repository, adminIDs map[int64]bool, imageStore *storage.ImageStore) *CardHandler {
	return &CardHandler{repo: repo, adminIDs: adminIDs, imageStore: imageStore}
}

// isAdmin accepts either the legacy ADMIN_USER_IDS env allowlist or the
// user's `role` column, so granting admin access is a DB update (role =
// 'admin') instead of an env var + redeploy.
func (h *CardHandler) isAdmin(userID int64) bool {
	if h.adminIDs[userID] {
		return true
	}
	user, err := h.repo.GetUserByID(userID)
	if err != nil {
		return false
	}
	return user.Role == "admin"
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
		if err := loadCardAbilities(h.repo, &modelCards[i]); err != nil {
			http.Error(w, "server error", http.StatusInternalServerError)
			return
		}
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

	dbCard, err := h.repo.GetCard(id)
	if err != nil {
		http.Error(w, "card not found", http.StatusNotFound)
		return
	}
	card := toModelCard(dbCard)
	if err := loadCardAbilities(h.repo, &card); err != nil {
		http.Error(w, "server error", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(card)
}

func (h *CardHandler) CreateCard(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	if !h.isAdmin(userID) {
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

func (h *CardHandler) UpdateCard(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	if !h.isAdmin(userID) {
		http.Error(w, "forbidden: admin only", http.StatusForbidden)
		return
	}

	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		http.Error(w, "invalid card id", http.StatusBadRequest)
		return
	}

	var req models.UpdateCardRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "invalid request body", http.StatusBadRequest)
		return
	}

	if req.Name == "" || req.CardType == "" || req.Rarity == "" {
		http.Error(w, "name, type and rarity are required", http.StatusBadRequest)
		return
	}

	card, err := h.repo.UpdateCard(id, req.Name, req.Description, req.CardType, req.Rarity, req.Attack, req.Defense, req.ManaCost)
	if err != nil {
		http.Error(w, "could not update card", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(toModelCard(card))
}

// maxIllustrationBytes is the size limit for uploaded card illustrations (8MB)
const maxIllustrationBytes = 8 << 20

func (h *CardHandler) UploadCardIllustration(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	if !h.isAdmin(userID) {
		http.Error(w, "forbidden: admin only", http.StatusForbidden)
		return
	}
	if h.imageStore == nil {
		http.Error(w, "image storage is not configured", http.StatusServiceUnavailable)
		return
	}

	cardID, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		http.Error(w, "invalid card id", http.StatusBadRequest)
		return
	}

	if err := r.ParseMultipartForm(maxIllustrationBytes); err != nil {
		http.Error(w, "upload too large or invalid", http.StatusBadRequest)
		return
	}
	file, header, err := r.FormFile("illustration")
	if err != nil {
		http.Error(w, "illustration file is required", http.StatusBadRequest)
		return
	}
	defer file.Close()

	contentType := header.Header.Get("Content-Type")
	if !strings.HasPrefix(contentType, "image/") {
		http.Error(w, "illustration must be an image", http.StatusBadRequest)
		return
	}

	url, err := h.imageStore.UploadCardIllustration(r.Context(), cardID, header.Filename, contentType, header.Size, file)
	if err != nil {
		http.Error(w, "could not upload illustration", http.StatusInternalServerError)
		return
	}

	card, err := h.repo.UpdateCardIllustration(cardID, url)
	if err != nil {
		http.Error(w, "could not save illustration", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(toModelCard(card))
}

// maxCardSoundBytes is the size limit for uploaded card sounds (8MB)
const maxCardSoundBytes = 8 << 20

// UploadCardSound stores a card's play sound in the same object store as the
// illustrations and records its public URL on the card. Mirrors
// UploadCardIllustration, but accepts audio/* instead of image/*.
func (h *CardHandler) UploadCardSound(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	if !h.isAdmin(userID) {
		http.Error(w, "forbidden: admin only", http.StatusForbidden)
		return
	}
	if h.imageStore == nil {
		http.Error(w, "asset storage is not configured", http.StatusServiceUnavailable)
		return
	}

	cardID, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		http.Error(w, "invalid card id", http.StatusBadRequest)
		return
	}

	if err := r.ParseMultipartForm(maxCardSoundBytes); err != nil {
		http.Error(w, "upload too large or invalid", http.StatusBadRequest)
		return
	}
	file, header, err := r.FormFile("sound")
	if err != nil {
		http.Error(w, "sound file is required", http.StatusBadRequest)
		return
	}
	defer file.Close()

	contentType := header.Header.Get("Content-Type")
	if !strings.HasPrefix(contentType, "audio/") {
		http.Error(w, "sound must be an audio file", http.StatusBadRequest)
		return
	}

	url, err := h.imageStore.UploadCardSound(r.Context(), cardID, header.Filename, contentType, header.Size, file)
	if err != nil {
		http.Error(w, "could not upload sound", http.StatusInternalServerError)
		return
	}

	card, err := h.repo.UpdateCardSound(cardID, url)
	if err != nil {
		http.Error(w, "could not save sound", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(toModelCard(card))
}

// AddCardKeyword grants a card a keyword from the catalog (e.g. taunt, charge).
func (h *CardHandler) AddCardKeyword(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	if !h.isAdmin(userID) {
		http.Error(w, "forbidden: admin only", http.StatusForbidden)
		return
	}

	cardID, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		http.Error(w, "invalid card id", http.StatusBadRequest)
		return
	}

	var req models.AddCardKeywordRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "invalid request body", http.StatusBadRequest)
		return
	}
	if req.KeywordID == 0 {
		http.Error(w, "keyword_id is required", http.StatusBadRequest)
		return
	}

	if err := h.repo.AddKeywordToCard(cardID, req.KeywordID); err != nil {
		http.Error(w, "could not add keyword to card", http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusCreated)
}

// RemoveCardKeyword takes a keyword away from a card.
func (h *CardHandler) RemoveCardKeyword(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	if !h.isAdmin(userID) {
		http.Error(w, "forbidden: admin only", http.StatusForbidden)
		return
	}

	cardID, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		http.Error(w, "invalid card id", http.StatusBadRequest)
		return
	}
	keywordID, err := strconv.ParseInt(r.PathValue("keyword_id"), 10, 64)
	if err != nil {
		http.Error(w, "invalid keyword id", http.StatusBadRequest)
		return
	}

	if err := h.repo.RemoveKeywordFromCard(cardID, keywordID); err != nil {
		http.Error(w, "could not remove keyword from card", http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusNoContent)
}

// AddCardEffect grants a card an effect instance: the catalog Effect to run,
// plus the trigger/target/params/order that control how it resolves in play.
func (h *CardHandler) AddCardEffect(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	if !h.isAdmin(userID) {
		http.Error(w, "forbidden: admin only", http.StatusForbidden)
		return
	}

	cardID, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		http.Error(w, "invalid card id", http.StatusBadRequest)
		return
	}

	var req models.AddCardEffectRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "invalid request body", http.StatusBadRequest)
		return
	}
	if req.EffectID == 0 || req.Trigger == "" || req.TargetSelector == "" {
		http.Error(w, "effect_id, trigger and target_selector are required", http.StatusBadRequest)
		return
	}
	params := req.Params
	if len(params) == 0 {
		params = json.RawMessage("{}")
	}

	_, err = h.repo.AddEffectToCard(
		cardID, req.EffectID, db.TriggerType(req.Trigger), req.TargetSelector, params, req.OrderIndex,
	)
	if err != nil {
		http.Error(w, "could not add effect to card", http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusCreated)
}

// UpdateCardEffect edits an effect instance already attached to a card -
// which catalog effect it runs, and its trigger/target/params/order -
// identified by the card_effects row's own id (not the catalog effect id,
// since a card can carry the same effect more than once).
func (h *CardHandler) UpdateCardEffect(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	if !h.isAdmin(userID) {
		http.Error(w, "forbidden: admin only", http.StatusForbidden)
		return
	}

	cardEffectID, err := strconv.ParseInt(r.PathValue("card_effect_id"), 10, 64)
	if err != nil {
		http.Error(w, "invalid card effect id", http.StatusBadRequest)
		return
	}

	var req models.AddCardEffectRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "invalid request body", http.StatusBadRequest)
		return
	}
	if req.EffectID == 0 || req.Trigger == "" || req.TargetSelector == "" {
		http.Error(w, "effect_id, trigger and target_selector are required", http.StatusBadRequest)
		return
	}
	params := req.Params
	if len(params) == 0 {
		params = json.RawMessage("{}")
	}

	_, err = h.repo.UpdateCardEffect(
		cardEffectID, req.EffectID, db.TriggerType(req.Trigger), req.TargetSelector, params, req.OrderIndex,
	)
	if err != nil {
		http.Error(w, "could not update card effect", http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
}

// RemoveCardEffect takes an effect instance away from a card, identified by
// the card_effects row's own id.
func (h *CardHandler) RemoveCardEffect(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	if !h.isAdmin(userID) {
		http.Error(w, "forbidden: admin only", http.StatusForbidden)
		return
	}

	cardEffectID, err := strconv.ParseInt(r.PathValue("card_effect_id"), 10, 64)
	if err != nil {
		http.Error(w, "invalid card effect id", http.StatusBadRequest)
		return
	}

	if err := h.repo.RemoveCardEffectByID(cardEffectID); err != nil {
		http.Error(w, "could not remove effect from card", http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusNoContent)
}
