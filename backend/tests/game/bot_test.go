package game_test

import (
	"encoding/json"
	"testing"

	"github.com/Micares/web-cardgame/internal/game"
	"github.com/Micares/web-cardgame/internal/models"
)

// botDeck is a 40-card deck of plain creatures across the mana curve.
func botDeck() []models.Card {
	deck := make([]models.Card, 0, 40)
	for i := 0; i < 40; i++ {
		cost := int32(1 + i%6)
		deck = append(deck, models.Card{
			ID: int64(100 + cost), Name: "creature", CardType: "creature",
			ManaCost: cost, Attack: cost, Defense: cost + 1,
		})
	}
	return deck
}

func newBotDuel() *game.State {
	players := map[int64]*game.Player{
		1: game.NewPlayer(1, botDeck(), 20, 0),
		2: game.NewPlayer(2, botDeck(), 20, 0),
	}
	rules := game.Rules{StartingLife: 20, StartingMana: 1, ManaPerTurn: 1, MaxMana: 10}
	return game.NewState(1, players, []int64{1, 2}, emptyCatalog, rules)
}

// emptyBoardDuel is a duel with empty hands, so a test can set up exactly the
// cards it needs.
func emptyBoardDuel() *game.State {
	s := newDuelState()
	for _, p := range s.Players {
		p.Hand = nil
	}
	return s
}

func TestBotVersusBotFinishesTheGame(t *testing.T) {
	s := newBotDuel()
	const maxSteps = 5000
	for step := 0; step < maxSteps; step++ {
		if _, over := s.Winner(); over {
			if s.TurnNumber < 4 {
				t.Fatalf("game ended suspiciously early, on turn %d", s.TurnNumber)
			}
			return
		}
		acted := false
		for _, id := range []int64{1, 2} {
			if s.BotMustAct(id) {
				if !s.BotStep(id) {
					t.Fatalf("step %d: bot %d had to act but did nothing", step, id)
				}
				acted = true
				break
			}
		}
		if !acted {
			t.Fatalf("step %d: neither bot has a move (phase %s, player %d)", step, s.Phase, s.CurrentPlayer)
		}
	}
	t.Fatalf("no winner after %d bot steps (turn %d)", maxSteps, s.TurnNumber)
}

func TestBotPlaysCreatureWhenItCan(t *testing.T) {
	s := emptyBoardDuel()
	s.Players[1].Hand = []models.Card{{ID: 7, Name: "bear", CardType: "creature", Attack: 2, Defense: 2}}

	if !s.BotStep(1) {
		t.Fatalf("bot should have acted")
	}
	if _, ok := findBoardCardByID(s.Players[1].Board, 7); !ok {
		t.Fatalf("bot should have played its free creature, board = %+v", s.Players[1].Board)
	}
}

func TestBotAimsRemovalAtTheEnemy(t *testing.T) {
	s := emptyBoardDuel()
	mine := models.Card{ID: 10, Name: "mine", CardType: "creature", Attack: 3, Defense: 3}
	theirs := models.Card{ID: 20, Name: "theirs", CardType: "creature", Attack: 3, Defense: 3}
	s.Players[2].Hand = []models.Card{theirs}
	s.Players[1].Hand = []models.Card{mine}
	s.PlayCard(1, 10, 0)
	s.CurrentPlayer = 2 // let player 2 put its creature down too, then hand the turn back
	s.PlayCard(2, 20, 0)
	s.CurrentPlayer = 1

	s.Players[1].Hand = []models.Card{{
		ID: 30, Name: "bolt", CardType: "spell",
		Effects: []models.CardEffect{{
			Effect:         models.Effect{Name: "deal_damage"},
			Trigger:        models.TriggerOnCast,
			TargetSelector: models.TargetChosenAny,
			Params:         json.RawMessage(`{"amount":5}`),
		}},
	}}

	if !s.BotStep(1) {
		t.Fatalf("bot should have acted")
	}
	if _, ok := findBoardCardByID(s.Players[2].Board, 20); ok {
		t.Fatalf("bot should have killed the enemy creature")
	}
	if _, ok := findBoardCardByID(s.Players[1].Board, 10); !ok {
		t.Fatalf("bot hit its own creature")
	}
}

func TestBotAttacksForLethal(t *testing.T) {
	s := emptyBoardDuel()
	s.Players[1].Hand = []models.Card{chargeCreature(10, 5, 1)}
	s.PlayCard(1, 10, 0)
	s.Players[2].Life = 4
	s.NextPhase() // main -> combat

	if !s.BotStep(1) {
		t.Fatalf("bot should have acted")
	}
	if winner, over := s.Winner(); !over || winner != 1 {
		t.Fatalf("bot should have attacked for lethal, opponent life = %d", s.Players[2].Life)
	}
}

func TestBotChumpBlocksToSurvive(t *testing.T) {
	s := emptyBoardDuel()
	// Player 2 (the bot) gets a blocker that has been in play since its last turn.
	s.CurrentPlayer = 2
	s.Players[2].Hand = []models.Card{{ID: 20, Name: "wall", CardType: "creature", Attack: 1, Defense: 1}}
	s.PlayCard(2, 20, 0)
	s.EndTurn(2)
	for s.CurrentPlayer != 1 {
		s.EndTurn(s.CurrentPlayer)
	}
	s.Players[2].Life = 3

	s.Players[1].Hand = []models.Card{chargeCreature(10, 5, 5)}
	s.PlayCard(1, 10, 0)
	s.NextPhase() // main -> combat
	attacker, _ := findBoardCardByID(s.Players[1].Board, 10)
	if !s.DeclareAttack(1, 2, []int64{attacker.InstanceID}) {
		t.Fatalf("attack should be declared")
	}
	if !s.BotMustAct(2) {
		t.Fatalf("the defending bot should have blocks to declare")
	}

	if !s.BotStep(2) {
		t.Fatalf("bot should have blocked")
	}
	if s.Players[2].Life != 3 {
		t.Fatalf("bot should have chump blocked the lethal attacker, life = %d", s.Players[2].Life)
	}
}

func TestBotSearchLeavesLiveStateAlone(t *testing.T) {
	s := emptyBoardDuel()
	s.Players[1].Hand = []models.Card{{ID: 10, Name: "mine", CardType: "creature", Attack: 1, Defense: 1}}
	s.PlayCard(1, 10, 0)
	s.CurrentPlayer = 2
	s.Players[2].Hand = []models.Card{{ID: 20, Name: "theirs", CardType: "creature", Attack: 2, Defense: 2}}
	s.PlayCard(2, 20, 0)
	s.CurrentPlayer = 1

	// Casting this would kill the bot's own creature and only scratch the
	// enemy's, so the bot simulates it and turns it down - and the simulated
	// damage must not leak into the live match.
	s.Players[1].Hand = []models.Card{{
		ID: 30, Name: "quake", CardType: "spell",
		Effects: []models.CardEffect{{
			Effect:         models.Effect{Name: "deal_damage"},
			Trigger:        models.TriggerOnCast,
			TargetSelector: models.TargetAll,
			Params:         json.RawMessage(`{"amount":1}`),
		}},
	}}
	s.BotStep(1)

	if len(s.Players[1].Hand) != 1 {
		t.Fatalf("bot should have kept the self-damaging spell, hand = %+v", s.Players[1].Hand)
	}
	if _, ok := findBoardCardByID(s.Players[1].Board, 10); !ok {
		t.Fatalf("bot's own creature died from a spell that was only simulated")
	}
	if theirs, _ := findBoardCardByID(s.Players[2].Board, 20); theirs.Defense != 2 {
		t.Fatalf("enemy creature took simulated damage: defense = %d, want 2", theirs.Defense)
	}
}
