package models

import "time"

type Deck struct {
	ID        int64        `json:"id"`
	UserID    int64        `json:"user_id"`
	Name      string       `json:"name"`
	Cards     []CardInDeck `json:"cards,omitempty"`
	CreatedAt time.Time    `json:"created_at"`
}

// CardInDeck represents the quantity of a card inside a deck
type CardInDeck struct {
	Card     Card  `json:"card"`
	Quantity int32 `json:"quantity"`
}

//TODO [KAN-7] : add other parameters like deck type, etc.
type CreateDeckRequest struct {
	Name string `json:"name"`
}

type DeckCardRequest struct {
	CardID   int64 `json:"card_id"`
	Quantity int32 `json:"quantity"`
}
