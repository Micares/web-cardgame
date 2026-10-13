package repository

import (
	"context"
	"database/sql"
	"encoding/json"
	"time"

	db "github.com/Micares/web-cardgame/database/generated"
)

type PostgresRepository struct {
	conn    *sql.DB
	queries *db.Queries
}

func NewPostgresRepository(conn *sql.DB) *PostgresRepository {
	return &PostgresRepository{conn: conn, queries: db.New(conn)}
}

// withTx runs fn inside a transaction, committing only if fn succeeds.
func (r *PostgresRepository) withTx(fn func(q *db.Queries) error) error {
	tx, err := r.conn.BeginTx(context.Background(), nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	if err := fn(r.queries.WithTx(tx)); err != nil {
		return err
	}
	return tx.Commit()
}

// Users

func (r *PostgresRepository) CreateUser(username, email, passwordHash string) (db.User, error) {
	return r.queries.CreateUser(context.Background(), db.CreateUserParams{
		Username:     username,
		Email:        email,
		PasswordHash: passwordHash,
	})
}

func (r *PostgresRepository) GetUserByID(id int64) (db.User, error) {
	return r.queries.GetUserByID(context.Background(), id)
}

func (r *PostgresRepository) GetUserByEmail(email string) (db.User, error) {
	return r.queries.GetUserByEmail(context.Background(), email)
}

func (r *PostgresRepository) GetUserByUsername(username string) (db.User, error) {
	return r.queries.GetUserByUsername(context.Background(), username)
}

func (r *PostgresRepository) SearchUsersByUsername(pattern string, excludeUserID int64) ([]db.SearchUsersByUsernameRow, error) {
	return r.queries.SearchUsersByUsername(context.Background(), db.SearchUsersByUsernameParams{
		Username: pattern,
		ID:       excludeUserID,
	})
}

func (r *PostgresRepository) UpdateUser(id int64, username, email string) (db.User, error) {
	return r.queries.UpdateUser(context.Background(), db.UpdateUserParams{
		ID:       id,
		Username: username,
		Email:    email,
	})
}

func (r *PostgresRepository) UpdateUserElo(id int64, elo int32) (db.User, error) {
	return r.queries.UpdateUserElo(context.Background(), db.UpdateUserEloParams{
		ID:  id,
		Elo: elo,
	})
}

func (r *PostgresRepository) UpdateUserAvatar(id int64, avatarURL string) (db.User, error) {
	return r.queries.UpdateUserAvatar(context.Background(), db.UpdateUserAvatarParams{
		ID:        id,
		AvatarUrl: sql.NullString{String: avatarURL, Valid: avatarURL != ""},
	})
}

func (r *PostgresRepository) DeleteUser(id int64) error {
	return r.queries.DeleteUser(context.Background(), id)
}

func (r *PostgresRepository) SetVerificationToken(id int64, tokenHash string, expiresAt time.Time) error {
	return r.queries.SetVerificationToken(context.Background(), db.SetVerificationTokenParams{
		ID:                         id,
		VerificationTokenHash:      sql.NullString{String: tokenHash, Valid: true},
		VerificationTokenExpiresAt: sql.NullTime{Time: expiresAt, Valid: true},
	})
}

func (r *PostgresRepository) VerifyEmailByTokenHash(tokenHash string) (db.User, error) {
	return r.queries.VerifyEmailByTokenHash(context.Background(), sql.NullString{String: tokenHash, Valid: true})
}

func (r *PostgresRepository) SetResetToken(id int64, tokenHash string, expiresAt time.Time) error {
	return r.queries.SetResetToken(context.Background(), db.SetResetTokenParams{
		ID:                  id,
		ResetTokenHash:      sql.NullString{String: tokenHash, Valid: true},
		ResetTokenExpiresAt: sql.NullTime{Time: expiresAt, Valid: true},
	})
}

func (r *PostgresRepository) GetUserByResetTokenHash(tokenHash string) (db.User, error) {
	return r.queries.GetUserByResetTokenHash(context.Background(), sql.NullString{String: tokenHash, Valid: true})
}

func (r *PostgresRepository) UpdateUserPassword(id int64, passwordHash string) error {
	return r.queries.UpdateUserPassword(context.Background(), db.UpdateUserPasswordParams{
		ID:           id,
		PasswordHash: passwordHash,
	})
}

// Cards

func (r *PostgresRepository) CreateCard(name, description, cardType, rarity string, attack, defense, manaCost int32) (db.Card, error) {
	return r.queries.CreateCard(context.Background(), db.CreateCardParams{
		Name:        name,
		Description: sql.NullString{String: description, Valid: description != ""},
		CardType:    cardType,
		Rarity:      rarity,
		Attack:      attack,
		Defense:     defense,
		ManaCost:    manaCost,
	})
}

func (r *PostgresRepository) GetCard(id int64) (db.Card, error) {
	return r.queries.GetCardByID(context.Background(), id)
}

func (r *PostgresRepository) ListCards() ([]db.Card, error) {
	return r.queries.ListCards(context.Background())
}

func (r *PostgresRepository) UpdateCard(id int64, name, description, cardType, rarity string, attack, defense, manaCost int32) (db.Card, error) {
	return r.queries.UpdateCard(context.Background(), db.UpdateCardParams{
		ID:          id,
		Name:        name,
		Description: sql.NullString{String: description, Valid: description != ""},
		CardType:    cardType,
		Rarity:      rarity,
		Attack:      attack,
		Defense:     defense,
		ManaCost:    manaCost,
	})
}

func (r *PostgresRepository) UpdateCardIllustration(id int64, illustrationURL string) (db.Card, error) {
	return r.queries.UpdateCardIllustration(context.Background(), db.UpdateCardIllustrationParams{
		ID:              id,
		IllustrationUrl: sql.NullString{String: illustrationURL, Valid: illustrationURL != ""},
	})
}

func (r *PostgresRepository) UpdateCardSound(id int64, soundURL string) (db.Card, error) {
	return r.queries.UpdateCardSound(context.Background(), db.UpdateCardSoundParams{
		ID:       id,
		SoundUrl: sql.NullString{String: soundURL, Valid: soundURL != ""},
	})
}

//Decks

// CreateDeck creates the deck and its cards in one transaction, so a failed
// card insert never leaves a half-filled deck behind.
func (r *PostgresRepository) CreateDeck(userID int64, name string, deckType string, cards []DeckCardInput) (db.Deck, error) {
	var deck db.Deck
	err := r.withTx(func(q *db.Queries) error {
		var err error
		deck, err = q.CreateDeck(context.Background(), db.CreateDeckParams{
			UserID: userID,
			Name:   name,
			Type:   deckType,
		})
		if err != nil {
			return err
		}
		return insertDeckCards(q, deck.ID, cards)
	})
	return deck, err
}

func (r *PostgresRepository) GetDeck(id int64) (db.Deck, error) {
	return r.queries.GetDeckByID(context.Background(), id)
}

func (r *PostgresRepository) ListDecksByUser(userID int64) ([]db.Deck, error) {
	return r.queries.ListDecksByUser(context.Background(), userID)
}

func (r *PostgresRepository) DeleteDeck(id int64) error {
	return r.queries.DeleteDeck(context.Background(), id)
}

func (r *PostgresRepository) AddCardToDeck(deckID, cardID int64, quantity int32) (db.DeckCard, error) {
	return r.queries.AddCardToDeck(context.Background(), db.AddCardToDeckParams{
		DeckID:   deckID,
		CardID:   cardID,
		Quantity: quantity,
	})
}

func (r *PostgresRepository) RemoveCardFromDeck(deckID, cardID int64) error {
	return r.queries.RemoveCardFromDeck(context.Background(), db.RemoveCardFromDeckParams{
		DeckID: deckID,
		CardID: cardID,
	})
}

func (r *PostgresRepository) ListCardsByDeck(deckID int64) ([]db.ListCardsByDeckRow, error) {
	return r.queries.ListCardsByDeck(context.Background(), deckID)
}

// ReplaceDeckCards swaps the deck's whole card list for cards in one transaction.
func (r *PostgresRepository) ReplaceDeckCards(deckID int64, cards []DeckCardInput) error {
	return r.withTx(func(q *db.Queries) error {
		current, err := q.ListCardsByDeck(context.Background(), deckID)
		if err != nil {
			return err
		}
		for _, row := range current {
			if err := q.RemoveCardFromDeck(context.Background(), db.RemoveCardFromDeckParams{
				DeckID: deckID,
				CardID: row.ID,
			}); err != nil {
				return err
			}
		}
		return insertDeckCards(q, deckID, cards)
	})
}

func insertDeckCards(q *db.Queries, deckID int64, cards []DeckCardInput) error {
	for _, c := range cards {
		if _, err := q.AddCardToDeck(context.Background(), db.AddCardToDeckParams{
			DeckID:   deckID,
			CardID:   c.CardID,
			Quantity: c.Quantity,
		}); err != nil {
			return err
		}
	}
	return nil
}

func (r *PostgresRepository) UpdateCardQuantity(deckID, cardID int64, quantity int32) (db.DeckCard, error) {
	return r.queries.UpdateCardQuantity(context.Background(), db.UpdateCardQuantityParams{
		DeckID:   deckID,
		CardID:   cardID,
		Quantity: quantity,
	})
}

// Games

func (r *PostgresRepository) CreateGame(numberOfPlayers, startingLife, startingMana, maxMana, manaPerTurn, deckSize int32) (db.Game, error) {
	return r.queries.CreateGame(context.Background(), db.CreateGameParams{
		NumberOfPlayers: numberOfPlayers,
		StartingLife:    startingLife,
		StartingMana:    startingMana,
		MaxMana:         maxMana,
		ManaPerTurn:     manaPerTurn,
		DeckSize:        deckSize,
	})
}

func (r *PostgresRepository) GetGame(id int64) (db.Game, error) {
	return r.queries.GetGameByID(context.Background(), id)
}

func (r *PostgresRepository) UpdateGameStatus(id int64, status string) (db.Game, error) {
	return r.queries.UpdateGameStatus(context.Background(), db.UpdateGameStatusParams{
		ID:     id,
		Status: status,
	})
}

func (r *PostgresRepository) UpdateGameSettings(gameID int64, numberOfPlayers, startingLife, startingMana, maxMana, manaPerTurn, deckSize int32) (db.Game, error) {
	return r.queries.UpdateGameSettings(context.Background(), db.UpdateGameSettingsParams{
		ID:              gameID,
		NumberOfPlayers: numberOfPlayers,
		StartingLife:    startingLife,
		StartingMana:    startingMana,
		MaxMana:         maxMana,
		ManaPerTurn:     manaPerTurn,
		DeckSize:        deckSize,
	})
}

func (r *PostgresRepository) SetGameWinner(gameID, winnerID int64) (db.Game, error) {
	return r.queries.SetGameWinner(context.Background(), db.SetGameWinnerParams{
		ID:       gameID,
		WinnerID: sql.NullInt64{Int64: winnerID, Valid: true},
	})
}

func (r *PostgresRepository) ListGamesByUser(userID int64) ([]db.Game, error) {
	return r.queries.ListGamesByUser(context.Background(), userID)
}

func (r *PostgresRepository) AddPlayerToGame(gameID, userID int64, position int32) (db.GamePlayer, error) {
	return r.queries.AddPlayerToGame(context.Background(), db.AddPlayerToGameParams{
		GameID:   gameID,
		UserID:   userID,
		Position: position,
	})
}

func (r *PostgresRepository) GetPlayersByGame(gameID int64) ([]db.GetPlayersByGameRow, error) {
	return r.queries.GetPlayersByGame(context.Background(), gameID)
}

func (r *PostgresRepository) RemovePlayerFromGame(gameID, userID int64) error {
	return r.queries.RemovePlayerFromGame(context.Background(), db.RemovePlayerFromGameParams{
		GameID: gameID,
		UserID: userID,
	})
}

func (r *PostgresRepository) SetPlayerDeck(gameID, userID, deckID int64) (db.GamePlayer, error) {
	return r.queries.SetPlayerDeck(context.Background(), db.SetPlayerDeckParams{
		GameID: gameID,
		UserID: userID,
		DeckID: sql.NullInt64{Int64: deckID, Valid: true},
	})
}

// Effects

func (r *PostgresRepository) CreateEffect(name, description string) (db.Effect, error) {
	return r.queries.CreateEffect(context.Background(), db.CreateEffectParams{
		Name:        name,
		Description: description,
	})
}

func (r *PostgresRepository) GetEffect(id int64) (db.Effect, error) {
	return r.queries.GetEffectByID(context.Background(), id)
}

func (r *PostgresRepository) ListEffects() ([]db.Effect, error) {
	return r.queries.ListEffects(context.Background())
}

func (r *PostgresRepository) DeleteEffect(id int64) error {
	return r.queries.DeleteEffect(context.Background(), id)
}

func (r *PostgresRepository) AddEffectToCard(cardID, effectID int64, trigger db.TriggerType, targetSelector string, params json.RawMessage, orderIndex int32) (db.CardEffect, error) {
	return r.queries.AddEffectToCard(context.Background(), db.AddEffectToCardParams{
		CardID:         cardID,
		EffectID:       effectID,
		Trigger:        trigger,
		TargetSelector: targetSelector,
		Params:         params,
		OrderIndex:     orderIndex,
	})
}

func (r *PostgresRepository) RemoveEffectFromCard(cardID, effectID int64) error {
	return r.queries.RemoveEffectFromCard(context.Background(), db.RemoveEffectFromCardParams{
		CardID:   cardID,
		EffectID: effectID,
	})
}

func (r *PostgresRepository) UpdateCardEffect(id, effectID int64, trigger db.TriggerType, targetSelector string, params json.RawMessage, orderIndex int32) (db.CardEffect, error) {
	return r.queries.UpdateCardEffect(context.Background(), db.UpdateCardEffectParams{
		ID:             id,
		EffectID:       effectID,
		Trigger:        trigger,
		TargetSelector: targetSelector,
		Params:         params,
		OrderIndex:     orderIndex,
	})
}

func (r *PostgresRepository) RemoveCardEffectByID(id int64) error {
	return r.queries.RemoveCardEffectByID(context.Background(), id)
}

func (r *PostgresRepository) ListEffectsByCard(cardID int64) ([]db.Effect, error) {
	return r.queries.ListEffectsByCard(context.Background(), cardID)
}

func (r *PostgresRepository) ListCardEffectsByCard(cardID int64) ([]db.ListCardEffectsByCardRow, error) {
	return r.queries.ListCardEffectsByCard(context.Background(), cardID)
}

func (r *PostgresRepository) ListCardsByEffect(effectID int64) ([]db.Card, error) {
	return r.queries.ListCardsByEffect(context.Background(), effectID)
}

// Keywords

func (r *PostgresRepository) CreateKeyword(name, description string) (db.Keyword, error) {
	return r.queries.CreateKeyword(context.Background(), db.CreateKeywordParams{
		Name:        name,
		Description: description,
	})
}

func (r *PostgresRepository) GetKeyword(id int64) (db.Keyword, error) {
	return r.queries.GetKeywordByID(context.Background(), id)
}

func (r *PostgresRepository) ListKeywords() ([]db.Keyword, error) {
	return r.queries.ListKeywords(context.Background())
}

func (r *PostgresRepository) DeleteKeyword(id int64) error {
	return r.queries.DeleteKeyword(context.Background(), id)
}

func (r *PostgresRepository) AddKeywordToCard(cardID, keywordID int64) error {
	return r.queries.AddKeywordToCard(context.Background(), db.AddKeywordToCardParams{
		CardID:    cardID,
		KeywordID: keywordID,
	})
}

func (r *PostgresRepository) RemoveKeywordFromCard(cardID, keywordID int64) error {
	return r.queries.RemoveKeywordFromCard(context.Background(), db.RemoveKeywordFromCardParams{
		CardID:    cardID,
		KeywordID: keywordID,
	})
}

func (r *PostgresRepository) ListKeywordsByCard(cardID int64) ([]db.Keyword, error) {
	return r.queries.ListKeywordsByCard(context.Background(), cardID)
}

func (r *PostgresRepository) ListCardsByKeyword(keywordID int64) ([]db.Card, error) {
	return r.queries.ListCardsByKeyword(context.Background(), keywordID)
}

// Friendships

func (r *PostgresRepository) CreateFriendRequest(requesterID, targetID int64) (db.Friendship, error) {
	return r.queries.CreateFriendRequest(context.Background(), db.CreateFriendRequestParams{
		UserID1: requesterID,
		UserID2: targetID,
	})
}

func (r *PostgresRepository) GetFriendship(userA, userB int64) (db.Friendship, error) {
	return r.queries.GetFriendship(context.Background(), db.GetFriendshipParams{
		UserA: userA,
		UserB: userB,
	})
}

func (r *PostgresRepository) AcceptFriendRequest(requesterID, accepterID int64) (db.Friendship, error) {
	return r.queries.AcceptFriendRequest(context.Background(), db.AcceptFriendRequestParams{
		UserID1: requesterID,
		UserID2: accepterID,
	})
}

func (r *PostgresRepository) DeleteFriendship(userA, userB int64) error {
	return r.queries.DeleteFriendship(context.Background(), db.DeleteFriendshipParams{
		UserA: userA,
		UserB: userB,
	})
}

func (r *PostgresRepository) ListFriendshipsWithUsers(userID int64) ([]db.ListFriendshipsWithUsersRow, error) {
	return r.queries.ListFriendshipsWithUsers(context.Background(), userID)
}

// Messages

func (r *PostgresRepository) CreateMessage(senderID, recipientID int64, content string) (db.Message, error) {
	return r.queries.CreateMessage(context.Background(), db.CreateMessageParams{
		SenderID:    senderID,
		RecipientID: recipientID,
		Content:     content,
	})
}

func (r *PostgresRepository) ListConversation(userA, userB int64, limit int32) ([]db.Message, error) {
	return r.queries.ListConversation(context.Background(), db.ListConversationParams{
		UserA:    userA,
		UserB:    userB,
		RowLimit: limit,
	})
}

func (r *PostgresRepository) ListMessagesByUser(userID int64) ([]db.Message, error) {
	return r.queries.ListMessagesByUser(context.Background(), userID)
}

// Announcements

func (r *PostgresRepository) CreateAnnouncement(authorID int64, content string) (db.Announcement, error) {
	return r.queries.CreateAnnouncement(context.Background(), db.CreateAnnouncementParams{
		AuthorID: authorID,
		Content:  content,
	})
}

func (r *PostgresRepository) ListAnnouncements(limit int32) ([]db.ListAnnouncementsRow, error) {
	return r.queries.ListAnnouncements(context.Background(), limit)
}

func (r *PostgresRepository) ListActiveAnnouncements() ([]db.ListActiveAnnouncementsRow, error) {
	return r.queries.ListActiveAnnouncements(context.Background())
}

func (r *PostgresRepository) DeactivateAnnouncement(id int64) (db.Announcement, error) {
	return r.queries.DeactivateAnnouncement(context.Background(), id)
}
