package game

import (
	"github.com/Micares/web-cardgame/internal/models"
)

// startingHandSize is how many cards each player draws before turn 1.
const startingHandSize = 5

type Player struct {
	ID int64

	Deck      []models.Card
	Hand      []models.Card
	Board     []models.Card
	Graveyard []models.Card

	Life int
	Mana int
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
		p.drawCard()
	}
	return p
}

func (p *Player) startTurn(mana int) {
	p.Mana = mana
	p.drawCard()
}

func (p *Player) drawCard() {
	if len(p.Deck) == 0 {
		return
	}
	card := p.Deck[0]
	p.Deck = p.Deck[1:]
	p.Hand = append(p.Hand, card)
}

// playCard moves the first hand card matching cardID (the catalog ID) onto
// the board, tagging it with instanceID so it can be targeted individually
// even if another copy of the same card is already in play.
func (p *Player) playCard(cardID int64, instanceID int64) bool {
	for i, card := range p.Hand {
		if card.ID == cardID {
			manaCost := card.ManaCost
			if p.Mana < int(manaCost) {
				return false // Not enough mana
			}
			p.Mana -= int(manaCost)
			p.Hand = append(p.Hand[:i], p.Hand[i+1:]...)
			card.InstanceID = instanceID
			p.Board = append(p.Board, card)
			return true
		}
	}
	return false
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

func (p *Player) destroyCard(instanceID int64) {
	for i, card := range p.Board {
		if card.InstanceID == instanceID {
			p.Board = append(p.Board[:i], p.Board[i+1:]...)
			p.Graveyard = append(p.Graveyard, card)
			return
		}
	}
}

func (p *Player) destroyAllCards() {
	p.Graveyard = append(p.Graveyard, p.Board...)
	p.Board = []models.Card{}
}
