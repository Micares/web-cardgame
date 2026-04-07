package game

import (
	"github.com/Micares/web-cardgame/internal/models"
)

type Player struct {
	ID int64

	Deck      []models.Card
	Hand      []models.Card
	Board     []models.Card
	Graveyard []models.Card

	Life int
	Mana int
}

func NewPlayer(id int64, deck []models.Card, life int, mana int) *Player {
	return &Player{
		ID:   id,
		Deck: deck,
		Life: life,
		Mana: mana,
	}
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

func (p *Player) playCard(cardID int64) bool {
	for i, card := range p.Hand {
		if card.ID == cardID {
			p.Hand = append(p.Hand[:i], p.Hand[i+1:]...)
			p.Board = append(p.Board, card)
			return true
		}
	}
	return false
}

func (p *Player) declareAttack(attackerID int64) bool {
	for _, card := range p.Board {
		if card.ID == attackerID {
			return true
		}
	}
	return false
}

func (p *Player) declareBlock(blockerID int64) bool {
	for _, card := range p.Board {
		if card.ID == blockerID {
			return true
		}
	}
	return false
}
