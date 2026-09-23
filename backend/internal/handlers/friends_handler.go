package handlers

import (
	"database/sql"
	"errors"
	"net/http"
	"strings"

	db "github.com/Micares/web-cardgame/database/generated"
	"github.com/Micares/web-cardgame/internal/middleware"
	"github.com/Micares/web-cardgame/internal/models"
	"github.com/Micares/web-cardgame/internal/repository"
)

type FriendHandler struct {
	repo repository.Repository
}

func NewFriendHandler(repo repository.Repository) *FriendHandler {
	return &FriendHandler{repo: repo}
}

func (h *FriendHandler) ListFriends(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}

	rows, err := h.repo.ListFriendshipsWithUsers(userID)
	if err != nil {
		http.Error(w, "server error", http.StatusInternalServerError)
		return
	}

	friends := []models.Friend{}
	for _, row := range rows {
		if row.Status != "accepted" {
			continue
		}
		friends = append(friends, MyFriend(row, userID))
	}

	writeJSON(w, http.StatusOK, friends)
}

func (h *FriendHandler) ListFriendRequests(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}

	rows, err := h.repo.ListFriendshipsWithUsers(userID)
	if err != nil {
		http.Error(w, "server error", http.StatusInternalServerError)
		return
	}

	requests := []models.FriendRequest{}
	for _, row := range rows {
		if row.Status != "pending" {
			continue
		}
		direction := "incoming"
		if row.UserID1 == userID {
			direction = "outgoing"
		}
		other := MyFriend(row, userID)
		requests = append(requests, models.FriendRequest{
			UserID:    other.UserID,
			Username:  other.Username,
			Direction: direction,
		})
	}

	writeJSON(w, http.StatusOK, requests)
}

func MyFriend(row db.ListFriendshipsWithUsersRow, userID int64) models.Friend {
	if row.UserID1 == userID {
		return models.Friend{UserID: row.UserID2, Username: row.Username2}
	}
	return models.Friend{UserID: row.UserID1, Username: row.Username1}
}

func (h *FriendHandler) SendFriendRequest(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}

	req, ok := decodeJSON[models.SendFriendRequestBody](w, r)
	if !ok {
		return
	}
	username := strings.TrimSpace(req.Username)
	if username == "" {
		http.Error(w, "username is required", http.StatusBadRequest)
		return
	}

	target, err := h.repo.GetUserByUsername(username)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			http.Error(w, "user not found", http.StatusNotFound)
			return
		}
		http.Error(w, "server error", http.StatusInternalServerError)
		return
	}
	if target.ID == userID {
		http.Error(w, "cannot friend yourself", http.StatusBadRequest)
		return
	}

	existing, err := h.repo.GetFriendship(userID, target.ID)
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		http.Error(w, "server error", http.StatusInternalServerError)
		return
	}
	if err == nil {
		switch {
		case existing.Status == "accepted":
			http.Error(w, "already friends", http.StatusConflict)
			return
		case existing.Status == "pending" && existing.UserID1 == userID:
			http.Error(w, "friend request already sent", http.StatusConflict)
			return
		case existing.Status == "pending" && existing.UserID1 == target.ID:
			if _, err := h.repo.AcceptFriendRequest(target.ID, userID); err != nil {
				http.Error(w, "server error", http.StatusInternalServerError)
				return
			}
			writeJSON(w, http.StatusOK, models.Friend{UserID: target.ID, Username: target.Username})
			return
		default:
			http.Error(w, "unable to send friend request", http.StatusConflict)
			return
		}
	}

	if _, err := h.repo.CreateFriendRequest(userID, target.ID); err != nil {
		http.Error(w, "could not create friend request", http.StatusInternalServerError)
		return
	}

	writeJSON(w, http.StatusCreated, models.FriendRequest{UserID: target.ID, Username: target.Username, Direction: "outgoing"})
}

func (h *FriendHandler) AcceptFriendRequest(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	requesterID, ok := parseIDParam(w, r, "user_id", "user id")
	if !ok {
		return
	}

	if _, err := h.repo.AcceptFriendRequest(requesterID, userID); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			http.Error(w, "no pending request from this user", http.StatusNotFound)
			return
		}
		http.Error(w, "server error", http.StatusInternalServerError)
		return
	}

	requester, err := h.repo.GetUserByID(requesterID)
	if err != nil {
		http.Error(w, "server error", http.StatusInternalServerError)
		return
	}

	writeJSON(w, http.StatusOK, models.Friend{UserID: requester.ID, Username: requester.Username})
}

func (h *FriendHandler) RemoveFriend(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	otherID, ok := parseIDParam(w, r, "user_id", "user id")
	if !ok {
		return
	}

	if err := h.repo.DeleteFriendship(userID, otherID); err != nil {
		http.Error(w, "server error", http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusNoContent)
}

func (h *FriendHandler) SearchUsers(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}

	query := strings.TrimSpace(r.URL.Query().Get("q"))
	if query == "" {
		writeJSON(w, http.StatusOK, []models.UserSearchResult{})
		return
	}

	rows, err := h.repo.SearchUsersByUsername("%"+query+"%", userID)
	if err != nil {
		http.Error(w, "server error", http.StatusInternalServerError)
		return
	}

	results := make([]models.UserSearchResult, 0, len(rows))
	for _, row := range rows {
		results = append(results, models.UserSearchResult{ID: row.ID, Username: row.Username})
	}

	writeJSON(w, http.StatusOK, results)
}
