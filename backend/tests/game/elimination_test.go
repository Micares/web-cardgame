package game_test

import (
	"encoding/json"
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

// An eliminated player is out of the game: they can't be attacked, and the
// creatures left on their board can't be chosen as targets.
func TestEliminatedPlayerIsOutOfPlay(t *testing.T) {
	s := newTripleState()
	leftover := models.Card{ID: 710, Name: "leftover", CardType: "creature", Defense: 3, InstanceID: 900}
	s.Players[3].Board = append(s.Players[3].Board, leftover)
	s.Players[3].Life = 0

	zap := models.Card{
		ID: 711, Name: "zap", CardType: "spell",
		Effects: []models.CardEffect{{
			Effect:         models.Effect{Name: "deal_damage"},
			Trigger:        models.TriggerOnCast,
			TargetSelector: models.TargetChosenEnemy,
			Params:         json.RawMessage(`{"amount":1}`),
		}},
	}
	s.Players[1].Hand = append(s.Players[1].Hand, zap, chargeCreature(712, 2, 2))

	if s.PlayCard(1, 711, leftover.InstanceID) {
		t.Errorf("a creature on an eliminated player's board must not be targetable")
	}
	if !s.PlayCard(1, 712, 0) {
		t.Fatalf("playing the creature should succeed")
	}
	attacker, _ := findBoardCardByID(s.Players[1].Board, 712)

	s.NextPhase() // main -> combat
	if s.DeclareAttack(1, 3, []int64{attacker.InstanceID}) {
		t.Errorf("an eliminated player must not be attackable")
	}
	if !s.DeclareAttack(1, 2, []int64{attacker.InstanceID}) {
		t.Errorf("attacking a living opponent should succeed")
	}
}
