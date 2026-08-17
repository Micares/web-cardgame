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

// canAttack reports whether a card is currently allowed to attack: it must
// not be frozen, must not have exhausted its attacks for the turn, and must
// either have charge or have survived to the controller's next turn.
func canAttack(card models.Card) bool {
	if HasKeyword(card, KeywordFrozen) {
		return false
	}
	if card.SummoningSick && !HasKeyword(card, KeywordCharge) {
		return false
	}
	return card.AttacksUsed < maxAttacks(card)
}

// canBlock reports whether a card is currently allowed to be declared as a blocker.
func canBlock(card models.Card) bool {
	return !HasKeyword(card, KeywordFrozen)
}
