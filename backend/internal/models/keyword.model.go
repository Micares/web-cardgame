package models

// Keyword is a static combat/behavioral trait a card can carry (guard,
// charge, windfury, stealth, poisonous, frozen, ...). The game engine looks
// keywords up by Name to decide how a card behaves.
type Keyword struct {
	ID          int64  `json:"id"`
	Name        string `json:"name"`
	Description string `json:"description"`
}

type CreateKeywordRequest struct {
	Name        string `json:"name"`
	Description string `json:"description"`
}
