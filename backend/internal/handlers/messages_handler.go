package handlers

import (
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"
	"strconv"

	db "github.com/Micares/web-cardgame/database/generated"
	"github.com/Micares/web-cardgame/internal/middleware"
	"github.com/Micares/web-cardgame/internal/models"
	"github.com/Micares/web-cardgame/internal/repository"
)

const conversationPageSize = 100

type MessageHandler struct {
	repo repository.Repository
}

func NewMessageHandler(repo repository.Repository) *MessageHandler {
	return &MessageHandler{repo: repo}
}

func toModelMessage(m db.Message) models.Message {
	return models.Message{
		ID:          m.ID,
		SenderID:    m.SenderID,
		RecipientID: m.RecipientID,
		Content:     m.Content,
		CreatedAt:   m.CreatedAt,
	}
}

func (h *MessageHandler) requireFriend(w http.ResponseWriter, userID, otherID int64) bool {
	friendship, err := h.repo.GetFriendship(userID, otherID)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			http.Error(w, "you are not friends with this user", http.StatusForbidden)
			return false
		}
		http.Error(w, "server error", http.StatusInternalServerError)
		return false
	}
	if friendship.Status != "accepted" {
		http.Error(w, "you are not friends with this user", http.StatusForbidden)
		return false
	}
	return true
}

func (h *MessageHandler) ListConversation(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	otherID, err := strconv.ParseInt(r.PathValue("user_id"), 10, 64)
	if err != nil {
		http.Error(w, "invalid user id", http.StatusBadRequest)
		return
	}
	if !h.requireFriend(w, userID, otherID) {
		return
	}

	rows, err := h.repo.ListConversation(userID, otherID, conversationPageSize)
	if err != nil {
		http.Error(w, "server error", http.StatusInternalServerError)
		return
	}

	messages := make([]models.Message, 0, len(rows))
	for _, row := range rows {
		messages = append(messages, toModelMessage(row))
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(messages)
}
