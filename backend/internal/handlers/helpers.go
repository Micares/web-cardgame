package handlers

import (
	"context"
	"database/sql"
	"encoding/json"
	"log"
	"net/http"
	"strconv"
	"strings"
	"unicode/utf8"

	"github.com/Micares/web-cardgame/internal/services"
)

// deleteReplacedAsset removes the stored file a new upload replaced. The new
// URL is already saved by then, so a failure only leaves an orphan file behind.
func deleteReplacedAsset(ctx context.Context, store *services.ImageStore, previous sql.NullString, current string) {
	if !previous.Valid || previous.String == "" || previous.String == current {
		return
	}
	if err := store.DeleteAsset(ctx, previous.String); err != nil {
		log.Printf("storage: could not delete replaced file %s: %v", previous.String, err)
	}
}

// parseIDParam extracts an int64 path parameter, writing a 400 response and
// returning ok=false if it's missing or not a valid integer.
func parseIDParam(w http.ResponseWriter, r *http.Request, param, label string) (int64, bool) {
	id, err := strconv.ParseInt(r.PathValue(param), 10, 64)
	if err != nil {
		http.Error(w, "invalid "+label, http.StatusBadRequest)
		return 0, false
	}
	return id, true
}

// decodeJSON decodes the request body into a T, writing a 400 response and
// returning ok=false if the body is missing or malformed.
func decodeJSON[T any](w http.ResponseWriter, r *http.Request) (T, bool) {
	var v T
	if err := json.NewDecoder(r.Body).Decode(&v); err != nil {
		http.Error(w, "invalid request body", http.StatusBadRequest)
		return v, false
	}
	return v, true
}

// writeJSON writes v as a JSON response with the given status code.
func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(v)
}

// serverErr writes a generic 500 if err is non-nil and reports whether it did
func serverErr(w http.ResponseWriter, err error) bool {
	if err != nil {
		http.Error(w, "server error", http.StatusInternalServerError)
		return true
	}
	return false
}

func normalizeEmail(email string) string {
	return strings.ToLower(strings.TrimSpace(email))
}

const (
	minPasswordLen = 6
	maxPasswordLen = 72 // bytes; bcrypt rejects anything longer
	minUsernameLen = 3
	maxUsernameLen = 50  // users.username is VARCHAR(50)
	maxEmailLen    = 255 // users.email is VARCHAR(255)
)

func validatePassword(password string) string {
	if len(password) < minPasswordLen {
		return "password must be at least 6 characters"
	}
	if len(password) > maxPasswordLen {
		return "password must be at most 72 bytes"
	}
	return ""
}

func validateAccountFields(username, email string) string {
	if n := utf8.RuneCountInString(username); n < minUsernameLen || n > maxUsernameLen {
		return "username must be between 3 and 50 characters"
	}
	if utf8.RuneCountInString(email) > maxEmailLen {
		return "email must be at most 255 characters"
	}
	return ""
}
