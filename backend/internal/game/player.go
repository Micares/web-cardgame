package game

import (
	"github.com/Micares/web-cardgame/internal/models"
)

const startingHandSize = 5
const maxHandSize = 10

type Player struct {
	ID int64

	Deck      []models.Card
	Hand      []models.Card
	Board     []models.Card
	Graveyard []models.Card
	Overflow  []models.Card

	Life int
	Mana int

	// fatigue counts how many times this player has drawn from an empty deck;
	// each such draw deals that many points of damage instead of a card.
	fatigue int

	// Modifiers holds player-level temporary effects (currently only
	// prevent_damage shields on the player's own life total).
	Modifiers []models.TemporaryModifier
}

// NewPlayer builds a player and deals their opening hand from the deck.
func NewPlayer(id int64, deck []models.Card, life int, mana int) *Player {
	p := &Player{
		ID:   id,
		Deck: deck,
		Life: life,
		Mana: mana,
	}
	for i := 0; i < startingHandSize; i++ {
		p.draw(false)
	}
	return p
}

func (p *Player) startTurn(mana int) {
	p.Mana = mana
}

func (p *Player) drawCard() {
	p.draw(true)
}

func (p *Player) draw(applyFatigue bool) {
	if len(p.Deck) == 0 {
		if applyFatigue {
			p.fatigue++
			p.takeDamage(p.fatigue)
		}
		return
	}
	card := p.Deck[0]
	p.Deck = p.Deck[1:]
	if len(p.Hand) >= maxHandSize {
		p.Overflow = append(p.Overflow, card)
		return
	}
	p.Hand = append(p.Hand, card)
}

// peekHandCard looks up the first hand card matching cardID without paying
// for or removing it - used to inspect a card (e.g. whether it needs a
// chosen target) before committing to playing it.
func (p *Player) peekHandCard(cardID int64) (models.Card, bool) {
	for _, card := range p.Hand {
		if card.ID == cardID {
			return card, true
		}
	}
	return models.Card{}, false
}

// payAndRemoveFromHand pays the mana cost for the first hand card matching
// cardID (the catalog ID) and removes it from the hand, leaving the caller
// to decide what happens next (enter the board, resolve as a spell, ...).
func (p *Player) payAndRemoveFromHand(cardID int64) (models.Card, bool) {
	for i, card := range p.Hand {
		if card.ID == cardID {
			if p.Mana < int(card.ManaCost) {
				return models.Card{}, false // Not enough mana
			}
			p.Mana -= int(card.ManaCost)
			p.Hand = append(p.Hand[:i], p.Hand[i+1:]...)
			return card, true
		}
	}
	return models.Card{}, false
}

func (p *Player) takeDamage(amount int) {
	p.Life -= amount
}

func (p *Player) isDefeated() bool {
	return p.Life <= 0
}

// findBoardCard looks up a card currently on the board by instance ID
func (p *Player) findBoardCard(instanceID int64) (models.Card, bool) {
	for _, card := range p.Board {
		if card.InstanceID == instanceID {
			return card, true
		}
	}
	return models.Card{}, false
}

func (p *Player) hasBoardCard(instanceID int64) bool {
	_, ok := p.findBoardCard(instanceID)
	return ok
}

// boardCardPtr looks up a board card by instance ID for in-place mutation
// (stat changes, modifiers, ...). It becomes invalid after any append/remove
// on p.Board, so callers must not hold onto it across those calls.
func (p *Player) boardCardPtr(instanceID int64) *models.Card {
	for i := range p.Board {
		if p.Board[i].InstanceID == instanceID {
			return &p.Board[i]
		}
	}
	return nil
}

// removeBoardCard removes and returns a card from the board without any
// further bookkeeping - callers decide where it goes next (graveyard, hand, ...).
func (p *Player) removeBoardCard(instanceID int64) (models.Card, bool) {
	for i, card := range p.Board {
		if card.InstanceID == instanceID {
			p.Board = append(p.Board[:i], p.Board[i+1:]...)
			return card, true
		}
	}
	return models.Card{}, false
}

func (p *Player) destroyCard(instanceID int64) {
	if card, ok := p.removeBoardCard(instanceID); ok {
		p.Graveyard = append(p.Graveyard, card)
	}
}

func (p *Player) destroyAllCards() {
	p.Graveyard = append(p.Graveyard, p.Board...)
	p.Board = []models.Card{}
}
