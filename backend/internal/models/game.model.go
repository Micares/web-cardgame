package models

import "time"

// Game represents a game instance
type Game struct {
	ID              int64     `json:"id"`
	NumberOfPlayers int32     `json:"number_of_players"`
	Status          string    `json:"status"`
	CurrentTurn     int32     `json:"current_turn"`
	StartedAt       time.Time `json:"started_at"`
	EndedAt         *time.Time `json:"ended_at,omitempty"`
	WinnerID        *int64    `json:"winner_id,omitempty"`
}
