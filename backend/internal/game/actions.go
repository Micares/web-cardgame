package game

func (s *State) PlayCard(playerID int64, cardID int64) bool {
	if s.CurrentPlayer != playerID || s.Phase != PhaseMain {
		return false // Not player's turn or wrong phase
	}
	player := s.Players[playerID]
	if player == nil {
		return false
	}
	//TODO [WCG-13]: Add logic for sort, card effects and interactions
	return player.playCard(cardID)
}

// Attack resolves combat from playerAttackerID onto playerDefenderID.
// attackerCardIDs are resolved against the attacker's own Board — cards not
// actually present there are ignored, so a client cannot inflate damage by
// claiming ownership of cards it doesn't control.
func (s *State) Attack(playerAttackerID int64, playerDefenderID int64, attackerCardIDs []int64) bool {
	if s.CurrentPlayer != playerAttackerID || s.Phase != PhaseCombat {
		return false // Not player's turn or wrong phase
	}
	attacker := s.Players[playerAttackerID]
	defender := s.Players[playerDefenderID]
	if attacker == nil || defender == nil {
		return false
	}

	damage := 0
	for _, cardID := range attackerCardIDs {
		for _, card := range attacker.Board {
			if card.ID == cardID {
				damage += int(card.Attack)
				break
			}
		}
	}
	//TODO [WCG-14]: Add logic for defender's cards and abilities that might reduce damage
	defender.takeDamage(damage)
	s.Phase = PhaseSecond
	return true
}

func (s *State) EndTurn(playerID int64) bool {
	if s.CurrentPlayer != playerID {
		return false // Not player's turn
	}
	s.Phase = PhaseEnd
	return true
}

func (s *State) startCombat() {
	s.Phase = PhaseCombat
}

func (s *State) skipCombat() {
	s.Phase = PhaseSecond
}
