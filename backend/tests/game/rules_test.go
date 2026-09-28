package game_test

import (
	"encoding/json"
	"strings"
	"testing"

	"github.com/Micares/web-cardgame/internal/game"
	"github.com/Micares/web-cardgame/internal/models"
)

// The view sent to a player must never contain the opponent's hidden cards.
func TestViewOpponentCards(t *testing.T) {
	s := newDuelState()
	secret := models.Card{ID: 900, Name: "secret-card", CardType: "spell"}
	s.Players[2].Hand = append(s.Players[2].Hand, secret)
	s.Players[2].Deck = append(s.Players[2].Deck, models.Card{ID: 901, Name: "secret-deck-card"})
	s.Players[2].Overflow = []models.Card{{ID: 902, Name: "secret-overflow-card"}}
	stealthy := models.Card{
		ID: 903, Name: "secret-stealth", CardType: "creature", InstanceID: 77,
		Keywords: []models.Keyword{{Name: game.KeywordStealth}},
	}
	s.Players[2].Board = append(s.Players[2].Board, stealthy)

	view := s.ViewFor(1)
	raw, err := json.Marshal(view.Players[2])
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(string(raw), "secret-") {
		t.Errorf("opponent's private data leaked to the viewer: %s", raw)
	}

	// Sizes stay visible so the UI can show card backs.
	if got, want := len(view.Players[2].Hand), len(s.Players[2].Hand); got != want {
		t.Errorf("opponent hand size = %d, want %d", got, want)
	}
	if got, want := len(view.Players[2].Deck), len(s.Players[2].Deck); got != want {
		t.Errorf("opponent deck size = %d, want %d", got, want)
	}
}

func TestViewOwnHand(t *testing.T) {
	s := newDuelState()
	mine := models.Card{ID: 800, Name: "my-card", CardType: "spell"}
	s.Players[1].Hand = append(s.Players[1].Hand, mine)

	view := s.ViewFor(1)
	found := false
	for _, c := range view.Players[1].Hand {
		if c.ID == 800 {
			found = true
		}
	}
	if !found {
		t.Errorf("viewer must see their own hand")
	}
}

func TestOutOfTurn(t *testing.T) {
	s := newDuelState() // player 1 starts
	s.Players[2].Hand = append(s.Players[2].Hand, models.Card{ID: 500, Name: "c", CardType: "creature"})
	s.Players[2].Mana = 10
	handBefore := len(s.Players[2].Hand)

	if s.PlayCard(2, 500, 0) {
		t.Errorf("player 2 played a card during player 1's turn")
	}
	if len(s.Players[2].Hand) != handBefore {
		t.Errorf("rejected play must not remove the card from hand")
	}
	if s.EndTurn(2) {
		t.Errorf("player 2 ended player 1's turn")
	}
	if s.CurrentPlayer != 1 {
		t.Errorf("current player changed to %d", s.CurrentPlayer)
	}

	s.NextPhase() // main -> combat
	if s.DeclareAttack(2, 1, []int64{1}) {
		t.Errorf("player 2 declared an attack during player 1's turn")
	}
}

func TestUnknownPlayer(t *testing.T) {
	s := newDuelState()
	if s.PlayCard(999, 1, 0) {
		t.Errorf("unknown player must not be able to play a card")
	}
	if s.EndTurn(999) {
		t.Errorf("unknown player must not be able to end the turn")
	}
	if s.Forfeit(999) {
		t.Errorf("unknown player must not be able to forfeit")
	}
}

func TestPlayCardRules(t *testing.T) {
	s := newDuelState()
	expensive := models.Card{ID: 600, Name: "big", CardType: "creature", ManaCost: 9}
	s.Players[1].Hand = append(s.Players[1].Hand, expensive)

	if s.PlayCard(1, 600, 0) {
		t.Errorf("playing a card without enough mana must fail")
	}
	if s.PlayCard(1, 12345, 0) {
		t.Errorf("playing a card that is not in hand must fail")
	}

	s.NextPhase() // main -> combat
	cheap := models.Card{ID: 601, Name: "small", CardType: "creature"}
	s.Players[1].Hand = append(s.Players[1].Hand, cheap)
	if s.PlayCard(1, 601, 0) {
		t.Errorf("playing a creature during the combat phase must fail")
	}
}
