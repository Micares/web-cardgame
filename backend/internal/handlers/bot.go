package handlers

import (
	"database/sql"
	"errors"
	"fmt"
	"log"
	"math/rand"
	"strconv"

	"github.com/Micares/web-cardgame/internal/repository"
)

// The bot plays from a regular user row, so bot games fit the existing
// schema (game_players, match history, decks) without a migration. Its
// password hash is not a valid bcrypt hash, so nobody can log in as it.
const (
	BotUsername = "Automate"
	botEmail    = "automate@bot.invalid"
	botPassword = "!bot-account-no-login"
)

// EnsureBotUser returns the bot's user ID, creating the account on first start.
func EnsureBotUser(repo repository.Repository) (int64, error) {
	user, err := repo.GetUserByEmail(botEmail)
	if err == nil {
		return user.ID, nil
	}
	if !errors.Is(err, sql.ErrNoRows) {
		return 0, fmt.Errorf("look up bot user: %w", err)
	}
	user, err = repo.CreateUser(BotUsername, botEmail, botPassword)
	if err != nil {
		return 0, fmt.Errorf("create bot user: %w", err)
	}
	return user.ID, nil
}

// SetBotUserID enables bot games. Without it (0), the bot endpoints answer
// 503 and the matchmaking queue never falls back to a bot.
func (h *GameHandler) SetBotUserID(id int64) { h.botUserID = id }

// SetBotUserID enables the admin endpoints that manage the bot's decks.
func (h *DeckHandler) SetBotUserID(id int64) { h.botUserID = id }

// pickBotDeck picks one of the bot's decks at random among those valid for
// duel, falling back to a copy of the player's own deck if an admin hasn't
// built any yet.
func (h *GameHandler) pickBotDeck(playerDeckID int64, deckSize int32) int64 {
	decks, err := h.repo.ListDecksByUser(h.botUserID)
	if err != nil {
		log.Printf("bot: could not list bot decks: %v", err)
		return playerDeckID
	}
	var valid []int64
	for _, d := range decks {
		if d.Type != DeckTypeDuel {
			continue
		}
		rows, err := h.repo.ListCardsByDeck(d.ID)
		if err != nil {
			continue
		}
		var total int32
		for _, row := range rows {
			total += row.Quantity
		}
		if total == deckSize {
			valid = append(valid, d.ID)
		}
	}
	if len(valid) == 0 {
		log.Printf("bot: no valid %d-card bot deck, mirroring the player's deck", deckSize)
		return playerDeckID
	}
	return valid[rand.Intn(len(valid))]
}

// createBotGame starts an unranked duel between a player and the bot.
func (h *GameHandler) createBotGame(userID, deckID int64) (int64, error) {
	settings := matchmakingSettings[MatchmakingDuel]
	botDeckID := h.pickBotDeck(deckID, settings.DeckSize)

	game, err := h.repo.CreateGame(settings.NumberOfPlayers, settings.StartingLife, settings.StartingMana, settings.MaxMana, settings.ManaPerTurn, settings.DeckSize)
	if err != nil {
		return 0, fmt.Errorf("create game: %w", err)
	}
	h.hub.CreateRoom(strconv.FormatInt(game.ID, 10), false) // bot games never move Elo

	seats := []struct{ userID, deckID int64 }{{userID, deckID}, {h.botUserID, botDeckID}}
	rand.Shuffle(len(seats), func(i, j int) { seats[i], seats[j] = seats[j], seats[i] }) // either side may start
	for i, seat := range seats {
		if _, err := h.repo.AddPlayerToGame(game.ID, seat.userID, int32(i+1)); err != nil {
			return 0, fmt.Errorf("add player %d: %w", seat.userID, err)
		}
		if _, err := h.repo.SetPlayerDeck(game.ID, seat.userID, seat.deckID); err != nil {
			return 0, fmt.Errorf("set deck for player %d: %w", seat.userID, err)
		}
	}

	players, err := h.repo.GetPlayersByGame(game.ID)
	if err != nil {
		return 0, fmt.Errorf("load players: %w", err)
	}
	if err := h.startGame(game, players, h.botUserID); err != nil {
		return 0, fmt.Errorf("start game: %w", err)
	}
	if _, err := h.repo.UpdateGameStatus(game.ID, "ongoing"); err != nil {
		return 0, fmt.Errorf("update status: %w", err)
	}
	return game.ID, nil
}
