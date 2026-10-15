package repository

import (
	"encoding/json"
	"time"

	db "github.com/Micares/web-cardgame/database/generated"
)

// DeckCardInput is one card and its quantity, for writing a whole deck at once.
type DeckCardInput struct {
	CardID   int64
	Quantity int32
}

// Repository interface for database operations
type Repository interface {
	// User operations
	CreateUser(username, email, passwordHash string) (db.User, error)
	GetUserByID(id int64) (db.User, error)
	GetUserByEmail(email string) (db.User, error)
	UpdateUser(id int64, username, email string) (db.User, error)
	UpdateUserElo(id int64, elo int32) (db.User, error)
	UpdateUserAvatar(id int64, avatarURL string) (db.User, error)
	DeleteUser(id int64) error
	SetVerificationToken(id int64, tokenHash string, expiresAt time.Time) error
	VerifyEmailByTokenHash(tokenHash string) (db.User, error)
	SetResetToken(id int64, tokenHash string, expiresAt time.Time) error
	GetUserByResetTokenHash(tokenHash string) (db.User, error)
	UpdateUserPassword(id int64, passwordHash string) error

	// Card operations
	CreateCard(name, description, cardType, rarity string, attack, defense, manaCost int32) (db.Card, error)
	GetCard(id int64) (db.Card, error)
	ListCards() ([]db.Card, error)
	UpdateCard(id int64, name, description, cardType, rarity string, attack, defense, manaCost int32) (db.Card, error)
	UpdateCardIllustration(id int64, illustrationURL string) (db.Card, error)
	UpdateCardSound(id int64, soundURL string) (db.Card, error)

	// Deck operations
	CreateDeck(userID int64, name string, deckType string, cards []DeckCardInput) (db.Deck, error)
	GetDeck(id int64) (db.Deck, error)
	ListDecksByUser(userID int64) ([]db.Deck, error)
	DeleteDeck(id int64) error

	// DeckCard operations
	AddCardToDeck(deckID, cardID int64, quantity int32) (db.DeckCard, error)
	RemoveCardFromDeck(deckID, cardID int64) error
	ListCardsByDeck(deckID int64) ([]db.ListCardsByDeckRow, error)
	UpdateCardQuantity(deckID, cardID int64, quantity int32) (db.DeckCard, error)
	ReplaceDeckCards(deckID int64, cards []DeckCardInput) error

	// Game operations
	CreateGame(numberOfPlayers, startingLife, startingMana, maxMana, manaPerTurn, deckSize int32) (db.Game, error)
	GetGame(id int64) (db.Game, error)
	UpdateGameStatus(id int64, status string) (db.Game, error)
	UpdateGameSettings(gameID int64, numberOfPlayers, startingLife, startingMana, maxMana, manaPerTurn, deckSize int32) (db.Game, error)
	SetGameWinner(gameID, winnerID int64) (db.Game, error)
	ListGamesByUser(userID int64) ([]db.Game, error)

	// GamePlayer operations
	AddPlayerToGame(gameID, userID int64, position int32) (db.GamePlayer, error)
	GetPlayersByGame(gameID int64) ([]db.GetPlayersByGameRow, error)
	SetPlayerDeck(gameID, userID, deckID int64) (db.GamePlayer, error)
	RemovePlayerFromGame(gameID, userID int64) error

	// Effect operations
	CreateEffect(name, description string) (db.Effect, error)
	GetEffect(id int64) (db.Effect, error)
	ListEffects() ([]db.Effect, error)
	DeleteEffect(id int64) error

	// CardEffect operations
	AddEffectToCard(cardID, effectID int64, trigger db.TriggerType, targetSelector string, params json.RawMessage, orderIndex int32) (db.CardEffect, error)
	RemoveEffectFromCard(cardID, effectID int64) error
	UpdateCardEffect(id, effectID int64, trigger db.TriggerType, targetSelector string, params json.RawMessage, orderIndex int32) (db.CardEffect, error)
	RemoveCardEffectByID(id int64) error
	ListEffectsByCard(cardID int64) ([]db.Effect, error)
	ListCardEffectsByCard(cardID int64) ([]db.ListCardEffectsByCardRow, error)
	ListCardsByEffect(effectID int64) ([]db.Card, error)

	// Keyword operations
	CreateKeyword(name, description string) (db.Keyword, error)
	GetKeyword(id int64) (db.Keyword, error)
	ListKeywords() ([]db.Keyword, error)
	DeleteKeyword(id int64) error

	// CardKeyword operations
	AddKeywordToCard(cardID, keywordID int64) error
	RemoveKeywordFromCard(cardID, keywordID int64) error
	ListKeywordsByCard(cardID int64) ([]db.Keyword, error)
	ListCardsByKeyword(keywordID int64) ([]db.Card, error)

	// Friendship operations
	CreateFriendRequest(requesterID, targetID int64) (db.Friendship, error)
	GetFriendship(userA, userB int64) (db.Friendship, error)
	AcceptFriendRequest(requesterID, accepterID int64) (db.Friendship, error)
	DeleteFriendship(userA, userB int64) error
	ListFriendshipsWithUsers(userID int64) ([]db.ListFriendshipsWithUsersRow, error)
	GetUserByUsername(username string) (db.User, error)
	SearchUsersByUsername(pattern string, excludeUserID int64) ([]db.SearchUsersByUsernameRow, error)

	// Message operations
	CreateMessage(senderID, recipientID int64, content string) (db.Message, error)
	ListConversation(userA, userB int64, limit int32) ([]db.Message, error)
	ListMessagesByUser(userID int64) ([]db.Message, error)

	// Announcement operations
	CreateAnnouncement(authorID int64, content string) (db.Announcement, error)
	ListAnnouncements(limit int32) ([]db.ListAnnouncementsRow, error)
	ListActiveAnnouncements() ([]db.ListActiveAnnouncementsRow, error)
	DeactivateAnnouncement(id int64) (db.Announcement, error)
}
