package game

import (
	"math/rand"

	"github.com/Micares/web-cardgame/internal/models"
)

// ViewFor returns a copy of the game state with each ennemi player's deck and hand replaced by blank cards,
// so the viewer can't see them. The viewer's own deck and hand are left intact but shuffled.
func (s *State) ViewFor(viewerID int64) State {
	view := *s
	players := make(map[int64]*Player, len(s.Players))
	for id, p := range s.Players {
		copyP := *p
		copyP.Board = gameBoard(p.Board, id == viewerID)
		if id == viewerID {
			copyP.Deck = shuffledCopy(p.Deck)
		} else {
			copyP.Deck = blankCards(len(p.Deck))
			copyP.Hand = blankCards(len(p.Hand))
			copyP.Overflow = blankCards(len(p.Overflow))
		}
		players[id] = &copyP
	}
	view.Players = players
	return view
}

func gameBoard(cards []models.Card, isOwner bool) []models.Card {
	out := make([]models.Card, len(cards))
	for i, c := range cards {
		c.Engaged = engaged(c)
		c.Keywords = effectiveKeywords(c)
		if !isOwner && stealthHidden(c) {
			c = maskStealthCard(c)
		}
		out[i] = c
	}
	return out
}

func effectiveKeywords(card models.Card) []models.Keyword {
	out := make([]models.Keyword, 0, len(card.Keywords))
	seen := make(map[string]bool, len(card.Keywords))
	for _, k := range card.Keywords {
		out = append(out, k)
		seen[k.Name] = true
	}
	for _, m := range card.Modifiers {
		if m.Kind == models.ModifierGrantKeyword && !seen[m.Keyword] {
			seen[m.Keyword] = true
			out = append(out, models.Keyword{Name: m.Keyword})
		}
	}
	return out
}

func maskStealthCard(c models.Card) models.Card {
	return models.Card{
		InstanceID: c.InstanceID,
		CardType:   c.CardType,
		Engaged:    c.Engaged,
		EquippedTo: c.EquippedTo,
		Hidden:     true,
	}
}

func shuffledCopy(cards []models.Card) []models.Card {
	out := make([]models.Card, len(cards))
	copy(out, cards)
	rand.Shuffle(len(out), func(i, j int) { out[i], out[j] = out[j], out[i] })
	return out
}

func blankCards(n int) []models.Card {
	return make([]models.Card, n)
}
