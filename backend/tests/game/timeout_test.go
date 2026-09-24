package game_test

import (
	"testing"

	"github.com/Micares/web-cardgame/internal/game"
	"github.com/Micares/web-cardgame/internal/models"
)

func emptyCatalog(id int64) (models.Card, bool) { return models.Card{}, false }

func newDuelState() *game.State {
	deck := make([]models.Card, 40)
	players := map[int64]*game.Player{
		1: game.NewPlayer(1, append([]models.Card(nil), deck...), 20, 0),
		2: game.NewPlayer(2, append([]models.Card(nil), deck...), 20, 0),
	}
	rules := game.Rules{StartingLife: 20, StartingMana: 1, ManaPerTurn: 1, MaxMana: 10}
	return game.NewState(1, players, []int64{1, 2}, emptyCatalog, rules)
}

func idleThroughTurn(s *game.State) {
	start := s.CurrentPlayer
	for s.CurrentPlayer == start {
		s.NextPhase()
	}
}

func TestPhaseTimeoutOnlyAdvancesOnePhase(t *testing.T) {
	s := newDuelState()
	if s.Phase != game.PhaseMain || s.CurrentPlayer != 1 {
		t.Fatalf("unexpected start: phase=%q player=%d", s.Phase, s.CurrentPlayer)
	}

	s.NextPhase() // one phase-clock expiry

	if s.CurrentPlayer != 1 {
		t.Errorf("a single phase timeout must not end the turn, player is now %d", s.CurrentPlayer)
	}
	if s.Phase != game.PhaseCombat {
		t.Errorf("expected to advance to combat, got %q", s.Phase)
	}
}

func TestThreeFullyIdleTurnsForfeit(t *testing.T) {
	s := newDuelState()

	for i := 0; i < 3; i++ {
		if s.CurrentPlayer != 1 {
			t.Fatalf("round %d: expected player 1's turn, got %d", i, s.CurrentPlayer)
		}
		idleThroughTurn(s) // player 1 sits the whole turn out
		s.EndTurn(2)       // player 2 plays on
	}

	if s.Players[1].Life != 0 {
		t.Errorf("player 1 should have forfeited after 3 idle turns, life = %d", s.Players[1].Life)
	}
	winner, over := s.Winner()
	if !over || winner != 2 {
		t.Errorf("expected player 2 to win by forfeit, got winner=%d over=%v", winner, over)
	}
}

func TestActionResetsIdleStreak(t *testing.T) {
	s := newDuelState()

	// Two idle turns in a row.
	idleThroughTurn(s)
	s.EndTurn(2)
	idleThroughTurn(s)
	s.EndTurn(2)

	// Player 1 does something this turn -> the streak resets.
	if s.CurrentPlayer != 1 {
		t.Fatalf("expected player 1's turn, got %d", s.CurrentPlayer)
	}
	s.EndTurn(1)
	s.EndTurn(2)

	// Two idle turns in a row.
	s.EndTurn(2)
	idleThroughTurn(s)

	if s.Players[1].Life != 20 {
		t.Errorf("player 1 should not have forfeited, life = %d", s.Players[1].Life)
	}
	if _, over := s.Winner(); over {
		t.Errorf("game should still be going")
	}
}
func TestPartialActivityIsNotIdle(t *testing.T) {
	s := newDuelState()

	for i := 0; i < 3; i++ {
		if s.CurrentPlayer != 1 {
			t.Fatalf("round %d: expected player 1's turn, got %d", i, s.CurrentPlayer)
		}
		s.MarkActed() // player clicks make an action, even if it's just "next phase"
		idleThroughTurn(s)
		s.EndTurn(2)
	}

	if s.Players[1].Life != 20 {
		t.Errorf("player 1 acted each turn, should not forfeit, life = %d", s.Players[1].Life)
	}
}
