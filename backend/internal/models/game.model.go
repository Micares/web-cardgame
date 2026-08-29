package models

import "time"

type Game struct {
	ID              int64      `json:"id"`
	NumberOfPlayers int32      `json:"number_of_players"`
	Status          string     `json:"status"`
	CurrentTurn     int32      `json:"current_turn"`
	StartedAt       time.Time  `json:"started_at"`
	EndedAt         *time.Time `json:"ended_at,omitempty"`
	WinnerID        *int64     `json:"winner_id,omitempty"`
	StartingLife    int32      `json:"starting_life"`
	StartingMana    int32      `json:"starting_mana"`
	MaxMana         int32      `json:"max_mana"`
	ManaPerTurn     int32      `json:"mana_per_turn"`
}

type CreateGameRequest struct {
	NumberOfPlayers int32 `json:"number_of_players"`
	StartingLife    int32 `json:"starting_life"`
	StartingMana    int32 `json:"starting_mana"`
	MaxMana         int32 `json:"max_mana"`
	ManaPerTurn     int32 `json:"mana_per_turn"`
}

//TODO [KAN-10] : make status an enum
type UpdateStatusRequest struct {
	Status string `json:"status"`
}

type UpdateGameSettingsRequest struct {
	NumberOfPlayers int32 `json:"number_of_players"`
	StartingLife    int32 `json:"starting_life"`
	StartingMana    int32 `json:"starting_mana"`
	MaxMana         int32 `json:"max_mana"`
	ManaPerTurn     int32 `json:"mana_per_turn"`
}

type SetPlayerDeckRequest struct {
	DeckID int64 `json:"deck_id"`
}
