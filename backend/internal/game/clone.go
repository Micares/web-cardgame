package game

import "github.com/Micares/web-cardgame/internal/models"

// clone returns an independent copy of the state that can be played forward
// (the bot simulates candidate moves on it) without touching the live match.
//
// Board, hand and overflow cards are copied along with their modifiers, the
// only per-card data the engine mutates in place. Deck and graveyard cards are
// never mutated in place (only drawn from or appended to), so those slices are
// shared with their capacity clipped: any append on the copy reallocates
// instead of writing into the original's backing array.
func (s *State) clone() *State {
	c := *s
	c.Players = make(map[int64]*Player, len(s.Players))
	for id, p := range s.Players {
		c.Players[id] = p.clone()
	}
	c.TurnOrder = append([]int64(nil), s.TurnOrder...)
	c.PendingAttackerCardIDs = append([]int64(nil), s.PendingAttackerCardIDs...)
	if s.idleTimeouts != nil {
		c.idleTimeouts = make(map[int64]int, len(s.idleTimeouts))
		for id, n := range s.idleTimeouts {
			c.idleTimeouts[id] = n
		}
	}
	c.spellWatch = nil
	return &c
}

func (p *Player) clone() *Player {
	c := *p
	c.Deck = p.Deck[:len(p.Deck):len(p.Deck)]
	c.Graveyard = p.Graveyard[:len(p.Graveyard):len(p.Graveyard)]
	c.Hand = cloneCards(p.Hand)
	c.Board = cloneCards(p.Board)
	c.Overflow = cloneCards(p.Overflow)
	c.Modifiers = append([]models.TemporaryModifier(nil), p.Modifiers...)
	return &c
}

func cloneCards(cards []models.Card) []models.Card {
	if cards == nil {
		return nil
	}
	out := make([]models.Card, len(cards))
	for i, card := range cards {
		card.Modifiers = append([]models.TemporaryModifier(nil), card.Modifiers...)
		out[i] = card
	}
	return out
}

// cachedCatalog wraps a catalog lookup so repeated simulations of the same
// summon/transform effect hit the database once per bot decision, not once
// per simulated move. Not goroutine-safe: a bot decision runs on one goroutine.
func cachedCatalog(base CatalogCardProvider) CatalogCardProvider {
	if base == nil {
		return nil
	}
	type entry struct {
		card models.Card
		ok   bool
	}
	cache := make(map[int64]entry)
	return func(id int64) (models.Card, bool) {
		if e, hit := cache[id]; hit {
			return e.card, e.ok
		}
		card, ok := base(id)
		cache[id] = entry{card, ok}
		return card, ok
	}
}
