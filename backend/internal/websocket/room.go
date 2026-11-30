package websocket

import (
	"encoding/json"
	"fmt"
	"log"
	"math"
	"strconv"
	"strings"
	"time"

	"github.com/Micares/web-cardgame/internal/game"
	"github.com/Micares/web-cardgame/internal/models"
	"github.com/Micares/web-cardgame/internal/repository"
	"github.com/Micares/web-cardgame/internal/services"
)

type actionMessage struct {
	sender *Client
	raw    []byte
}

type stateRequest struct {
	state *game.State
	bots  []int64
	reply chan bool
}

type connectionQuery struct {
	userID int64
	reply  chan bool
}

type Room struct {
	ID             string
	hub            *Hub
	clients        map[*Client]bool
	register       chan *Client
	unregister     chan *Client
	broadcast      chan []byte
	actions        chan actionMessage
	setState       chan stateRequest
	queryConn      chan connectionQuery
	repo           repository.Repository
	state          *game.State
	phaseTimer     *time.Timer
	phaseDeadline  time.Time
	phaseTimeoutID uint64
	phaseSig       string
	phaseExpired   chan uint64
	ranked         bool
	closed         chan struct{}

	// bots are the seats played by the server-side AI (see game.BotStep).
	bots          map[int64]bool
	botTimer      *time.Timer
	botStepID     uint64
	botDue        chan uint64
	seenSpellSeq  int64
	seenCombatSeq int64
}

const phaseDuration = 60 * time.Second

func NewRoom(id string, repo repository.Repository, ranked bool) *Room {
	return &Room{
		ID:           id,
		clients:      make(map[*Client]bool),
		register:     make(chan *Client),
		unregister:   make(chan *Client),
		broadcast:    make(chan []byte),
		actions:      make(chan actionMessage),
		setState:     make(chan stateRequest),
		queryConn:    make(chan connectionQuery),
		repo:         repo,
		phaseExpired: make(chan uint64, 1),
		ranked:       ranked,
		closed:       make(chan struct{}),
		botDue:       make(chan uint64),
	}
}

// Run starts the room's event loop — call this in a goroutine. All game-state
// mutation happens inside this single goroutine, so it never needs a mutex.
func (r *Room) Run() {
	for {
		select {
		case client := <-r.register:
			r.clients[client] = true
			log.Printf("[room %s] client joined. total: %d", r.ID, len(r.clients))
			// A client connecting after the match has started (or reconnecting)
			// otherwise never hears about the game until the next action broadcast.
			if r.state != nil {
				if data, ok := r.marshalStateFor(client.userID); ok {
					r.sendRaw(client, data)
				}
			}

		case client := <-r.unregister:
			if _, ok := r.clients[client]; ok {
				delete(r.clients, client)
				close(client.send)
				log.Printf("[room %s] client left. total: %d", r.ID, len(r.clients))
				if r.state == nil {
					r.dropDisconnectedPlayer(client.userID)
				}
			}
			// If the room is now empty and there is no active match in progress, self-remove from the hub.
			if len(r.clients) == 0 && r.hub != nil && (r.state == nil || r.state.Finished) {
				r.shutdown()
				return
			}

		case msg := <-r.broadcast:
			r.broadcastRaw(msg)

		case req := <-r.setState:
			// Two concurrent starts (a double click, or both players pressing
			// Start) can both pass the handler's "pending" check but only the
			// first state may win, or the second would replace the live match.
			if r.state != nil {
				req.reply <- false
				continue
			}
			r.state = req.state
			if len(req.bots) > 0 {
				r.bots = make(map[int64]bool, len(req.bots))
				for _, id := range req.bots {
					r.bots[id] = true
				}
			}
			req.reply <- true
			// Push the freshly-started match to whoever is already connected
			r.broadcastState()
			r.PhaseTimer()

		case q := <-r.queryConn:
			connected := false
			for client := range r.clients {
				if client.userID == q.userID {
					connected = true
					break
				}
			}
			q.reply <- connected

		case am := <-r.actions:
			r.handleRaw(am.sender, am.raw)
			r.PhaseTimer()

		case id := <-r.phaseExpired:
			r.handlePhaseTimeout(id)

		case id := <-r.botDue:
			r.runBotStep(id)
		}

		// A match that ended while nobody was connected (e.g. a player left a
		// bot game and forfeited on inactivity) gets no unregister event to
		// trigger the cleanup above, so check here as well.
		if len(r.clients) == 0 && r.hub != nil && r.state != nil && r.state.Finished {
			r.shutdown()
			return
		}
	}
}

// shutdown stops the room's timers, removes it from the hub and releases
// anyone blocked on it. Only call from Run(), which must return right after.
func (r *Room) shutdown() {
	if r.phaseTimer != nil {
		r.phaseTimer.Stop()
	}
	if r.botTimer != nil {
		r.botTimer.Stop()
	}
	r.hub.RemoveRoom(r.ID)
	log.Printf("[room %s] empty with no active match - removed", r.ID)
	close(r.closed)
}

// Join enqueues a client registration (goroutine-safe).
func (r *Room) Join(c *Client) bool {
	select {
	case r.register <- c:
		return true
	case <-r.closed:
		return false
	}
}

// Leave enqueues a client removal (goroutine-safe). A no-op once the room has shut down.
func (r *Room) Leave(c *Client) {
	select {
	case r.unregister <- c:
	case <-r.closed:
	}
}

// Broadcast enqueues a message to all clients in the room (goroutine-safe).
// A no-op once the room has shut down.
func (r *Room) Broadcast(msg []byte) {
	select {
	case r.broadcast <- msg:
	case <-r.closed:
	}
}

// SendTo sends a message to a specific client in the room. Only safe to call
// from within Run()'s own goroutine, since it touches r.clients directly.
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

func (r *Room) IsConnected(userID int64) bool {
	reply := make(chan bool, 1)
	r.queryConn <- connectionQuery{userID: userID, reply: reply}
	return <-reply
}

// SetState installs the live game.State for this room once a match starts (goroutine-safe).
// Returns false if a match was already installed or the room has shut down.
func (r *Room) SetState(s *game.State) bool {
	return r.SetStateWithBots(s, nil)
}

// SetStateWithBots is SetState for a match where the given seats are played
// by the server-side bot instead of a connected client.
func (r *Room) SetStateWithBots(s *game.State, bots []int64) bool {
	reply := make(chan bool, 1)
	select {
	case r.setState <- stateRequest{state: s, bots: bots, reply: reply}:
		return <-reply
	case <-r.closed:
		return false
	}
}

// Dispatch enqueues a raw client message for parsing/handling inside Run() (goroutine-safe).
func (r *Room) Dispatch(sender *Client, raw []byte) {
	select {
	case r.actions <- actionMessage{sender: sender, raw: raw}:
	case <-r.closed:
	}
}

// broadcastRaw sends msg directly to every client in the room. Only safe to call
// from within Run()'s own goroutine (e.g. from handleRaw/checkGameOver), since it
// touches r.clients directly instead of going through the broadcast channel —
// sending on r.broadcast from inside Run() would deadlock (nothing else is
// selecting on it while Run() is busy handling the current case).
func (r *Room) broadcastRaw(msg []byte) {
	for client := range r.clients {
		r.sendRaw(client, msg)
	}
}

func (r *Room) dropDisconnectedPlayer(userID int64) {
	if r.repo == nil {
		return
	}
	gameID, err := strconv.ParseInt(r.ID, 10, 64)
	if err != nil {
		return
	}
	if err := r.repo.RemovePlayerFromGame(gameID, userID); err != nil {
		log.Printf("[room %s] failed to remove disconnected player %d: %v", r.ID, userID, err)
	}
}

func (r *Room) sendRaw(client *Client, msg []byte) {
	select {
	case client.send <- msg:
	default:
		close(client.send)
		delete(r.clients, client)
	}
}

func (r *Room) handleRaw(sender *Client, raw []byte) {
	var msg Message
	if err := json.Unmarshal(raw, &msg); err != nil {
		r.sendError(sender, "invalid message format")
		return
	}
	r.handleMessage(sender, msg)
}

func (r *Room) handleMessage(sender *Client, msg Message) {
	if msg.Type == MsgChatMessage {
		r.handleChatMessage(sender, msg)
		return
	}

	if r.state == nil {
		r.sendError(sender, "game has not started yet")
		return
	}
	if r.state.Finished {
		r.sendError(sender, "game is already over")
		return
	}

	if p := r.state.Players[sender.userID]; p != nil && len(p.Overflow) > 0 &&
		msg.Type != MsgResolveOverflow && msg.Type != MsgForfeit {
		r.sendError(sender, "resolve your overflow draw first")
		return
	}

	switch msg.Type {
	case MsgJoinGame:
		// No-op: REST JoinGame + hub.Connect/room.Join already handle joining the room.

	case MsgPlayCard:
		var payload PlayCardPayload
		if err := json.Unmarshal(msg.Payload, &payload); err != nil {
			r.sendError(sender, "invalid play_card payload")
			return
		}
		if !r.state.PlayCard(sender.userID, payload.CardID, payload.TargetInstanceID) {
			r.sendError(sender, "cannot play that card")
			return
		}
		r.broadcastState()
		r.checkGameOver()

	case MsgChangePhase:
		if r.state.CurrentPlayer != sender.userID {
			r.sendError(sender, "not your turn")
			return
		}
		r.state.MarkActed()
		r.state.NextPhase()
		r.broadcastState()
		r.checkGameOver()

	case MsgResolveOverflow:
		var payload ResolveOverflowPayload
		if err := json.Unmarshal(msg.Payload, &payload); err != nil {
			r.sendError(sender, "invalid resolve_overflow payload")
			return
		}
		if !r.state.ResolveOverflow(sender.userID, payload.Keep, payload.DiscardCardID) {
			r.sendError(sender, "cannot resolve overflow draw")
			return
		}
		r.broadcastState()

	case MsgDeclareAttack:
		var payload DeclareAttackPayload
		if err := json.Unmarshal(msg.Payload, &payload); err != nil {
			r.sendError(sender, "invalid declare_attack payload")
			return
		}
		if !r.state.DeclareAttack(sender.userID, payload.DefenderID, payload.AttackerCardIDs) {
			r.sendError(sender, "illegal attack")
			return
		}
		r.broadcastState()
		r.checkGameOver()

	case MsgDeclareBlock:
		var payload DeclareBlockPayload
		if err := json.Unmarshal(msg.Payload, &payload); err != nil {
			r.sendError(sender, "invalid declare_block payload")
			return
		}
		blocks := make(map[int64]int64, len(payload.Blocks))
		for _, b := range payload.Blocks {
			blocks[b.AttackerCardID] = b.BlockerCardID
		}
		if !r.state.DeclareBlock(sender.userID, blocks) {
			r.sendError(sender, "illegal block")
			return
		}
		r.broadcastState()
		r.checkGameOver()

	case MsgEndTurn:
		if !r.state.EndTurn(sender.userID) {
			r.sendError(sender, "cannot end turn: not your turn, an attack is pending, or a rage creature must attack first")
			return
		}
		r.broadcastState()
		r.checkGameOver()

	case MsgForfeit:
		if !r.state.Forfeit(sender.userID) {
			r.sendError(sender, "cannot forfeit")
			return
		}
		r.broadcastState()
		r.checkGameOver()

	default:
		r.sendError(sender, "unknown message type")
	}
}

const maxChatMessageLength = 2000

func (r *Room) handleChatMessage(sender *Client, msg Message) {
	var payload ChatMessagePayload
	if err := json.Unmarshal(msg.Payload, &payload); err != nil {
		r.sendError(sender, "invalid chat_message payload")
		return
	}
	content := strings.TrimSpace(payload.Content)
	if content == "" || len(content) > maxChatMessageLength {
		r.sendError(sender, "invalid message content")
		return
	}
	if r.repo == nil {
		r.sendError(sender, "chat unavailable")
		return
	}

	friendship, err := r.repo.GetFriendship(sender.userID, payload.RecipientID)
	if err != nil || friendship.Status != "accepted" {
		r.sendError(sender, "you are not friends with this user")
		return
	}

	saved, err := r.repo.CreateMessage(sender.userID, payload.RecipientID, content)
	if err != nil {
		r.sendError(sender, "could not send message")
		return
	}

	resp := Response{Type: MsgChatMessage, Payload: models.Message{
		ID:          saved.ID,
		SenderID:    saved.SenderID,
		RecipientID: saved.RecipientID,
		Content:     saved.Content,
		CreatedAt:   saved.CreatedAt,
	}}
	data, err := json.Marshal(resp)
	if err != nil {
		log.Printf("[room %s] failed to marshal chat_message: %v", r.ID, err)
		return
	}

	r.broadcastRaw(data)
	if recipientRoom, ok := sender.hub.GetRoom(PersonalRoomID(payload.RecipientID)); ok {
		go recipientRoom.Broadcast(data)
	}
}

func (r *Room) checkGameOver() {
	winnerID, over := r.state.Winner()
	if !over {
		return
	}
	r.state.Finished = true
	var eloChanges map[int64]int32
	if r.repo != nil {
		if _, err := r.repo.SetGameWinner(r.state.GameID, winnerID); err != nil {
			log.Printf("[room %s] failed to record winner: %v", r.ID, err)
		}
		if r.ranked {
			eloChanges = r.applyEloChanges(winnerID)
		}
	}
	resp := Response{Type: MsgGameOver, Payload: struct {
		WinnerID   int64           `json:"winner_id"`
		EloChanges map[int64]int32 `json:"elo_changes,omitempty"`
	}{winnerID, eloChanges}}
	data, err := json.Marshal(resp)
	if err != nil {
		log.Printf("[room %s] failed to marshal game_over: %v", r.ID, err)
		return
	}
	r.broadcastRaw(data)
}

// applyEloChanges updates every player's rating once the match ends and
// returns the per-player rating delta (new - old) so the game_over message
// can tell each player what they gained or lost - see the elo package for
// the formula.
func (r *Room) applyEloChanges(winnerID int64) map[int64]int32 {
	ratings := make(map[int64]int32, len(r.state.Players))
	for id := range r.state.Players {
		user, err := r.repo.GetUserByID(id)
		if err != nil {
			log.Printf("[room %s] elo: could not load user %d: %v", r.ID, id, err)
			return nil
		}
		ratings[id] = user.Elo
	}
	deltas := make(map[int64]int32, len(ratings))
	for id, newRating := range services.ApplyGameResult(ratings, winnerID) {
		deltas[id] = newRating - ratings[id]
		if newRating == ratings[id] {
			continue
		}
		if _, err := r.repo.UpdateUserElo(id, newRating); err != nil {
			log.Printf("[room %s] elo: could not update user %d: %v", r.ID, id, err)
		}
	}
	return deltas
}

func (r *Room) PhaseTimer() {
	if r.state == nil || r.state.Finished {
		if r.phaseTimer != nil {
			r.phaseTimer.Stop()
		}
		r.phaseSig = ""
		r.phaseDeadline = time.Time{}
		return
	}

	sig := fmt.Sprintf("%d/%s/%v/%d",
		r.state.CurrentPlayer, r.state.Phase, r.state.PendingAttack, r.state.PendingDefenderID)
	if sig == r.phaseSig && r.phaseTimer != nil {
		return
	}

	if r.phaseTimer != nil {
		r.phaseTimer.Stop()
	}
	r.phaseSig = sig
	r.phaseTimeoutID++
	id := r.phaseTimeoutID
	r.phaseDeadline = time.Now().Add(phaseDuration)
	r.phaseTimer = time.AfterFunc(phaseDuration, func() {
		select {
		case r.phaseExpired <- id:
		default:
		}
	})
}

// handlePhaseTimeout runs when a phase clock elapsed with no action.
func (r *Room) handlePhaseTimeout(id uint64) {
	if id != r.phaseTimeoutID || r.state == nil || r.state.Finished {
		return
	}
	if time.Now().Before(r.phaseDeadline) {
		return // stale signal from a timer that was already superseded
	}

	if r.state.PendingAttack {
		r.state.ResolveBlockTimeout(r.state.PendingDefenderID)
	} else {
		// Just advance one phase (TimeoutPhase ends the turn from the end phase).
		// Going through the public EndTurn would count as a player action and
		// reset the inactivity tracker, which a timeout must not do.
		r.state.TimeoutPhase()
	}

	r.phaseSig = ""
	r.broadcastState()
	r.checkGameOver()
}

// phaseSecondsRemaining is the countdown value handed to clients (0..60).
func (r *Room) phaseSecondsRemaining() int {
	if r.state == nil || r.state.Finished || r.phaseDeadline.IsZero() {
		return 0
	}
	secs := int(math.Ceil(time.Until(r.phaseDeadline).Seconds()))
	if secs < 0 {
		return 0
	}
	if secs > int(phaseDuration.Seconds()) {
		return int(phaseDuration.Seconds())
	}
	return secs
}

func (r *Room) broadcastState() {
	r.PhaseTimer()
	for client := range r.clients {
		if data, ok := r.marshalStateFor(client.userID); ok {
			r.sendRaw(client, data)
		}
	}
	r.scheduleBot()
}

func (r *Room) marshalStateFor(viewerID int64) ([]byte, bool) {
	view := r.state.ViewFor(viewerID)
	payload := struct {
		game.State
		PhaseSecondsRemaining int `json:"PhaseSecondsRemaining"`
	}{view, r.phaseSecondsRemaining()}
	resp := Response{Type: MsgGameState, Payload: payload}
	data, err := json.Marshal(resp)
	if err != nil {
		log.Printf("[room %s] failed to marshal game_state: %v", r.ID, err)
		return nil, false
	}
	return data, true
}

func (r *Room) sendError(c *Client, message string) {
	resp := Response{Type: MsgError, Error: message}
	data, err := json.Marshal(resp)
	if err != nil {
		return
	}
	r.SendTo(c.userID, data)
}
