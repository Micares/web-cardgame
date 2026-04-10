package websocket

import "log"

type Room struct {
	ID         string
	clients    map[*Client]bool
	register   chan *Client
	unregister chan *Client
	broadcast  chan []byte
	// TODO [WCG-12]: game state goes here (deck, hands, turn, phase, etc.)
}

func NewRoom(id string) *Room {
	return &Room{
		ID:         id,
		clients:    make(map[*Client]bool),
		register:   make(chan *Client),
		unregister: make(chan *Client),
		broadcast:  make(chan []byte),
	}
}

// Run starts the room's event loop — call this in a goroutine.
func (r *Room) Run() {
	for {
		select {
		case client := <-r.register:
			r.clients[client] = true
			log.Printf("[room %s] client joined. total: %d", r.ID, len(r.clients))

		case client := <-r.unregister:
			if _, ok := r.clients[client]; ok {
				delete(r.clients, client)
				close(client.send)
				log.Printf("[room %s] client left. total: %d", r.ID, len(r.clients))
			}

		case msg := <-r.broadcast:
			for client := range r.clients {
				select {
				case client.send <- msg:
				default:
					// Client's buffer is full — drop it and clean up.
					close(client.send)
					delete(r.clients, client)
				}
			}
		}
	}
}

// Join enqueues a client registration (goroutine-safe).
func (r *Room) Join(c *Client) {
	r.register <- c
}

// Leave enqueues a client removal (goroutine-safe).
func (r *Room) Leave(c *Client) {
	r.unregister <- c
}

// Broadcast enqueues a message to all clients in the room (goroutine-safe).
func (r *Room) Broadcast(msg []byte) {
	r.broadcast <- msg
}

// SendTo sends a message to a specific client in the room (goroutine-safe).
func (r *Room) SendTo(userID int64, msg []byte) {
	for client := range r.clients {
		if client.userID == userID {
			select {
			case client.send <- msg:
			default:
				close(client.send)
				delete(r.clients, client)
			}
			return
		}
	}
}
