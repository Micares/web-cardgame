package handlers

import (
	"database/sql"
	"encoding/json"
	"net/http"
	"strings"

	db "github.com/Micares/web-cardgame/database/generated"
	"github.com/Micares/web-cardgame/internal/models"
	"github.com/Micares/web-cardgame/internal/repository"
	"github.com/Micares/web-cardgame/internal/services"
)

type AuthHandler struct {
	repo repository.Repository
	auth *services.AuthService
}

//TODO [KAN-4]: add more handlers for game logic, user profile, etc.

func NewAuthHandler(repo repository.Repository, auth *services.AuthService) *AuthHandler {
	return &AuthHandler{repo: repo, auth: auth}
}

func toModelUser(u db.User) models.User {
	return models.User{
		ID:        u.ID,
		Username:  u.Username,
		Email:     u.Email,
		Role:      u.Role,
		Elo:       u.Elo,
		AvatarURL: nullStringPtr(u.AvatarUrl),
	}
}

// nullStringPtr turns a nullable DB string into an omit-when-absent *string.
func nullStringPtr(ns sql.NullString) *string {
	if !ns.Valid {
		return nil
	}
	return &ns.String
}

func (h *AuthHandler) Register(w http.ResponseWriter, r *http.Request) {
	var req models.RegisterRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "invalid request body", http.StatusBadRequest)
		return
	}

	if req.Username == "" || req.Email == "" || req.Password == "" {
		http.Error(w, "username, email and password are required", http.StatusBadRequest)
		return
	}

	hash, err := h.auth.HashPassword(req.Password)
	if err != nil {
		http.Error(w, "server error", http.StatusInternalServerError)
		return
	}

	dbUser, err := h.repo.CreateUser(req.Username, req.Email, hash)
	if err != nil {
		if strings.Contains(err.Error(), "unique constraint") {
			http.Error(w, "email or username already exists", http.StatusConflict)
			return
		}
		http.Error(w, "could not create user", http.StatusInternalServerError)
		return
	}

	token, err := h.auth.GenerateToken(dbUser.ID)
	if err != nil {
		http.Error(w, "server error", http.StatusInternalServerError)
		return
	}

	resp := models.AuthResponse{
		Token: token,
		User:  toModelUser(dbUser),
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(resp)
}

func (h *AuthHandler) Login(w http.ResponseWriter, r *http.Request) {
	var req models.LoginRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "invalid request body", http.StatusBadRequest)
		return
	}

	if req.Email == "" || req.Password == "" {
		http.Error(w, "email and password are required", http.StatusBadRequest)
		return
	}

	dbUser, err := h.repo.GetUserByEmail(req.Email)
	if err != nil {
		http.Error(w, "invalid email or password", http.StatusUnauthorized)
		return
	}

	if !h.auth.CheckPassword(req.Password, dbUser.PasswordHash) {
		http.Error(w, "invalid email or password", http.StatusUnauthorized)
		return
	}

	token, err := h.auth.GenerateToken(dbUser.ID)
	if err != nil {
		http.Error(w, "server error", http.StatusInternalServerError)
		return
	}

	resp := models.AuthResponse{
		Token: token,
		User:  toModelUser(dbUser),
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(resp)
}
