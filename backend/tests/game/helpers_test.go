package game_test

import (
	"github.com/Micares/web-cardgame/internal/game"
	"github.com/Micares/web-cardgame/internal/models"
)

// findBoardCardByID looks up a card on a board by its catalog ID, returning
// its current in-play state and whether it was found.
func findBoardCardByID(board []models.Card, id int64) (models.Card, bool) {
	for _, c := range board {
		if c.ID == id {
			return c, true
		}
	}
	return models.Card{}, false
}

// chargeCreature builds a creature card with the Charge keyword, so combat
// tests can attack the same turn it's played instead of waiting out
// summoning sickness.
func chargeCreature(id int64, attack, defense int32) models.Card {
	return models.Card{
		ID: id, Name: "charger", CardType: "creature",
		Attack: attack, Defense: defense,
		Keywords: []models.Keyword{{Name: game.KeywordCharge}},
	}
}
