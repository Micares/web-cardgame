package handlers

import (
	"log"
	"net/http"
	"strings"

	"github.com/Micares/web-cardgame/internal/middleware"
	ws "github.com/Micares/web-cardgame/internal/websocket"
	"github.com/gorilla/websocket"
)

type WebSocketHandler struct {
	hub      *ws.Hub
	upgrader websocket.Upgrader
}

// NewWebSocketHandler builds the handler. allowedOrigins restricts the WS handshake's
// Origin header the same way middleware.NewCORSMiddleware restricts REST calls; an
// empty list falls back to allowing any origin (dev-friendly default).
func NewWebSocketHandler(hub *ws.Hub, allowedOrigins []string) *WebSocketHandler {
	allowed := make(map[string]bool, len(allowedOrigins))
	for _, o := range allowedOrigins {
		allowed[o] = true
	}
	permissive := len(allowed) == 0
	if permissive {
		log.Println("WebSocket: no FRONTEND_ORIGIN configured, allowing any origin (set FRONTEND_ORIGIN in production)")
	}

	return &WebSocketHandler{
		hub: hub,
		upgrader: websocket.Upgrader{
			ReadBufferSize:  1024,
			WriteBufferSize: 1024,
			CheckOrigin: func(r *http.Request) bool {
				if permissive {
					return true
				}
				return allowed[r.Header.Get("Origin")]
			},
		},
	}
}

func (h *WebSocketHandler) ServeWS(w http.ResponseWriter, r *http.Request) {
	userID, ok := userIDFromRequest(r)
	if !ok {
		h.reject(w, r, ws.CloseUnauthorized, "unauthorized")
		return
	}

	roomID := r.PathValue("id_room")
	if roomID == "" {
		http.Error(w, "missing room id", http.StatusBadRequest)
		return
	}
	// Personal chat rooms are only joinable via /ws/me as their owner; answering
	// "not found" here also hides whether that user's chat is currently open.
	if ws.IsPersonalRoomID(roomID) {
		h.reject(w, r, ws.CloseRoomNotFound, "room not found")
		return
	}
	if _, exists := h.hub.GetRoom(roomID); !exists {
		// e.g. the match ended, or the server restarted and lost its in-memory rooms
		h.reject(w, r, ws.CloseRoomNotFound, "room not found")
		return
	}
	conn, err := h.upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Printf("websocket upgrade error: %v", err)
		return
	}

	h.hub.Connect(conn, userID, roomID)
}

func (h *WebSocketHandler) reject(w http.ResponseWriter, r *http.Request, code int, reason string) {
	conn, err := h.upgrader.Upgrade(w, r, nil)
	if err != nil {
		return // Upgrade has already written an HTTP error response
	}
	ws.CloseWith(conn, code, reason)
}

// ServeChatWS connects the authenticated user to their personal chat room,
// creating it on first connect (unlike game rooms, which must already exist
// - a chat room has no game.State and isn't tied to a room ID from the URL).
func (h *WebSocketHandler) ServeChatWS(w http.ResponseWriter, r *http.Request) {
	userID, ok := userIDFromRequest(r)
	if !ok {
		h.reject(w, r, ws.CloseUnauthorized, "unauthorized")
		return
	}

	roomID := ws.PersonalRoomID(userID)
	h.hub.CreateRoom(roomID, false)

	conn, err := h.upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Printf("websocket upgrade error: %v", err)
		return
	}

	h.hub.Connect(conn, userID, roomID)
}

// userIDFromRequest resolves the caller's userID either from the request context
// (set by middleware.AuthMiddleware, though the /ws route isn't wrapped by it) or,
// since a browser WebSocket handshake can't carry a custom Authorization header,
// from a ?token= query parameter — both paths share middleware.ParseJWT.
func userIDFromRequest(r *http.Request) (int64, bool) {
	if id, ok := r.Context().Value(middleware.UserIDKey).(int64); ok {
		return id, true
	}

	rawToken := r.URL.Query().Get("token")
	if rawToken == "" {
		authHeader := r.Header.Get("Authorization")
		parts := strings.SplitN(authHeader, " ", 2)
		if len(parts) == 2 && strings.EqualFold(parts[0], "Bearer") {
			rawToken = parts[1]
		}
	}
	if rawToken == "" {
		return 0, false
	}

	userID, err := middleware.ParseJWT(rawToken)
	if err != nil {
		return 0, false
	}
	return userID, true
}
