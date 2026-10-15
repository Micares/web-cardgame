package websocket

import (
	"crypto/rand"
	"log"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/Micares/web-cardgame/internal/repository"
	"github.com/gorilla/websocket"
)

const personalRoomPrefix = "user:"

// PersonalRoomID names the per-user room a chat connection joins - not tied
// to any game, created on demand the first time a user opens the chat.
func PersonalRoomID(userID int64) string {
	return personalRoomPrefix + strconv.FormatInt(userID, 10)
}

// IsPersonalRoomID reports whether roomID names someone's personal chat room.
// Those rooms are only reachable through /ws/me, never by ID.
func IsPersonalRoomID(roomID string) bool {
	return strings.HasPrefix(roomID, personalRoomPrefix)
}

const (
	// Time allowed to write a message to the client
	writeWait = 10 * time.Second

	// Time allowed to read the next pong message from the client
	pongWait = 60 * time.Second

	// Send pings to client with this period - must be less than pongWait
	pingPeriod = (pongWait * 9) / 10

	// Maximum message size allowed from client - prevents memory exhaustion attacks
	maxMessageSize = 512 * 1024 // 512KB
)
const (
	CloseUnauthorized = 4401
	CloseRoomNotFound = 4404
)

// CloseWith sends a close frame carrying code and reason, then drops the connection.
func CloseWith(conn *websocket.Conn, code int, reason string) {
	conn.WriteControl(websocket.CloseMessage, websocket.FormatCloseMessage(code, reason), time.Now().Add(writeWait))
	conn.Close()
}

type Client struct {
	hub    *Hub
	conn   *websocket.Conn
	userID int64
	roomID string
	send   chan []byte // channel pour envoyer des messages
}

// Hub maintains the set of active clients and all active rooms.
type Hub struct {
	roomsMu    sync.RWMutex
	rooms      map[string]*Room  // roomID -> Room
	joinCodes  map[string]string // private-room join code -> roomID, guarded by roomsMu
	clients    map[*Client]bool
	broadcast  chan []byte
	register   chan *Client
	unregister chan *Client
	repo       repository.Repository
}

func newHub(repo repository.Repository) *Hub {
	return &Hub{
		rooms:      make(map[string]*Room),
		joinCodes:  make(map[string]string),
		clients:    make(map[*Client]bool),
		broadcast:  make(chan []byte),
		register:   make(chan *Client),
		unregister: make(chan *Client),
		repo:       repo,
	}
}

// NewHub creates a new Hub. Call hub.Run() in a goroutine. repo is handed down to
// every Room it creates, so a Room can record the winner (SetGameWinner) once a match ends.
func NewHub(repo repository.Repository) *Hub {
	return newHub(repo)
}

// Run starts the hub's event loop — call this in a goroutine.
func (h *Hub) Run() {
	h.run()
}

// Connect registers a new WebSocket connection to the given room and starts its read/write pumps.
func (h *Hub) Connect(conn *websocket.Conn, userID int64, roomID string) {
	c := &Client{
		hub:    h,
		conn:   conn,
		userID: userID,
		roomID: roomID,
		send:   make(chan []byte, 256),
	}
	room, ok := h.GetRoom(roomID)
	if !ok || !room.Join(c) {
		log.Printf("room %s no longer available for client %d", roomID, userID)
		CloseWith(conn, CloseRoomNotFound, "room not found")
		return
	}
	h.register <- c
	go c.writePump()
	go c.readPump()
}

// CreateRoom creates a new Room, registers it in the Hub, and starts its run loop.
// Returns the existing room if the ID is already taken.
func (h *Hub) CreateRoom(id string, ranked bool) *Room {
	h.roomsMu.Lock()
	defer h.roomsMu.Unlock()

	if room, exists := h.rooms[id]; exists {
		return room
	}
	room := NewRoom(id, h.repo, ranked)
	room.hub = h
	h.rooms[id] = room
	go room.Run()
	return room
}

// GetRoom returns the room for the given ID, or false if it doesn't exist.
func (h *Hub) GetRoom(id string) (*Room, bool) {
	h.roomsMu.RLock()
	defer h.roomsMu.RUnlock()

	room, ok := h.rooms[id]
	return room, ok
}

func (h *Hub) RemoveRoom(id string) {
	h.roomsMu.Lock()
	defer h.roomsMu.Unlock()
	delete(h.rooms, id)
	for code, roomID := range h.joinCodes {
		if roomID == id {
			delete(h.joinCodes, code)
		}
	}
}

// joinCodeAlphabet leaves out look-alike characters (0/O, 1/I/L) so a code
// read aloud or copied by hand is hard to get wrong.
const joinCodeAlphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"

const joinCodeLength = 6

// CreatePrivateRoom creates the room like CreateRoom and also generates the
// unique join code players must enter to join it. The code lives as long as the room.
func (h *Hub) CreatePrivateRoom(id string) (*Room, string) {
	room := h.CreateRoom(id, false)

	h.roomsMu.Lock()
	defer h.roomsMu.Unlock()
	for {
		code := randomJoinCode()
		if _, taken := h.joinCodes[code]; !taken {
			h.joinCodes[code] = id
			return room, code
		}
	}
}

// RoomIDForCode resolves a private-room join code (case-insensitive) to its room ID.
func (h *Hub) RoomIDForCode(code string) (string, bool) {
	h.roomsMu.RLock()
	defer h.roomsMu.RUnlock()
	id, ok := h.joinCodes[strings.ToUpper(strings.TrimSpace(code))]
	return id, ok
}

func randomJoinCode() string {
	buf := make([]byte, joinCodeLength)
	if _, err := rand.Read(buf); err != nil {
		panic("crypto/rand unavailable: " + err.Error())
	}
	for i, b := range buf {
		buf[i] = joinCodeAlphabet[int(b)%len(joinCodeAlphabet)]
	}
	return string(buf)
}

// run starts the hub's main loop - call this in a goroutine
func (h *Hub) run() {
	for {
		select {
		case client := <-h.register:
			// Add new client to the map
			h.clients[client] = true
			log.Printf("Client connected. Total clients: %d", len(h.clients))

		case client := <-h.unregister:
			// Remove client if it exists. Note: client.send is closed by Room.Leave,
			// not here — the Room is what actually writes to it (Broadcast/SendTo),
			// so closing it in both places would panic with "close of closed channel".
			if _, ok := h.clients[client]; ok {
				delete(h.clients, client)
				log.Printf("Client disconnected. Total clients: %d", len(h.clients))
			}

		case message := <-h.broadcast:
			// Send message to all connected clients
			for client := range h.clients {
				select {
				case client.send <- message:
					// Message queued successfully
				default:
					// Client's send buffer is full - assume it's dead
					close(client.send)
					delete(h.clients, client)
				}
			}
		}
	}
}

func (c *Client) readPump() {
	// Ensure cleanup happens when this goroutine exits.
	// Order matters: leave the room first (Room.Leave closes client.send),
	// then unregister from the hub (which no longer closes client.send itself).
	defer func() {
		if room, ok := c.hub.GetRoom(c.roomID); ok {
			room.Leave(c)
		}
		c.hub.unregister <- c
		c.conn.Close()
	}()

	// Configure connection limits
	c.conn.SetReadLimit(maxMessageSize)
	c.conn.SetReadDeadline(time.Now().Add(pongWait))

	// Reset the read deadline every time we receive a pong
	c.conn.SetPongHandler(func(string) error {
		c.conn.SetReadDeadline(time.Now().Add(pongWait))
		return nil
	})

	// Main read loop
	for {
		_, message, err := c.conn.ReadMessage()
		if err != nil {
			// Check if this is a normal close
			if websocket.IsUnexpectedCloseError(err, websocket.CloseGoingAway, websocket.CloseAbnormalClosure) {
				log.Printf("Unexpected close error: %v", err)
			}
			break
		}

		if room, ok := c.hub.GetRoom(c.roomID); ok {
			room.Dispatch(c, message)
		}
	}
}

// writePump sends messages to the WebSocket connection
func (c *Client) writePump() {
	// Create a ticker for sending periodic pings
	ticker := time.NewTicker(pingPeriod)
	defer func() {
		ticker.Stop()
		c.conn.Close()
	}()

	for {
		select {
		case message, ok := <-c.send:
			// Set write deadline for every write operation
			c.conn.SetWriteDeadline(time.Now().Add(writeWait))

			if !ok {
				// The hub closed the channel - send close message
				c.conn.WriteMessage(websocket.CloseMessage, []byte{})
				return
			}

			// One message per frame: the client JSON.parses each frame whole
			if err := c.conn.WriteMessage(websocket.TextMessage, message); err != nil {
				return
			}

		case <-ticker.C:
			// Send periodic ping to keep connection alive
			c.conn.SetWriteDeadline(time.Now().Add(writeWait))
			if err := c.conn.WriteMessage(websocket.PingMessage, nil); err != nil {
				return
			}
		}
	}
}
