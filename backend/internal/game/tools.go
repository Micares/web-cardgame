package game

import "github.com/Micares/web-cardgame/internal/models"

// CatalogCardProvider looks up a catalog card by ID. Effects like summon and
// transform need it to materialize a card that isn't already in play.
// The game package stays decoupled from the database: handlers wire a
// concrete implementation (backed by the repository) into NewState.
type CatalogCardProvider func(id int64) (models.Card, bool)

// chosenTargetSelector reports whether card needs the player to pick a
// single creature when it's played, and which pool (any/ally/enemy) that
// choice is restricted to. It only looks at the effects that actually fire
// when the card is played (on_cast for spells, on_enter_play/static for
// everything else) - a later trigger like on_attack can't have a
// player-chosen target at play time. Cards aren't expected to mix multiple
// chosen-target effects with different pools, so the first match wins.
func chosenTargetSelector(card models.Card) (models.TargetSelector, bool) {
	playTrigger := models.TriggerOnEnterPlay
	if card.CardType == "spell" {
		playTrigger = models.TriggerOnCast
	}
	for _, ce := range card.Effects {
		if !ce.TargetSelector.IsChosenTarget() {
			continue
		}
		if ce.Trigger == playTrigger || ce.Trigger == models.TriggerStatic {
			return ce.TargetSelector, true
		}
	}
	return "", false
}

// validChosenTarget reports whether targetInstanceID is a creature currently
// on a living player's board that matches selector's pool from controller's
// point of view. Buildings and equipment can never be chosen, and an
// eliminated player's board is out of play.
func (s *State) validChosenTarget(controller int64, selector models.TargetSelector, targetInstanceID int64) bool {
	if targetInstanceID == 0 {
		return false
	}
	for pid, p := range s.Players {
		if card, ok := p.findBoardCard(targetInstanceID); ok {
			if card.CardType != "creature" || p.isDefeated() {
				return false
			}
			switch selector {
			case models.TargetChosenAlly:
				return pid == controller
			case models.TargetChosenEnemy:
				return pid != controller
			default: // TargetChosenAny
				return true
			}
		}
	}
	return false
}
