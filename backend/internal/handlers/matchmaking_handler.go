package handlers

import (
	"fmt"
	"log"
	"net/http"
	"sort"
	"strconv"
	"sync"
	"time"

	"github.com/Micares/web-cardgame/internal/middleware"
)

type MatchmakingMode string

const (
	MatchmakingDuel     MatchmakingMode = "duel"
	MatchmakingAssembly MatchmakingMode = "assembly"
)

type matchmakingModeSettings struct {
	NumberOfPlayers int32
	StartingLife    int32
	StartingMana    int32
	MaxMana         int32
	ManaPerTurn     int32
	DeckSize        int32
}

var matchmakingSettings = map[MatchmakingMode]matchmakingModeSettings{
	MatchmakingDuel:     {NumberOfPlayers: 2, StartingLife: 30, StartingMana: 3, MaxMana: 10, ManaPerTurn: 1, DeckSize: 40},
	MatchmakingAssembly: {NumberOfPlayers: 4, StartingLife: 40, StartingMana: 3, MaxMana: 15, ManaPerTurn: 1, DeckSize: 60},
}

type queueEntry struct {
	userID   int64
	deckID   int64
	elo      int32
	joinedAt time.Time
	lastSeen time.Time // last status poll, used to drop inactive players from the queue
}

// queueEntryTTL drops a player whose client stopped polling (tab closed,
// refresh, logout) so nobody gets matched against an absent opponent.
const queueEntryTTL = 10 * time.Second

// botFallbackDelay is how long a player waits in the duel queue before the
// bot steps in as their opponent.
const botFallbackDelay = 30 * time.Second

type Matchmaker struct {
	mu      sync.Mutex
	queues  map[MatchmakingMode][]*queueEntry
	results map[int64]int64 // userID -> matched game ID
}

func NewMatchmaker() *Matchmaker {
	return &Matchmaker{
		queues:  make(map[MatchmakingMode][]*queueEntry),
		results: make(map[int64]int64),
	}
}

func (m *Matchmaker) join(mode MatchmakingMode, e *queueEntry) {
	m.mu.Lock()
	defer m.mu.Unlock()
	for md, entries := range m.queues {
		for i, existing := range entries {
			if existing.userID == e.userID {
				m.queues[md] = append(entries[:i], entries[i+1:]...)
				break
			}
		}
	}
	m.queues[mode] = append(m.queues[mode], e)
}

func (m *Matchmaker) leave(userID int64) {
	m.mu.Lock()
	defer m.mu.Unlock()
	for mode, entries := range m.queues {
		for i, e := range entries {
			if e.userID == userID {
				m.queues[mode] = append(entries[:i], entries[i+1:]...)
				return
			}
		}
	}
}

// isQueued reports whether userID is waiting in a queue, and counts the
// check as a sign of life for that entry.
func (m *Matchmaker) isQueued(userID int64) bool {
	m.mu.Lock()
	defer m.mu.Unlock()
	for _, entries := range m.queues {
		for _, e := range entries {
			if e.userID == userID {
				e.lastSeen = time.Now()
				return true
			}
		}
	}
	return false
}

// queuedFor returns how long userID has been waiting in the given mode's
// queue, if they are in it.
func (m *Matchmaker) queuedFor(mode MatchmakingMode, userID int64) (time.Duration, bool) {
	m.mu.Lock()
	defer m.mu.Unlock()
	for _, e := range m.queues[mode] {
		if e.userID == userID {
			return time.Since(e.joinedAt), true
		}
	}
	return 0, false
}

// takeForBot removes userID from the duel queue once they have waited at
// least botFallbackDelay, so they can be matched against the bot instead.
// Removal happens under the lock, so a concurrent human match and the bot
// fallback can never both claim the same player.
func (m *Matchmaker) takeForBot(userID int64) (*queueEntry, bool) {
	m.mu.Lock()
	defer m.mu.Unlock()
	entries := m.queues[MatchmakingDuel]
	for i, e := range entries {
		if e.userID == userID && time.Since(e.joinedAt) >= botFallbackDelay {
			m.queues[MatchmakingDuel] = append(entries[:i], entries[i+1:]...)
			return e, true
		}
	}
	return nil, false
}

func (m *Matchmaker) takeResult(userID int64) (int64, bool) {
	m.mu.Lock()
	defer m.mu.Unlock()
	gameID, ok := m.results[userID]
	if ok {
		delete(m.results, userID)
	}
	return gameID, ok
}

func (m *Matchmaker) popGroup(mode MatchmakingMode, n int) []*queueEntry {
	m.mu.Lock()
	defer m.mu.Unlock()
	entries := m.queues[mode][:0]
	for _, e := range m.queues[mode] {
		if time.Since(e.lastSeen) <= queueEntryTTL {
			entries = append(entries, e)
		}
	}
	m.queues[mode] = entries
	if len(entries) < n {
		return nil
	}
	sort.Slice(entries, func(i, j int) bool { return entries[i].elo < entries[j].elo })
	group := append([]*queueEntry(nil), entries[:n]...)
	m.queues[mode] = entries[n:]
	return group
}

func (m *Matchmaker) recordResult(entries []*queueEntry, gameID int64) {
	m.mu.Lock()
	defer m.mu.Unlock()
	for _, e := range entries {
		m.results[e.userID] = gameID
	}
}

type joinMatchmakingRequest struct {
	Mode   string `json:"mode"`
	DeckID int64  `json:"deck_id"`
}

func (h *GameHandler) JoinMatchmaking(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	req, ok := decodeJSON[joinMatchmakingRequest](w, r)
	if !ok {
		return
	}
	mode := MatchmakingMode(req.Mode)
	if _, ok := matchmakingSettings[mode]; !ok {
		http.Error(w, `mode must be "duel" or "assembly"`, http.StatusBadRequest)
		return
	}
	if !h.checkQueueDeck(w, userID, mode, req.DeckID) {
		return
	}

	user, err := h.repo.GetUserByID(userID)
	if serverErr(w, err) {
		return
	}

	now := time.Now()
	h.matchmaker.join(mode, &queueEntry{userID: userID, deckID: req.DeckID, elo: user.Elo, joinedAt: now, lastSeen: now})
	h.tryMatch(mode)

	writeJSON(w, http.StatusOK, map[string]bool{"queued": true})
}

// checkQueueDeck makes sure deckID belongs to the player and is a complete
// deck for mode, writing the error response itself when it isn't.
func (h *GameHandler) checkQueueDeck(w http.ResponseWriter, userID int64, mode MatchmakingMode, deckID int64) bool {
	settings := matchmakingSettings[mode]
	deck, err := h.repo.GetDeck(deckID)
	if err != nil {
		http.Error(w, "deck not found", http.StatusNotFound)
		return false
	}
	if deck.UserID != userID {
		http.Error(w, "forbidden: not your deck", http.StatusForbidden)
		return false
	}
	if deck.Type != string(mode) {
		http.Error(w, fmt.Sprintf("deck must be of type %q for this mode", mode), http.StatusBadRequest)
		return false
	}
	rows, err := h.repo.ListCardsByDeck(deckID)
	if serverErr(w, err) {
		return false
	}
	var total int32
	for _, row := range rows {
		total += row.Quantity
	}
	if total != settings.DeckSize {
		http.Error(w, fmt.Sprintf("deck must have exactly %d cards, has %d", settings.DeckSize, total), http.StatusBadRequest)
		return false
	}
	return true
}

type playBotRequest struct {
	DeckID int64 `json:"deck_id"`
}

// PlayBot starts a duel against the bot right away, skipping the queue.
func (h *GameHandler) PlayBot(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	if h.botUserID == 0 {
		http.Error(w, "bot unavailable", http.StatusServiceUnavailable)
		return
	}
	req, ok := decodeJSON[playBotRequest](w, r)
	if !ok {
		return
	}
	if !h.checkQueueDeck(w, userID, MatchmakingDuel, req.DeckID) {
		return
	}
	h.matchmaker.leave(userID)
	gameID, err := h.createBotGame(userID, req.DeckID)
	if err != nil {
		log.Printf("matchmaking: could not start bot game for user %d: %v", userID, err)
		http.Error(w, "could not start game", http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, map[string]int64{"game_id": gameID})
}

func (h *GameHandler) LeaveMatchmaking(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	h.matchmaker.leave(userID)
	w.WriteHeader(http.StatusNoContent)
}

type matchmakingStatusResponse struct {
	InQueue bool   `json:"in_queue"`
	GameID  *int64 `json:"game_id,omitempty"`
	// BotInSeconds counts down to the bot fallback while waiting in the duel
	// queue; absent when no bot will step in.
	BotInSeconds *int `json:"bot_in_seconds,omitempty"`
}

func (h *GameHandler) MatchmakingStatus(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	resp := matchmakingStatusResponse{}
	if gameID, ok := h.matchmaker.takeResult(userID); ok {
		resp.GameID = &gameID
		writeJSON(w, http.StatusOK, resp)
		return
	}
	resp.InQueue = h.matchmaker.isQueued(userID)
	if resp.InQueue && h.botUserID != 0 {
		if entry, ok := h.matchmaker.takeForBot(userID); ok {
			gameID, err := h.createBotGame(entry.userID, entry.deckID)
			if err == nil {
				resp.InQueue = false
				resp.GameID = &gameID
				writeJSON(w, http.StatusOK, resp)
				return
			}
			// Put the player back in line rather than dropping them.
			log.Printf("matchmaking: bot fallback failed for user %d: %v", userID, err)
			entry.joinedAt, entry.lastSeen = time.Now(), time.Now()
			h.matchmaker.join(MatchmakingDuel, entry)
		}
		if waited, ok := h.matchmaker.queuedFor(MatchmakingDuel, userID); ok {
			secs := int((botFallbackDelay - waited + time.Second - 1) / time.Second)
			if secs < 0 {
				secs = 0
			}
			resp.BotInSeconds = &secs
		}
	}
	writeJSON(w, http.StatusOK, resp)
}

type matchHistoryPlayer struct {
	UserID    int64   `json:"user_id"`
	Username  string  `json:"username"`
	AvatarURL *string `json:"avatar_url,omitempty"`
	IsSelf    bool    `json:"is_self"`
	Won       bool    `json:"won"`
}

type matchHistoryEntry struct {
	GameID  int64                `json:"game_id"`
	EndedAt *time.Time           `json:"ended_at,omitempty"`
	Mode    string               `json:"mode"`
	Deck    string               `json:"deck"`
	Won     bool                 `json:"won"`
	Players []matchHistoryPlayer `json:"players"`
}

const matchHistoryLimit = 10

func (h *GameHandler) MatchHistory(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	games, err := h.repo.ListGamesByUser(userID)
	if serverErr(w, err) {
		return
	}
	decks, err := h.repo.ListDecksByUser(userID)
	if serverErr(w, err) {
		return
	}
	deckName := make(map[int64]string, len(decks))
	for _, d := range decks {
		deckName[d.ID] = d.Name
	}
	entries := make([]matchHistoryEntry, 0, matchHistoryLimit)
	for _, g := range games {
		if g.Status != "finished" {
			continue
		}
		players, err := h.repo.GetPlayersByGame(g.ID)
		if err != nil {
			continue
		}
		entry := matchHistoryEntry{
			GameID: g.ID,
			Mode:   "duel",
			Deck:   "Deck supprimé",
			Won:    g.WinnerID.Valid && g.WinnerID.Int64 == userID,
		}
		if g.NumberOfPlayers > 2 {
			entry.Mode = "assembly"
		}
		if g.EndedAt.Valid {
			ended := g.EndedAt.Time
			entry.EndedAt = &ended
		}
		for _, p := range players {
			if p.UserID == userID && p.DeckID.Valid {
				if n, ok := deckName[p.DeckID.Int64]; ok {
					entry.Deck = n
				}
			}
			player := matchHistoryPlayer{
				UserID:   p.UserID,
				Username: p.Username,
				IsSelf:   p.UserID == userID,
				Won:      g.WinnerID.Valid && g.WinnerID.Int64 == p.UserID,
			}
			if p.AvatarUrl.Valid {
				player.AvatarURL = &p.AvatarUrl.String
			}
			entry.Players = append(entry.Players, player)
		}
		entries = append(entries, entry)
		if len(entries) >= matchHistoryLimit {
			break
		}
	}

	writeJSON(w, http.StatusOK, entries)
}

func (h *GameHandler) tryMatch(mode MatchmakingMode) {
	settings := matchmakingSettings[mode]
	for {
		group := h.matchmaker.popGroup(mode, int(settings.NumberOfPlayers))
		if group == nil {
			return
		}
		gameID, err := h.createMatchedGame(mode, settings, group)
		if err != nil {
			log.Printf("matchmaking: could not start %s match: %v", mode, err)
			continue
		}
		h.matchmaker.recordResult(group, gameID)
	}
}

func (h *GameHandler) createMatchedGame(mode MatchmakingMode, settings matchmakingModeSettings, group []*queueEntry) (int64, error) {
	game, err := h.repo.CreateGame(settings.NumberOfPlayers, settings.StartingLife, settings.StartingMana, settings.MaxMana, settings.ManaPerTurn, settings.DeckSize)
	if err != nil {
		return 0, fmt.Errorf("create game: %w", err)
	}
	h.hub.CreateRoom(strconv.FormatInt(game.ID, 10), true)

	for i, e := range group {
		if _, err := h.repo.AddPlayerToGame(game.ID, e.userID, int32(i+1)); err != nil {
			return 0, fmt.Errorf("add player %d: %w", e.userID, err)
		}
		if _, err := h.repo.SetPlayerDeck(game.ID, e.userID, e.deckID); err != nil {
			return 0, fmt.Errorf("set deck for player %d: %w", e.userID, err)
		}
	}

	players, err := h.repo.GetPlayersByGame(game.ID)
	if err != nil {
		return 0, fmt.Errorf("load players: %w", err)
	}
	if err := h.startGame(game, players); err != nil {
		return 0, fmt.Errorf("start game: %w", err)
	}
	if _, err := h.repo.UpdateGameStatus(game.ID, "ongoing"); err != nil {
		return 0, fmt.Errorf("update status: %w", err)
	}
	return game.ID, nil
}
