package handlers

import (
	"encoding/json"
	"net/http"
	"strconv"
	"strings"
)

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
