package models

// DeckCard represents a card in a deck
type DeckCard struct {
	DeckID   int64 `json:"deck_id"`
	CardID   int64 `json:"card_id"`
	Quantity int32 `json:"quantity"`
}
