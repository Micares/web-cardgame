package models

import "time"

type Deck struct {
	ID        int64        `json:"id"`
	UserID    int64        `json:"user_id"`
	Name      string       `json:"name"`
	Type      string       `json:"type"`
	CardCount int32        `json:"card_count"`
	Cards     []CardInDeck `json:"cards,omitempty"`
	CreatedAt time.Time    `json:"created_at"`
}

// CardInDeck represents the quantity of a card inside a deck
type CardInDeck struct {
	Card     Card  `json:"card"`
	Quantity int32 `json:"quantity"`
}

type CreateDeckRequest struct {
	Name  string            `json:"name"`
	Type  string            `json:"type"`
	Cards []DeckCardRequest `json:"cards"`
}

type SetDeckCardsRequest struct {
	Cards []DeckCardRequest `json:"cards"`
}

type DeckCardRequest struct {
	CardID   int64 `json:"card_id"`
	Quantity int32 `json:"quantity"`
}
