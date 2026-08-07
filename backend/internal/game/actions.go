package game

func (s *State) PlayCard(playerID int64, cardID int64) bool {
	if s.CurrentPlayer != playerID || (s.Phase != PhaseMain && s.Phase != PhaseAfterMain) {
		return false // Not player's turn or wrong phase
	}
	player := s.Players[playerID]
	if player == nil {
		return false
	}
	//TODO [KAN-11]: Add logic for sort, card effects and interactions
	return player.playCard(cardID, s.nextCardInstanceID())
}

func (s *State) DeclareAttack(playerAttackerID int64, playerDefenderID int64, attackerCardIDs []int64) bool {
	if s.CurrentPlayer != playerAttackerID || s.Phase != PhaseCombat || s.PendingAttack {
		return false
	}
	attacker := s.Players[playerAttackerID]
	defender := s.Players[playerDefenderID]
	if attacker == nil || defender == nil {
		return false
	}

	confirmed := make([]int64, 0, len(attackerCardIDs))
	for _, id := range attackerCardIDs {
		if attacker.hasBoardCard(id) {
			confirmed = append(confirmed, id)
		}
	}
	if len(confirmed) == 0 {
		return false
	}

	s.PendingAttack = true
	s.PendingAttackerID = playerAttackerID
	s.PendingDefenderID = playerDefenderID
	s.PendingAttackerCardIDs = confirmed
	return true
}

func (s *State) DeclareBlock(playerDefenderID int64, blocks map[int64]int64) bool {
	if !s.PendingAttack || s.PendingDefenderID != playerDefenderID || s.Phase != PhaseCombat {
		return false
	}
	attacker := s.Players[s.PendingAttackerID]
	defender := s.Players[playerDefenderID]
	if attacker == nil || defender == nil {
		return false
	}

	usedBlockers := make(map[int64]bool, len(blocks))
	damage := 0
	for _, attackerCardID := range s.PendingAttackerCardIDs {
		attackerCard, ok := attacker.findBoardCard(attackerCardID)
		if !ok {
			continue // attacker card not found, treat as destroyed
		}

		blockerCardID, blocked := blocks[attackerCardID]
		if !blocked || usedBlockers[blockerCardID] {
			damage += int(attackerCard.Attack)
			continue
		}

		blockerCard, ok := defender.findBoardCard(blockerCardID)
		if !ok {
			damage += int(attackerCard.Attack) // blocker not found, treat as unblocked
			continue
		}
		usedBlockers[blockerCardID] = true // a creature can only block once

		if int(attackerCard.Attack) >= int(blockerCard.Defense) {
			defender.destroyCard(blockerCard.InstanceID)
		}
		if int(blockerCard.Attack) >= int(attackerCard.Defense) {
			attacker.destroyCard(attackerCard.InstanceID)
		}
	}

	defender.takeDamage(damage)
	s.PendingAttack = false
	s.PendingAttackerID = 0
	s.PendingDefenderID = 0
	s.PendingAttackerCardIDs = nil
	s.NextPhase()
	return true
}

func (s *State) EndTurn(playerID int64) bool {
	if s.CurrentPlayer != playerID || s.PendingAttack {
		return false // Not player's turn, or combat still needs blocks declared
	}
	s.Phase = PhaseEnd
	s.endTurn()
	return true
}
