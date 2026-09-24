package game_test

import (
	"testing"

	"github.com/Micares/web-cardgame/internal/game"
	"github.com/Micares/web-cardgame/internal/models"
)

func newTripleState() *game.State {
	deck := make([]models.Card, 40)
	players := map[int64]*game.Player{
		1: game.NewPlayer(1, append([]models.Card(nil), deck...), 20, 0),
		2: game.NewPlayer(2, append([]models.Card(nil), deck...), 20, 0),
		3: game.NewPlayer(3, append([]models.Card(nil), deck...), 20, 0),
	}
	rules := game.Rules{StartingLife: 20, StartingMana: 1, ManaPerTurn: 1, MaxMana: 10}
	return game.NewState(1, players, []int64{1, 2, 3}, emptyCatalog, rules)
}

func TestDefeatedPlayerIsSkippedInTurnOrder(t *testing.T) {
	s := newTripleState()
	s.Players[2].Life = 0

	if _, over := s.Winner(); over {
		t.Fatalf("game should not be over yet, two players are still alive")
	}

	seen := map[int64]bool{}
	for i := 0; i < 6; i++ {
		seen[s.CurrentPlayer] = true
		if s.CurrentPlayer == 2 {
			t.Fatalf("defeated player 2 got a turn (iteration %d)", i)
		}
		if !s.EndTurn(s.CurrentPlayer) {
			t.Fatalf("ending player %d's turn should succeed", s.CurrentPlayer)
		}
	}
	if !seen[1] || !seen[3] {
		t.Errorf("both surviving players should have taken turns, saw %v", seen)
	}
}
