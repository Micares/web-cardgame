package handlers

import (
	"database/sql"
	"errors"
	"log"
	"net/http"
	"strings"
	"time"

	"github.com/Micares/web-cardgame/internal/middleware"
	"github.com/Micares/web-cardgame/internal/models"
	"github.com/Micares/web-cardgame/internal/repository"
	"github.com/Micares/web-cardgame/internal/services"
)

type UserHandler struct {
	repo       repository.Repository
	imageStore *services.ImageStore
	auth       *services.AuthService
}

func NewUserHandler(repo repository.Repository, imageStore *services.ImageStore, auth *services.AuthService) *UserHandler {
	return &UserHandler{repo: repo, imageStore: imageStore, auth: auth}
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
	previous, err := h.repo.GetUserByID(userID)
	if serverErr(w, err) {
		return
	}

	// ParseMultipartForm's limit only caps memory (the rest spills to disk),
	// so cap the body itself; the extra 64KB is room for the multipart framing.
	r.Body = http.MaxBytesReader(w, r.Body, maxAvatarBytes+64<<10)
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
	deleteReplacedAsset(r.Context(), h.imageStore, previous.AvatarUrl, url)

	writeJSON(w, http.StatusOK, toModelUser(user))
}

func (h *UserHandler) GetUserProfile(w http.ResponseWriter, r *http.Request) {
	viewerID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	targetID, ok := parseIDParam(w, r, "id", "user id")
	if !ok {
		return
	}

	user, err := h.repo.GetUserByID(targetID)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			http.Error(w, "user not found", http.StatusNotFound)
			return
		}
		serverErr(w, err)
		return
	}

	profile := models.UserProfile{
		ID:         user.ID,
		Username:   user.Username,
		Elo:        user.Elo,
		AvatarURL:  nullStringPtr(user.AvatarUrl),
		Friendship: h.friendshipStatus(viewerID, targetID),
	}

	writeJSON(w, http.StatusOK, profile)
}

func (h *UserHandler) UpdateProfile(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}

	req, ok := decodeJSON[models.UpdateProfileRequest](w, r)
	if !ok {
		return
	}
	req.Email = normalizeEmail(req.Email)
	req.Username = strings.TrimSpace(req.Username)
	if req.Username == "" || req.Email == "" {
		http.Error(w, "username and email are required", http.StatusBadRequest)
		return
	}
	if msg := validateAccountFields(req.Username, req.Email); msg != "" {
		http.Error(w, msg, http.StatusBadRequest)
		return
	}

	dbUser, err := h.repo.UpdateUser(userID, req.Username, req.Email)
	if err != nil {
		if strings.Contains(err.Error(), "unique constraint") {
			http.Error(w, "email or username already exists", http.StatusConflict)
			return
		}
		http.Error(w, "could not update profile", http.StatusInternalServerError)
		return
	}

	writeJSON(w, http.StatusOK, toModelUser(dbUser))
}

func (h *UserHandler) ChangePassword(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}

	req, ok := decodeJSON[models.ChangePasswordRequest](w, r)
	if !ok {
		return
	}
	if msg := validatePassword(req.NewPassword); msg != "" {
		http.Error(w, msg, http.StatusBadRequest)
		return
	}

	dbUser, err := h.repo.GetUserByID(userID)
	if serverErr(w, err) {
		return
	}
	if !h.auth.CheckPassword(req.CurrentPassword, dbUser.PasswordHash) {
		http.Error(w, "incorrect current password", http.StatusUnauthorized)
		return
	}

	hash, err := h.auth.HashPassword(req.NewPassword)
	if serverErr(w, err) {
		return
	}
	if err := h.repo.UpdateUserPassword(userID, hash); err != nil {
		http.Error(w, "could not update password", http.StatusInternalServerError)
		return
	}

	writeJSON(w, http.StatusOK, struct {
		Message string `json:"message"`
	}{"Mot de passe mis à jour."})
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

// DeleteAccount permanently erases the caller's account (GDPR art. 17).
// The password is required again so a stolen session token alone cannot wipe
// the account. Decks, friendships, messages and game participations go with
// it through ON DELETE CASCADE.
func (h *UserHandler) DeleteAccount(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	req, ok := decodeJSON[models.DeleteAccountRequest](w, r)
	if !ok {
		return
	}

	dbUser, err := h.repo.GetUserByID(userID)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			http.Error(w, "user not found", http.StatusNotFound)
			return
		}
		serverErr(w, err)
		return
	}
	if !h.auth.CheckPassword(req.Password, dbUser.PasswordHash) {
		http.Error(w, "incorrect password", http.StatusUnauthorized)
		return
	}

	if err := h.repo.DeleteUser(userID); err != nil {
		http.Error(w, "could not delete account", http.StatusInternalServerError)
		return
	}

	// The account is already gone; a leftover file is worth a log line, not a failed request.
	if h.imageStore != nil && dbUser.AvatarUrl.Valid {
		if err := h.imageStore.DeleteAsset(r.Context(), dbUser.AvatarUrl.String); err != nil {
			log.Printf("users: could not delete avatar of deleted user %d: %v", userID, err)
		}
	}

	w.WriteHeader(http.StatusNoContent)
}

type exportDeckCard struct {
	Name     string `json:"name"`
	Quantity int32  `json:"quantity"`
}

type exportDeck struct {
	Name      string           `json:"name"`
	Type      string           `json:"type"`
	CreatedAt time.Time        `json:"created_at"`
	Cards     []exportDeckCard `json:"cards"`
}

type exportMessage struct {
	Direction string    `json:"direction"` // "sent" or "received"
	OtherUser int64     `json:"other_user_id"`
	Content   string    `json:"content"`
	CreatedAt time.Time `json:"created_at"`
}

type exportFriend struct {
	Username string `json:"username"`
	Status   string `json:"status"`
}

type accountExport struct {
	ExportedAt time.Time       `json:"exported_at"`
	Account    models.User     `json:"account"`
	Decks      []exportDeck    `json:"decks"`
	Friends    []exportFriend  `json:"friends"`
	Messages   []exportMessage `json:"messages"`
}

// ExportData returns everything the service stores about the caller as JSON
// (GDPR art. 15 and 20). Credentials (password hash, tokens) are left out on purpose.
func (h *UserHandler) ExportData(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}

	dbUser, err := h.repo.GetUserByID(userID)
	if serverErr(w, err) {
		return
	}

	decks, err := h.repo.ListDecksByUser(userID)
	if serverErr(w, err) {
		return
	}
	out := accountExport{
		ExportedAt: time.Now().UTC(),
		Account:    toModelUser(dbUser),
		Decks:      make([]exportDeck, 0, len(decks)),
		Friends:    []exportFriend{},
		Messages:   []exportMessage{},
	}
	for _, d := range decks {
		rows, err := h.repo.ListCardsByDeck(d.ID)
		if serverErr(w, err) {
			return
		}
		deck := exportDeck{Name: d.Name, Type: d.Type, CreatedAt: d.CreatedAt, Cards: make([]exportDeckCard, len(rows))}
		for i, row := range rows {
			deck.Cards[i] = exportDeckCard{Name: row.Name, Quantity: row.Quantity}
		}
		out.Decks = append(out.Decks, deck)
	}

	friendships, err := h.repo.ListFriendshipsWithUsers(userID)
	if serverErr(w, err) {
		return
	}
	for _, f := range friendships {
		other := f.Username1
		if f.UserID1 == userID {
			other = f.Username2
		}
		out.Friends = append(out.Friends, exportFriend{Username: other, Status: f.Status})
	}

	messages, err := h.repo.ListMessagesByUser(userID)
	if serverErr(w, err) {
		return
	}
	for _, m := range messages {
		msg := exportMessage{Direction: "received", OtherUser: m.SenderID, Content: m.Content, CreatedAt: m.CreatedAt}
		if m.SenderID == userID {
			msg.Direction, msg.OtherUser = "sent", m.RecipientID
		}
		out.Messages = append(out.Messages, msg)
	}

	w.Header().Set("Content-Disposition", `attachment; filename="mes-donnees.json"`)
	writeJSON(w, http.StatusOK, out)
}
