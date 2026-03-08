package handlers

import "net/http"

// Handler interface for all HTTP handlers
type Handler interface {
	ServeHTTP(w http.ResponseWriter, r *http.Request)
}
