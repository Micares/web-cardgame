package game

import (
	"sort"

	"github.com/Micares/web-cardgame/internal/models"
)

type SpellCast struct {
	Seq               int64
	CasterID          int64
	Card              models.Card
	TargetCreatureIDs []int64
	TargetPlayerIDs   []int64
}

type spellWatch struct {
	creatures map[int64]struct{}
	players   map[int64]struct{}
}

func (s *State) beginSpellCast() {
	s.spellWatch = &spellWatch{
		creatures: make(map[int64]struct{}),
		players:   make(map[int64]struct{}),
	}
}

func (s *State) endSpellCast(casterID int64, card models.Card) {
	w := s.spellWatch
	s.spellWatch = nil
	if w == nil {
		return
	}
	s.spellSeq++
	s.LastSpell = &SpellCast{
		Seq:               s.spellSeq,
		CasterID:          casterID,
		Card:              card,
		TargetCreatureIDs: sortedKeys(w.creatures),
		TargetPlayerIDs:   sortedKeys(w.players),
	}
}

func (s *State) watchCreatures(refs []creatureRef) []creatureRef {
	if s.spellWatch != nil {
		for _, r := range refs {
			s.spellWatch.creatures[r.card.InstanceID] = struct{}{}
		}
	}
	return refs
}

func (s *State) watchPlayers(ids []int64) []int64 {
	if s.spellWatch != nil {
		for _, id := range ids {
			s.spellWatch.players[id] = struct{}{}
		}
	}
	return ids
}

func sortedKeys(m map[int64]struct{}) []int64 {
	if len(m) == 0 {
		return nil
	}
	out := make([]int64, 0, len(m))
	for k := range m {
		out = append(out, k)
	}
	sort.Slice(out, func(i, j int) bool { return out[i] < out[j] })
	return out
}
