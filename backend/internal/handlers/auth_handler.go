package handlers

import (
	"database/sql"
	"errors"
	"log"
	"net/http"
	"strings"
	"time"

	db "github.com/Micares/web-cardgame/database/generated"
	"github.com/Micares/web-cardgame/internal/middleware"
	"github.com/Micares/web-cardgame/internal/models"
	"github.com/Micares/web-cardgame/internal/repository"
	"github.com/Micares/web-cardgame/internal/services"
)

const (
	verificationTokenTTL = 24 * time.Hour
	resetTokenTTL        = 1 * time.Hour
)

type AuthHandler struct {
	repo  repository.Repository
	auth  *services.AuthService
	email *services.EmailService
}

//TODO [KAN-4]: add more handlers for game logic, user profile, etc.

func NewAuthHandler(repo repository.Repository, auth *services.AuthService, email *services.EmailService) *AuthHandler {
	return &AuthHandler{repo: repo, auth: auth, email: email}
}

func toModelUser(u db.User) models.User {
	return models.User{
		ID:            u.ID,
		Username:      u.Username,
		Email:         u.Email,
		Role:          u.Role,
		Elo:           u.Elo,
		AvatarURL:     nullStringPtr(u.AvatarUrl),
		EmailVerified: u.EmailVerified,
	}
}

func (h *AuthHandler) sendVerificationEmail(userID int64, username, to string) {
	token, err := h.auth.GenerateOpaqueToken()
	if err != nil {
		log.Printf("auth: could not generate verification token for user %d: %v", userID, err)
		return
	}
	if err := h.repo.SetVerificationToken(userID, h.auth.HashToken(token), time.Now().Add(verificationTokenTTL)); err != nil {
		log.Printf("auth: could not store verification token for user %d: %v", userID, err)
		return
	}
	if err := h.email.SendVerificationEmail(to, username, token); err != nil {
		log.Printf("auth: could not send verification email to user %d: %v", userID, err)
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
	req, ok := decodeJSON[models.RegisterRequest](w, r)
	if !ok {
		return
	}
	req.Email = normalizeEmail(req.Email)
	req.Username = strings.TrimSpace(req.Username)

	if req.Username == "" || req.Email == "" || req.Password == "" {
		http.Error(w, "username, email and password are required", http.StatusBadRequest)
		return
	}
	if msg := validateAccountFields(req.Username, req.Email); msg != "" {
		http.Error(w, msg, http.StatusBadRequest)
		return
	}
	if msg := validatePassword(req.Password); msg != "" {
		http.Error(w, msg, http.StatusBadRequest)
		return
	}

	if !req.AcceptTerms || !req.IsOver13 {
		http.Error(w, "you must accept the terms and be at least 13 years old", http.StatusBadRequest)
		return
	}

	hash, err := h.auth.HashPassword(req.Password)
	if serverErr(w, err) {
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
	if serverErr(w, err) {
		return
	}

	h.sendVerificationEmail(dbUser.ID, dbUser.Username, dbUser.Email)

	resp := models.AuthResponse{
		Token: token,
		User:  toModelUser(dbUser),
	}

	writeJSON(w, http.StatusCreated, resp)
}

func (h *AuthHandler) Login(w http.ResponseWriter, r *http.Request) {
	req, ok := decodeJSON[models.LoginRequest](w, r)
	if !ok {
		return
	}
	req.Email = normalizeEmail(req.Email)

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
	if serverErr(w, err) {
		return
	}

	resp := models.AuthResponse{
		Token: token,
		User:  toModelUser(dbUser),
	}

	writeJSON(w, http.StatusOK, resp)
}

var forgotPasswordResponse = struct {
	Message string `json:"message"`
}{"Si un compte existe avec cette adresse, un email de réinitialisation a été envoyé."}

func (h *AuthHandler) ForgotPassword(w http.ResponseWriter, r *http.Request) {
	req, ok := decodeJSON[models.ForgotPasswordRequest](w, r)
	if !ok {
		return
	}
	req.Email = normalizeEmail(req.Email)
	if req.Email == "" {
		http.Error(w, "invalid request body", http.StatusBadRequest)
		return
	}

	if dbUser, err := h.repo.GetUserByEmail(req.Email); err == nil {
		token, err := h.auth.GenerateOpaqueToken()
		if err != nil {
			log.Printf("auth: could not generate reset token for user %d: %v", dbUser.ID, err)
		} else if err := h.repo.SetResetToken(dbUser.ID, h.auth.HashToken(token), time.Now().Add(resetTokenTTL)); err != nil {
			log.Printf("auth: could not store reset token for user %d: %v", dbUser.ID, err)
		} else if err := h.email.SendPasswordResetEmail(dbUser.Email, dbUser.Username, token); err != nil {
			log.Printf("auth: could not send reset email to user %d: %v", dbUser.ID, err)
		}
	}

	writeJSON(w, http.StatusOK, forgotPasswordResponse)
}

func (h *AuthHandler) ResetPassword(w http.ResponseWriter, r *http.Request) {
	req, ok := decodeJSON[models.ResetPasswordRequest](w, r)
	if !ok {
		return
	}
	if req.Token == "" {
		http.Error(w, "invalid request body", http.StatusBadRequest)
		return
	}
	if msg := validatePassword(req.NewPassword); msg != "" {
		http.Error(w, msg, http.StatusBadRequest)
		return
	}

	dbUser, err := h.repo.GetUserByResetTokenHash(h.auth.HashToken(req.Token))
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			http.Error(w, "invalid or expired token", http.StatusBadRequest)
			return
		}
		serverErr(w, err)
		return
	}

	hash, err := h.auth.HashPassword(req.NewPassword)
	if serverErr(w, err) {
		return
	}
	if err := h.repo.UpdateUserPassword(dbUser.ID, hash); err != nil {
		http.Error(w, "could not update password", http.StatusInternalServerError)
		return
	}

	writeJSON(w, http.StatusOK, struct {
		Message string `json:"message"`
	}{"Mot de passe mis à jour."})
}

func (h *AuthHandler) VerifyEmail(w http.ResponseWriter, r *http.Request) {
	req, ok := decodeJSON[models.VerifyEmailRequest](w, r)
	if !ok {
		return
	}
	if req.Token == "" {
		http.Error(w, "invalid request body", http.StatusBadRequest)
		return
	}

	dbUser, err := h.repo.VerifyEmailByTokenHash(h.auth.HashToken(req.Token))
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			http.Error(w, "invalid or expired token", http.StatusBadRequest)
			return
		}
		serverErr(w, err)
		return
	}

	writeJSON(w, http.StatusOK, toModelUser(dbUser))
}

func (h *AuthHandler) ResendVerification(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}

	dbUser, err := h.repo.GetUserByID(userID)
	if serverErr(w, err) {
		return
	}

	if dbUser.EmailVerified {
		writeJSON(w, http.StatusOK, struct {
			Message string `json:"message"`
		}{"Email déjà vérifié."})
		return
	}

	h.sendVerificationEmail(dbUser.ID, dbUser.Username, dbUser.Email)
	writeJSON(w, http.StatusOK, struct {
		Message string `json:"message"`
	}{"Email de vérification renvoyé."})
}
