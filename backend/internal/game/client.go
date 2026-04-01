package game

import (
	"log"
	"time"

	"github.com/gorilla/websocket"
)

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

// Hub maintains the set of active clients and broadcasts messages
type Hub struct {
	// Registered clients - using a map for O(1) lookups
	clients map[*Client]bool

	// Inbound messages from clients to broadcast
	broadcast chan []byte

	// Register requests from new clients
	register chan *Client

	// Unregister requests from disconnecting clients
	unregister chan *Client
}

// newHub creates a new Hub instance
func newHub() *Hub {
	return &Hub{
		broadcast:  make(chan []byte),
		register:   make(chan *Client),
		unregister: make(chan *Client),
		clients:    make(map[*Client]bool),
	}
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
			// Remove client if it exists
			if _, ok := h.clients[client]; ok {
				delete(h.clients, client)
				close(client.send)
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
	// Ensure cleanup happens when this goroutine exits
	defer func() {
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

		// Process the message - in this example, we broadcast to all clients
		c.hub.broadcast <- message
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
