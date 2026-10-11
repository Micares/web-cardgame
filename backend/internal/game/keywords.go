package game

import "github.com/Micares/web-cardgame/internal/models"

// Keyword names, matching the seeded rows in the keywords table.
const (
	KeywordGuard     = "guard"
	KeywordCharge    = "charge"
	KeywordWindfury  = "windfury"
	KeywordStealth   = "stealth"
	KeywordPoisonous = "poisonous"
	KeywordFrozen    = "frozen"
	KeywordRage      = "rage"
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

// canAttack reports whether card may be declared as an attacker - guard
// creatures only ever defend, even if otherwise engaged.
func canAttack(card models.Card) bool {
	if HasKeyword(card, KeywordGuard) {
		return false
	}
	return engaged(card)
}
func engaged(card models.Card) bool {
	if card.CardType != "creature" {
		return false
	}
	if HasKeyword(card, KeywordFrozen) {
		return false
	}
	if card.SummoningSick && !HasKeyword(card, KeywordCharge) {
		return false
	}
	return card.AttacksUsed < maxAttacks(card)
}

// canBlock reports whether card is able to act as a blocker - rage creatures
// are too reckless to defend and can never block, even if otherwise engaged.
func canBlock(card models.Card) bool {
	if HasKeyword(card, KeywordRage) {
		return false
	}
	return engaged(card)
}

func mustAttack(player *Player) bool {
	for _, card := range player.Board {
		if HasKeyword(card, KeywordRage) && canAttack(card) {
			return true
		}
	}
	return false
}

func stealthHidden(card models.Card) bool {
	return HasKeyword(card, KeywordStealth) && !card.Revealed
}
