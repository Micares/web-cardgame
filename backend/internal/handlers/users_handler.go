package handlers

import (
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
	"strings"

	"github.com/Micares/web-cardgame/internal/middleware"
	"github.com/Micares/web-cardgame/internal/models"
	"github.com/Micares/web-cardgame/internal/repository"
	"github.com/Micares/web-cardgame/internal/storage"
)

type UserHandler struct {
	repo       repository.Repository
	imageStore *storage.ImageStore
}

func NewUserHandler(repo repository.Repository, imageStore *storage.ImageStore) *UserHandler {
	return &UserHandler{repo: repo, imageStore: imageStore}
}

// maxAvatarBytes is the size limit for an uploaded profile picture (4MB).
const maxAvatarBytes = 4 << 20

func (h *UserHandler) UploadAvatar(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	if h.imageStore == nil {
		http.Error(w, "image storage is not configured", http.StatusServiceUnavailable)
		return
	}

	if err := r.ParseMultipartForm(maxAvatarBytes); err != nil {
		http.Error(w, "upload too large or invalid", http.StatusBadRequest)
		return
	}
	file, header, err := r.FormFile("avatar")
	if err != nil {
		http.Error(w, "avatar file is required", http.StatusBadRequest)
		return
	}
	defer file.Close()

	contentType := header.Header.Get("Content-Type")
	if !strings.HasPrefix(contentType, "image/") {
		http.Error(w, "avatar must be an image", http.StatusBadRequest)
		return
	}

	url, err := h.imageStore.UploadUserAvatar(r.Context(), userID, header.Filename, contentType, header.Size, file)
	if err != nil {
		http.Error(w, "could not upload avatar", http.StatusInternalServerError)
		return
	}

	user, err := h.repo.UpdateUserAvatar(userID, url)
	if err != nil {
		http.Error(w, "could not save avatar", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(toModelUser(user))
}

func (h *UserHandler) GetUserProfile(w http.ResponseWriter, r *http.Request) {
	viewerID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	targetID, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		http.Error(w, "invalid user id", http.StatusBadRequest)
		return
	}

	user, err := h.repo.GetUserByID(targetID)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			http.Error(w, "user not found", http.StatusNotFound)
			return
		}
		http.Error(w, "server error", http.StatusInternalServerError)
		return
	}

	profile := models.UserProfile{
		ID:         user.ID,
		Username:   user.Username,
		Elo:        user.Elo,
		AvatarURL:  nullStringPtr(user.AvatarUrl),
		Friendship: h.friendshipStatus(viewerID, targetID),
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(profile)
}

func (h *UserHandler) friendshipStatus(viewerID, targetID int64) string {
	if viewerID == targetID {
		return "none"
	}
	fr, err := h.repo.GetFriendship(viewerID, targetID)
	if err != nil {
		return "none" // no row (or unreadable) - treat as strangers
	}
	switch {
	case fr.Status == "accepted":
		return "friends"
	case fr.Status == "pending" && fr.UserID1 == viewerID:
		return "request_sent"
	case fr.Status == "pending" && fr.UserID1 == targetID:
		return "request_received"
	default:
		return "none"
	}
}
