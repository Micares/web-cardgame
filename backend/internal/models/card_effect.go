package models

// CardEffect represents the relationship between a card and an effect
type CardEffect struct {
	CardID   int64 `json:"card_id"`
	EffectID int64 `json:"effect_id"`
}
