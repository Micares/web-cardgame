package game

import (
	"github.com/Micares/web-cardgame/internal/models"
)

func (s *State) PlayCard(playerID int64, cardID int64) bool {
	if s.CurrentPlayer != playerID || s.Phase != PhaseMain {
		return false // Not player's turn or wrong phase
	}
	player := s.Players[playerID]
	//TODO [WCG-13]: Add logic for sort, card effects and interactions
	return player.playCard(cardID)
}

func (s *State) Attack(playerAttackerID int64, playerDefenderID int64, attackers []models.Card) {
	if s.CurrentPlayer != playerAttackerID || s.Phase != PhaseCombat {
		return // Not player's turn or wrong phase
	}
	defender := s.Players[playerDefenderID]
	damage := 0
	for _, attacker := range attackers {
		damage += int(attacker.Attack)
	}
	//TODO [WCG-14]: Add logic for defender's cards and abilities that might reduce damage
	defender.takeDamage(damage)
	s.Phase = PhaseSecond
}

func (s *State) EndTurn(playerID int64) {
	if s.CurrentPlayer != playerID {
		return // Not player's turn
	}
	s.Phase = PhaseEnd
}

func (s *State) startCombat() {
	s.Phase = PhaseCombat
}

func (s *State) skipCombat() {
	s.Phase = PhaseSecond
}
