package game

import "github.com/Micares/web-cardgame/internal/models"

// Keyword names, matching the seeded rows in the keywords table.
const (
	KeywordTaunt     = "taunt"
	KeywordCharge    = "charge"
	KeywordWindfury  = "windfury"
	KeywordStealth   = "stealth"
	KeywordPoisonous = "poisonous"
	KeywordFrozen    = "frozen"
)

// HasKeyword reports whether card has the given keyword, either as a
// permanent catalog trait or as a currently-active grant_keyword modifier.
func HasKeyword(card models.Card, name string) bool {
	for _, k := range card.Keywords {
		if k.Name == name {
			return true
		}
	}
	for _, m := range card.Modifiers {
		if m.Kind == models.ModifierGrantKeyword && m.Keyword == name {
			return true
		}
	}
	return false
}

// maxAttacks returns how many times a card may attack in a single turn.
func maxAttacks(card models.Card) int32 {
	if HasKeyword(card, KeywordWindfury) {
		return 2
	}
	return 1
}
func canAttack(card models.Card) bool {
	return engaged(card)
}
func engaged(card models.Card) bool {
	if HasKeyword(card, KeywordFrozen) {
		return false
	}
	if card.SummoningSick && !HasKeyword(card, KeywordCharge) {
		return false
	}
	return card.AttacksUsed < maxAttacks(card)
}

func canBlock(card models.Card) bool {
	return engaged(card)
}
