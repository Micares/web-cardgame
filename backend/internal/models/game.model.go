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
}

//TODO [KAN-9]: add other parameters like game mode, etc.
type CreateGameRequest struct {
	NumberOfPlayers int32 `json:"number_of_players"`
}

//TODO [KAN-10] : make status an enum
type UpdateStatusRequest struct {
	Status string `json:"status"`
}

type SetPlayerDeckRequest struct {
	DeckID int64 `json:"deck_id"`
}
