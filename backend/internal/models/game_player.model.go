package models

// GamePlayer represents a player in a game
type GamePlayer struct {
	GameID   int64  `json:"game_id"`
	UserID   int64  `json:"user_id"`
	Position int32  `json:"position"`
	DeckID   *int64 `json:"deck_id,omitempty"`
}
