package game_test

import (
	"encoding/json"
	"testing"

	"github.com/Micares/web-cardgame/internal/game"
	"github.com/Micares/web-cardgame/internal/models"
)

func TestCombatPhase(t *testing.T) {
	s := newDuelState()
	creature := models.Card{ID: 101, Name: "creature", CardType: "creature", Attack: 1, Defense: 5}
	fireball := models.Card{
		ID: 401, Name: "fireball", CardType: "spell",
		Effects: []models.CardEffect{{
			Effect:         models.Effect{Name: "deal_damage"},
			Trigger:        models.TriggerOnCast,
			TargetSelector: models.TargetChosenAlly,
			Params:         json.RawMessage(`{"amount":3}`),
		}},
	}
	s.Players[1].Hand = append(s.Players[1].Hand, creature, fireball)

	if !s.PlayCard(1, 101, 0) {
		t.Fatalf("playing the creature should succeed")
	}
	creatureInPlay, _ := findBoardCardByID(s.Players[1].Board, 101)
	if !s.PlayCard(1, 401, creatureInPlay.InstanceID) {
		t.Fatalf("damaging the creature should succeed")
	}
	damaged, _ := findBoardCardByID(s.Players[1].Board, 101)
	if damaged.Defense != 2 {
		t.Fatalf("defense after the hit = %d, want 2 (5 - 3)", damaged.Defense)
	}

	s.NextPhase() // main -> combat
	s.NextPhase() // combat -> main2: no attack was pending, so this ends the combat phase and resets defense

	healed, ok := findBoardCardByID(s.Players[1].Board, 101)
	if !ok {
		t.Fatalf("creature should still be on the board")
	}
	if healed.Defense != healed.BaseDefense {
		t.Errorf("defense after the combat phase ended = %d, want %d (base)", healed.Defense, healed.BaseDefense)
	}
}

func TestBlockerDoesNotRetaliate(t *testing.T) {
	s := newDuelState()
	attacker := chargeCreature(101, 5, 5)
	s.Players[1].Hand = append(s.Players[1].Hand, attacker)
	if !s.PlayCard(1, 101, 0) {
		t.Fatalf("playing the attacker should succeed")
	}
	attackerInPlay, _ := findBoardCardByID(s.Players[1].Board, 101)

	blocker := models.Card{ID: 201, Name: "blocker", CardType: "creature", InstanceID: 9001, Attack: 10, Defense: 3}
	s.Players[2].Board = append(s.Players[2].Board, blocker)

	s.NextPhase() // main -> combat
	if !s.DeclareAttack(1, 2, []int64{attackerInPlay.InstanceID}) {
		t.Fatalf("declaring the attack should succeed")
	}
	if !s.DeclareBlock(2, map[int64]int64{attackerInPlay.InstanceID: 9001}) {
		t.Fatalf("declaring the block should succeed")
	}

	if _, ok := findBoardCardByID(s.Players[2].Board, 201); ok {
		t.Errorf("the blocker should have died to the attacker's 5 damage against its 3 defense")
	}
	survivor, ok := findBoardCardByID(s.Players[1].Board, 101)
	if !ok {
		t.Fatalf("the attacker should have survived")
	}
	if survivor.Defense != survivor.BaseDefense {
		t.Errorf("attacker defense = %d, want %d untouched - a dead blocker shouldn't strike back", survivor.Defense, survivor.BaseDefense)
	}
}

func TestBlockerRetaliates(t *testing.T) {
	s := newDuelState()
	attacker := models.Card{
		ID: 101, Name: "attacker", CardType: "creature", Attack: 2, Defense: 5,
		Keywords: []models.Keyword{{Name: game.KeywordCharge}, {Name: game.KeywordWindfury}},
	}
	s.Players[1].Hand = append(s.Players[1].Hand, attacker)
	if !s.PlayCard(1, 101, 0) {
		t.Fatalf("playing the attacker should succeed")
	}
	attackerInPlay, _ := findBoardCardByID(s.Players[1].Board, 101)

	blocker := models.Card{ID: 201, Name: "blocker", CardType: "creature", InstanceID: 9001, Attack: 1, Defense: 4}
	s.Players[2].Board = append(s.Players[2].Board, blocker)

	s.NextPhase() // main -> combat
	if !s.DeclareAttack(1, 2, []int64{attackerInPlay.InstanceID}) {
		t.Fatalf("declaring the attack should succeed")
	}
	if !s.DeclareBlock(2, map[int64]int64{attackerInPlay.InstanceID: 9001}) {
		t.Fatalf("declaring the block should succeed")
	}

	blockerAfter, ok := findBoardCardByID(s.Players[2].Board, 201)
	if !ok {
		t.Fatalf("the blocker should have survived (4 defense - 2 attack)")
	}
	if blockerAfter.Defense != 2 {
		t.Errorf("blocker defense = %d, want 2", blockerAfter.Defense)
	}
	attackerAfter, ok := findBoardCardByID(s.Players[1].Board, 101)
	if !ok {
		t.Fatalf("the attacker should have survived")
	}
	if attackerAfter.Defense != 4 {
		t.Errorf("attacker defense = %d, want 4 (took 1 damage back from the surviving blocker)", attackerAfter.Defense)
	}
}

func TestCombatResolutionEvents(t *testing.T) {
	s := newDuelState()
	blockedAttacker := chargeCreature(101, 3, 5)
	unblockedAttacker := chargeCreature(102, 2, 5)
	s.Players[1].Hand = append(s.Players[1].Hand, blockedAttacker, unblockedAttacker)
	if !s.PlayCard(1, 101, 0) || !s.PlayCard(1, 102, 0) {
		t.Fatalf("playing both attackers should succeed")
	}
	blockedInPlay, _ := findBoardCardByID(s.Players[1].Board, 101)
	unblockedInPlay, _ := findBoardCardByID(s.Players[1].Board, 102)

	blocker := models.Card{ID: 201, Name: "blocker", CardType: "creature", InstanceID: 9001, Attack: 1, Defense: 6}
	s.Players[2].Board = append(s.Players[2].Board, blocker)

	s.NextPhase() // main -> combat
	if !s.DeclareAttack(1, 2, []int64{blockedInPlay.InstanceID, unblockedInPlay.InstanceID}) {
		t.Fatalf("declaring the attack should succeed")
	}
	if !s.DeclareBlock(2, map[int64]int64{blockedInPlay.InstanceID: 9001}) {
		t.Fatalf("declaring the block should succeed")
	}

	combat := s.LastCombat
	if combat == nil {
		t.Fatalf("LastCombat should be set")
	}
	if combat.Seq == 0 {
		t.Errorf("LastCombat.Seq should be non-zero")
	}
	if combat.AttackerID != 1 {
		t.Errorf("LastCombat.AttackerID = %d, want 1", combat.AttackerID)
	}
	if len(combat.Events) != 2 {
		t.Fatalf("LastCombat.Events has %d entries, want 2", len(combat.Events))
	}

	blockedEvent := combat.Events[0]
	if blockedEvent.AttackerInstanceID != blockedInPlay.InstanceID {
		t.Errorf("event 0 attacker = %d, want %d", blockedEvent.AttackerInstanceID, blockedInPlay.InstanceID)
	}
	if blockedEvent.BlockerInstanceID != 9001 {
		t.Errorf("event 0 blocker = %d, want 9001", blockedEvent.BlockerInstanceID)
	}
	if blockedEvent.DefenderID != 2 || blockedEvent.AttackerDamage != 3 || blockedEvent.BlockerDamage != 1 {
		t.Errorf("event 0 = %+v, want defender 2, attacker damage 3, blocker damage 1", blockedEvent)
	}
	if blockedEvent.AttackerDied || blockedEvent.BlockerDied {
		t.Errorf("event 0 = %+v, neither side should have died", blockedEvent)
	}

	unblockedEvent := combat.Events[1]
	if unblockedEvent.AttackerInstanceID != unblockedInPlay.InstanceID {
		t.Errorf("event 1 attacker = %d, want %d", unblockedEvent.AttackerInstanceID, unblockedInPlay.InstanceID)
	}
	if unblockedEvent.BlockerInstanceID != 0 {
		t.Errorf("event 1 blocker = %d, want 0 (unblocked, straight to the face)", unblockedEvent.BlockerInstanceID)
	}
	if unblockedEvent.DefenderID != 2 || unblockedEvent.AttackerDamage != 2 || unblockedEvent.BlockerDamage != 0 {
		t.Errorf("event 1 = %+v, want defender 2, attacker damage 2, blocker damage 0", unblockedEvent)
	}
}
