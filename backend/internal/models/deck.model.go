package models

import "time"

// Deck represents a user's deck
type Deck struct {
	ID        int64        `json:"id"`
	UserID    int64        `json:"user_id"`
	Name      string       `json:"name"`
	Cards     []CardInDeck `json:"cards,omitempty"`
	CreatedAt time.Time    `json:"created_at"`
}

// CardInDeck represents a card with its quantity inside a deck
type CardInDeck struct {
	Card     Card  `json:"card"`
	Quantity int32 `json:"quantity"`
}
