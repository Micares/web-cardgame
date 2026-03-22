package models

// Effect represents the link between a card and its effect
type Effect struct {
	ID          int64  `json:"id"`
	Name        string `json:"name"`
	Description string `json:"description"`
}
