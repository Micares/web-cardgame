package websocket

import (
	"log"
	"strconv"
	"sync"
	"time"

	"github.com/Micares/web-cardgame/internal/repository"
	"github.com/gorilla/websocket"
)

// PersonalRoomID names the per-user room a chat connection joins - not tied
// to any game, created on demand the first time a user opens the chat.
func PersonalRoomID(userID int64) string {
	return "user:" + strconv.FormatInt(userID, 10)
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
	rooms      map[string]*Room // roomID -> Room
	clients    map[*Client]bool
	broadcast  chan []byte
	register   chan *Client
	unregister chan *Client
	repo       repository.Repository
}

func newHub(repo repository.Repository) *Hub {
	return &Hub{
		rooms:      make(map[string]*Room),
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
	h.register <- c
	if room, ok := h.GetRoom(roomID); ok {
		if !room.Join(c) {
			// second check: the room may have self-removed
			log.Printf("room %s no longer available for client %d", roomID, userID)
		}
	}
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

			// Get a writer for the next message
			w, err := c.conn.NextWriter(websocket.TextMessage)
			if err != nil {
				return
			}
			w.Write(message)

			// Batch any queued messages into the same WebSocket frame
			// This improves performance when messages arrive faster than we send
			n := len(c.send)
			for i := 0; i < n; i++ {
				w.Write([]byte{'\n'})
				w.Write(<-c.send)
			}

			if err := w.Close(); err != nil {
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
