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
			manaCost := card.ManaCost
			if p.Mana < int(manaCost) {
				return false // Not enough mana
			}
			p.Mana -= int(manaCost)
			p.Hand = append(p.Hand[:i], p.Hand[i+1:]...)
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

func (p *Player) destroyCard(cardID int64) {
	for i, card := range p.Board {
		if card.ID == cardID {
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
