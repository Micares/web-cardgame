package handlers

import (
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"math/rand"
	"net/http"
	"sort"
	"strconv"

	db "github.com/Micares/web-cardgame/database/generated"
	"github.com/Micares/web-cardgame/internal/game"
	"github.com/Micares/web-cardgame/internal/middleware"
	"github.com/Micares/web-cardgame/internal/models"
	"github.com/Micares/web-cardgame/internal/repository"
	ws "github.com/Micares/web-cardgame/internal/websocket"
)

// validateGameSettings checks the rules a player can customize for a game
// (create or pre-match update), returning a client-facing message or "" if valid.
func validateGameSettings(numberOfPlayers, startingLife, startingMana, maxMana, manaPerTurn, deckSize int32) string {
	switch {
	case numberOfPlayers < 2 || numberOfPlayers > 4:
		return "number_of_players must be between 2 and 4"
	case startingLife <= 0:
		return "starting_life must be greater than 0"
	case startingMana < 0:
		return "starting_mana must be 0 or more"
	case manaPerTurn < 0:
		return "mana_per_turn must be 0 or more"
	case maxMana < startingMana:
		return "max_mana must be at least starting_mana"
	case deckSize <= 0:
		return "deck_size must be greater than 0"
	default:
		return ""
	}
}

// isParticipant reports whether userID is one of the game's players.
func isParticipant(players []db.GetPlayersByGameRow, userID int64) bool {
	for _, p := range players {
		if p.UserID == userID {
			return true
		}
	}
	return false
}

// toModelGame converts a sqlc-generated row into models.Game so JSON responses
// use the API's snake_case/lowercase contract instead of sqlc's raw Go field names.
func toModelGame(g db.Game) models.Game {
	game := models.Game{
		ID:              g.ID,
		NumberOfPlayers: g.NumberOfPlayers,
		Status:          g.Status,
		CurrentTurn:     g.CurrentTurn,
		StartedAt:       g.StartedAt,
		StartingLife:    g.StartingLife,
		StartingMana:    g.StartingMana,
		MaxMana:         g.MaxMana,
		ManaPerTurn:     g.ManaPerTurn,
		DeckSize:        g.DeckSize,
	}
	if g.EndedAt.Valid {
		game.EndedAt = &g.EndedAt.Time
	}
	if g.WinnerID.Valid {
		game.WinnerID = &g.WinnerID.Int64
	}
	return game
}

func toModelGamePlayer(p db.GamePlayer) models.GamePlayer {
	player := models.GamePlayer{
		GameID:   p.GameID,
		UserID:   p.UserID,
		Position: p.Position,
	}
	if p.DeckID.Valid {
		player.DeckID = &p.DeckID.Int64
	}
	return player
}

type playerWithUsername struct {
	GameID    int64   `json:"game_id"`
	UserID    int64   `json:"user_id"`
	Username  string  `json:"username"`
	AvatarURL *string `json:"avatar_url,omitempty"`
	Elo       int32   `json:"elo"`
	Position  int32   `json:"position"`
	DeckID    *int64  `json:"deck_id,omitempty"`
}

func toPlayerWithUsername(p db.GetPlayersByGameRow) playerWithUsername {
	player := playerWithUsername{
		GameID:   p.GameID,
		UserID:   p.UserID,
		Username: p.Username,
		Elo:      p.Elo,
		Position: p.Position,
	}
	if p.AvatarUrl.Valid {
		player.AvatarURL = &p.AvatarUrl.String
	}
	if p.DeckID.Valid {
		player.DeckID = &p.DeckID.Int64
	}
	return player
}

type GameHandler struct {
	repo       repository.Repository
	hub        *ws.Hub
	matchmaker *Matchmaker
}

func NewGameHandler(repo repository.Repository, hub *ws.Hub) *GameHandler {
	return &GameHandler{repo: repo, hub: hub, matchmaker: NewMatchmaker()}
}

// cardCatalog adapts the repository to a game.CatalogCardProvider so effects
// like summon/transform can materialize catalog cards mid-match. The game
// package itself stays decoupled from the database.
func (h *GameHandler) cardCatalog() game.CatalogCardProvider {
	return func(id int64) (models.Card, bool) {
		dbCard, err := h.repo.GetCard(id)
		if err != nil {
			return models.Card{}, false
		}
		card := toModelCard(dbCard)
		if err := loadCardAbilities(h.repo, &card); err != nil {
			return models.Card{}, false
		}
		return card, true
	}
}

func (h *GameHandler) CreateGame(w http.ResponseWriter, r *http.Request) {
	var req models.CreateGameRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "invalid request body", http.StatusBadRequest)
		return
	}
	if msg := validateGameSettings(req.NumberOfPlayers, req.StartingLife, req.StartingMana, req.MaxMana, req.ManaPerTurn, req.DeckSize); msg != "" {
		http.Error(w, msg, http.StatusBadRequest)
		return
	}
	game, err := h.repo.CreateGame(req.NumberOfPlayers, req.StartingLife, req.StartingMana, req.MaxMana, req.ManaPerTurn, req.DeckSize)
	if err != nil {
		http.Error(w, "could not create game", http.StatusInternalServerError)
		return
	}
	h.hub.CreateRoom(strconv.FormatInt(game.ID, 10), false)
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(toModelGame(game))
}

func (h *GameHandler) GetGame(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		http.Error(w, "invalid game id", http.StatusBadRequest)
		return
	}
	game, err := h.repo.GetGame(id)
	if err != nil {
		http.Error(w, "game not found", http.StatusNotFound)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(toModelGame(game))
}

func (h *GameHandler) JoinGame(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	gameID, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		http.Error(w, "invalid game id", http.StatusBadRequest)
		return
	}
	game, err := h.repo.GetGame(gameID)
	if err != nil {
		http.Error(w, "game not found", http.StatusNotFound)
		return
	}
	players, err := h.repo.GetPlayersByGame(gameID)
	if err != nil {
		http.Error(w, "server error", http.StatusInternalServerError)
		return
	}
	taken := make(map[int32]bool, len(players))
	for _, p := range players {
		taken[p.Position] = true
	}
	var position int32
	for pos := int32(1); pos <= game.NumberOfPlayers; pos++ {
		if !taken[pos] {
			position = pos
			break
		}
	}
	if position == 0 {
		http.Error(w, "game is full", http.StatusConflict)
		return
	}
	player, err := h.repo.AddPlayerToGame(gameID, userID, position)
	if err != nil {
		http.Error(w, "could not join game", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(toModelGamePlayer(player))
}

func (h *GameHandler) GetActiveGame(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	games, err := h.repo.ListGamesByUser(userID)
	if err != nil {
		http.Error(w, "server error", http.StatusInternalServerError)
		return
	}
	for _, g := range games {
		if g.Status == "ongoing" {
			w.Header().Set("Content-Type", "application/json")
			json.NewEncoder(w).Encode(toModelGame(g))
			return
		}
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *GameHandler) UpdateSettings(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	gameID, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		http.Error(w, "invalid game id", http.StatusBadRequest)
		return
	}
	players, err := h.repo.GetPlayersByGame(gameID)
	if err != nil {
		http.Error(w, "server error", http.StatusInternalServerError)
		return
	}
	if !isParticipant(players, userID) {
		http.Error(w, "forbidden: not a participant of this game", http.StatusForbidden)
		return
	}
	var req models.UpdateGameSettingsRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "invalid request body", http.StatusBadRequest)
		return
	}
	if msg := validateGameSettings(req.NumberOfPlayers, req.StartingLife, req.StartingMana, req.MaxMana, req.ManaPerTurn, req.DeckSize); msg != "" {
		http.Error(w, msg, http.StatusBadRequest)
		return
	}
	if int(req.NumberOfPlayers) < len(players) {
		http.Error(w, "number_of_players can't be lower than the number of players already in the game", http.StatusBadRequest)
		return
	}
	updatedGame, err := h.repo.UpdateGameSettings(gameID, req.NumberOfPlayers, req.StartingLife, req.StartingMana, req.MaxMana, req.ManaPerTurn, req.DeckSize)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			http.Error(w, "cannot change settings once the match has started", http.StatusConflict)
			return
		}
		http.Error(w, "could not update game settings", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(toModelGame(updatedGame))
}

func (h *GameHandler) UpdateStatus(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		http.Error(w, "invalid game id", http.StatusBadRequest)
		return
	}
	var req models.UpdateStatusRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "invalid request body", http.StatusBadRequest)
		return
	}
	if req.Status == "" {
		http.Error(w, "status is required", http.StatusBadRequest)
		return
	}
	players, err := h.repo.GetPlayersByGame(id)
	if err != nil {
		http.Error(w, "server error", http.StatusInternalServerError)
		return
	}
	if !isParticipant(players, userID) {
		http.Error(w, "forbidden: not a participant of this game", http.StatusForbidden)
		return
	}
	if req.Status == "ongoing" {
		currentGame, err := h.repo.GetGame(id)
		if err != nil {
			http.Error(w, "game not found", http.StatusNotFound)
			return
		}
		if currentGame.Status != "ongoing" {
			if err := h.startGame(currentGame, players); err != nil {
				http.Error(w, err.Error(), http.StatusBadRequest)
				return
			}
		}
	}
	updatedGame, err := h.repo.UpdateGameStatus(id, req.Status)
	if err != nil {
		http.Error(w, "could not update game status", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(toModelGame(updatedGame))
}

func (h *GameHandler) startGame(gameRow db.Game, players []db.GetPlayersByGameRow) error {
	gameID := gameRow.ID
	room, ok := h.hub.GetRoom(strconv.FormatInt(gameID, 10))
	if !ok {
		return fmt.Errorf("game room not found")
	}

	sort.Slice(players, func(i, j int) bool { return players[i].Position < players[j].Position })

	statePlayers := make(map[int64]*game.Player, len(players))
	turnOrder := make([]int64, 0, len(players))
	for _, p := range players {
		if !p.DeckID.Valid {
			return fmt.Errorf("player %d has not selected a deck", p.UserID)
		}
		rows, err := h.repo.ListCardsByDeck(p.DeckID.Int64)
		if err != nil {
			return fmt.Errorf("could not load deck for player %d: %w", p.UserID, err)
		}
		deck, err := h.expandDeck(rows)
		if err != nil {
			return fmt.Errorf("could not load card abilities for player %d: %w", p.UserID, err)
		}
		if len(deck) != int(gameRow.DeckSize) {
			return fmt.Errorf("player %d's deck must have exactly %d cards, has %d", p.UserID, gameRow.DeckSize, len(deck))
		}
		rand.Shuffle(len(deck), func(i, j int) { deck[i], deck[j] = deck[j], deck[i] })
		statePlayers[p.UserID] = game.NewPlayer(p.UserID, deck, int(gameRow.StartingLife), 0)
		turnOrder = append(turnOrder, p.UserID)
	}

	rules := game.Rules{
		StartingLife: int(gameRow.StartingLife),
		StartingMana: int(gameRow.StartingMana),
		ManaPerTurn:  int(gameRow.ManaPerTurn),
		MaxMana:      int(gameRow.MaxMana),
	}
	room.SetState(game.NewState(gameID, statePlayers, turnOrder, h.cardCatalog(), rules))
	return nil
}

// expandDeck turns deck rows (one row per distinct card, with a quantity) into a
// flat list of individual card copies to draw from, with each distinct
// card's effects/keywords loaded once and stamped onto every copy.
func (h *GameHandler) expandDeck(rows []db.ListCardsByDeckRow) ([]models.Card, error) {
	var deck []models.Card
	for _, row := range rows {
		card := models.Card{
			ID:       row.ID,
			Name:     row.Name,
			CardType: row.CardType,
			Rarity:   row.Rarity,
			Attack:   row.Attack,
			Defense:  row.Defense,
			ManaCost: row.ManaCost,
		}
		if row.Description.Valid {
			card.Description = row.Description.String
		}
		if row.IllustrationUrl.Valid {
			card.IllustrationURL = row.IllustrationUrl.String
		}
		if row.SoundUrl.Valid {
			card.SoundURL = row.SoundUrl.String
		}
		if err := loadCardAbilities(h.repo, &card); err != nil {
			return nil, err
		}
		for i := int32(0); i < row.Quantity; i++ {
			deck = append(deck, card)
		}
	}
	return deck, nil
}

func (h *GameHandler) SetPlayerDeck(w http.ResponseWriter, r *http.Request) {
	callerID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	gameID, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		http.Error(w, "invalid game id", http.StatusBadRequest)
		return
	}
	userID, err := strconv.ParseInt(r.PathValue("user_id"), 10, 64)
	if err != nil {
		http.Error(w, "invalid user id", http.StatusBadRequest)
		return
	}
	if callerID != userID {
		http.Error(w, "forbidden: can only set your own deck", http.StatusForbidden)
		return
	}
	players, err := h.repo.GetPlayersByGame(gameID)
	if err != nil {
		http.Error(w, "server error", http.StatusInternalServerError)
		return
	}
	if !isParticipant(players, userID) {
		http.Error(w, "forbidden: not a participant of this game", http.StatusForbidden)
		return
	}

	var req models.SetPlayerDeckRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "invalid request body", http.StatusBadRequest)
		return
	}
	if req.DeckID == 0 {
		http.Error(w, "deck_id is required", http.StatusBadRequest)
		return
	}
	player, err := h.repo.SetPlayerDeck(gameID, userID, req.DeckID)
	if err != nil {
		http.Error(w, "could not set player deck", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(toModelGamePlayer(player))
}

func (h *GameHandler) GetPlayers(w http.ResponseWriter, r *http.Request) {
	gameID, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		http.Error(w, "invalid game id", http.StatusBadRequest)
		return
	}
	players, err := h.repo.GetPlayersByGame(gameID)
	if err != nil {
		http.Error(w, "server error", http.StatusInternalServerError)
		return
	}
	response := make([]playerWithUsername, len(players))
	for i, p := range players {
		response[i] = toPlayerWithUsername(p)
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(response)
}
