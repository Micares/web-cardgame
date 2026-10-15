package game

import "github.com/Micares/web-cardgame/internal/models"

// PlayCard pays a card's mana cost and moves it out of hand. Spells resolve
// their on_cast effects immediately and go straight to the graveyard;
// everything else (creatures, equipment, buildings) enters the board and
// fires its on_enter_play/static effects. targetInstanceID is the creature
// the player chose to target, required (and validated) only if the card has
// a chosen-target effect (target_any/target_ally/target_enemy); pass 0 otherwise.
func (s *State) PlayCard(playerID int64, cardID int64, targetInstanceID int64) bool {
	if s.CurrentPlayer != playerID || (s.Phase != PhaseMain && s.Phase != PhaseAfterMain) {
		return false // Not player's turn or wrong phase
	}
	player := s.Players[playerID]
	if player == nil {
		return false
	}

	handCard, ok := player.peekHandCard(cardID)
	if !ok {
		return false
	}
	if selector, needed := chosenTargetSelector(handCard); needed {
		if !s.validChosenTarget(playerID, selector, targetInstanceID) {
			return false
		}
	}

	card, ok := player.payAndRemoveFromHand(cardID)
	if !ok {
		return false
	}
	s.MarkActed()
	card.InstanceID = s.nextCardInstanceID()
	card.BaseAttack = card.Attack
	card.BaseDefense = card.Defense
	card.SummoningSick = !HasKeyword(card, KeywordCharge)

	if card.CardType == "spell" {
		s.beginSpellCast()
		s.fireTrigger(models.TriggerOnCast, []triggerSource{{card: card, controller: playerID, chosenTarget: targetInstanceID}})
		s.endSpellCast(playerID, card)
		player.Graveyard = append(player.Graveyard, card)
		return true
	}

	if card.CardType == "equipment" {
		card.EquippedTo = targetInstanceID
	}
	player.Board = append(player.Board, card)
	s.enterPlay(card, playerID, targetInstanceID)
	return true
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
	if playerDefenderID == playerAttackerID || defender.isDefeated() {
		return false // only a living opponent can be attacked
	}

	// Drop repeated IDs: listing a creature twice must not let it hit twice.
	requested := make([]int64, 0, len(attackerCardIDs))
	seen := make(map[int64]bool, len(attackerCardIDs))
	for _, id := range attackerCardIDs {
		if !seen[id] {
			seen[id] = true
			requested = append(requested, id)
		}
	}
	for _, card := range attacker.Board {
		if HasKeyword(card, KeywordRage) && canAttack(card) && !seen[card.InstanceID] {
			requested = append(requested, card.InstanceID)
			seen[card.InstanceID] = true
		}
	}

	confirmed := make([]int64, 0, len(requested))
	var sources []triggerSource
	for _, id := range requested {
		card, ok := attacker.findBoardCard(id)
		if !ok || !canAttack(card) {
			continue
		}
		confirmed = append(confirmed, id)
		sources = append(sources, triggerSource{card: card, controller: playerAttackerID})
	}
	if len(confirmed) == 0 {
		return false
	}

	s.MarkActed()
	s.PendingAttack = true
	s.PendingAttackerID = playerAttackerID
	s.PendingDefenderID = playerDefenderID
	s.PendingAttackerCardIDs = confirmed
	s.fireTrigger(models.TriggerOnAttack, sources)

	if !hasBlocker(defender) {
		return s.resolveBlocks(playerDefenderID, nil)
	}
	return true
}

func hasBlocker(p *Player) bool {
	for _, card := range p.Board {
		if canBlock(card) {
			return true
		}
	}
	return false
}

func (s *State) DeclareBlock(playerDefenderID int64, blocks map[int64]int64) bool {
	if !s.PendingAttack || s.PendingDefenderID != playerDefenderID || s.Phase != PhaseCombat {
		return false
	}
	defender := s.Players[playerDefenderID]
	if defender == nil || s.Players[s.PendingAttackerID] == nil {
		return false
	}
	// Declaring blocks is a deliberate action: it keeps an otherwise idle
	// defender off the inactivity-forfeit track.
	delete(s.idleTimeouts, playerDefenderID)
	return s.resolveBlocks(playerDefenderID, blocks)
}

func (s *State) ResolveBlockTimeout(playerDefenderID int64) bool {
	if !s.PendingAttack || s.PendingDefenderID != playerDefenderID || s.Phase != PhaseCombat {
		return false
	}
	if s.Players[playerDefenderID] == nil || s.Players[s.PendingAttackerID] == nil {
		return false
	}
	return s.resolveBlocks(playerDefenderID, nil)
}

func (s *State) resolveBlocks(playerDefenderID int64, blocks map[int64]int64) bool {
	attacker := s.Players[s.PendingAttackerID]
	defender := s.Players[playerDefenderID]

	attackedIDs := s.PendingAttackerCardIDs
	blocks = assignGuards(attacker, defender, attackedIDs, blocks)

	// Mark the attackers as having attacked, so they can't be declared again this turn.
	for _, id := range attackedIDs {
		if card := attacker.boardCardPtr(id); card != nil {
			card.AttacksUsed++
			card.HasAttacked = true
			card.Revealed = true // a stealth creature gives itself away by attacking
		}
	}

	usedBlockers := make(map[int64]bool, len(blocks))
	damage := int32(0)
	events := make([]CombatEvent, 0, len(attackedIDs))
	for _, attackerCardID := range attackedIDs {
		attackerCard, ok := attacker.findBoardCard(attackerCardID)
		if !ok {
			continue // attacker card not found, treat as destroyed
		}

		blockerCardID, blocked := blocks[attackerCardID]
		if !blocked || usedBlockers[blockerCardID] {
			damage += attackerCard.Attack
			events = append(events, CombatEvent{
				AttackerInstanceID: attackerCard.InstanceID,
				DefenderID:         playerDefenderID,
				AttackerDamage:     attackerCard.Attack,
			})
			continue
		}

		blockerCard, ok := defender.findBoardCard(blockerCardID)
		if !ok || !canBlock(blockerCard) {
			damage += attackerCard.Attack // blocker not found or unable to block, treat as unblocked
			events = append(events, CombatEvent{
				AttackerInstanceID: attackerCard.InstanceID,
				DefenderID:         playerDefenderID,
				AttackerDamage:     attackerCard.Attack,
			})
			continue
		}
		usedBlockers[blockerCardID] = true // a creature can only block once
		if bp := defender.boardCardPtr(blockerCardID); bp != nil {
			bp.Revealed = true // a stealth creature gives itself away by blocking
		}
		s.fireTrigger(models.TriggerOnBlock, []triggerSource{{card: blockerCard, controller: playerDefenderID}})

		event := CombatEvent{
			AttackerInstanceID: attackerCard.InstanceID,
			BlockerInstanceID:  blockerCard.InstanceID,
			DefenderID:         playerDefenderID,
			AttackerDamage:     attackerCard.Attack,
		}
		if attackerCard.Attack > 0 {
			s.damageCreature(playerDefenderID, blockerCard.InstanceID, attackerCard.Attack, HasKeyword(attackerCard, KeywordPoisonous))
		}
		event.BlockerDied = !defender.hasBoardCard(blockerCard.InstanceID)
		if blockerCard.Attack > 0 && !event.BlockerDied {
			event.BlockerDamage = blockerCard.Attack
			s.damageCreature(s.PendingAttackerID, attackerCard.InstanceID, blockerCard.Attack, HasKeyword(blockerCard, KeywordPoisonous))
			event.AttackerDied = !attacker.hasBoardCard(attackerCard.InstanceID)
		}
		events = append(events, event)
	}

	s.damagePlayer(playerDefenderID, damage)

	if len(events) > 0 {
		s.combatSeq++
		s.LastCombat = &CombatResolution{Seq: s.combatSeq, AttackerID: s.PendingAttackerID, Events: events}
	}

	moreAttacksAvailable := false
	for _, id := range attackedIDs {
		if card, ok := attacker.findBoardCard(id); ok && canAttack(card) {
			moreAttacksAvailable = true
			break
		}
	}

	s.PendingAttack = false
	s.PendingAttackerID = 0
	s.PendingDefenderID = 0
	s.PendingAttackerCardIDs = nil
	if !moreAttacksAvailable {
		s.NextPhase()
	}
	return true
}

func assignGuards(attacker, defender *Player, attackedIDs []int64, blocks map[int64]int64) map[int64]int64 {
	assigned := make(map[int64]int64, len(attackedIDs))
	used := make(map[int64]bool, len(attackedIDs))
	for _, attackerID := range attackedIDs {
		blockerID, ok := blocks[attackerID]
		if !ok || used[blockerID] {
			continue
		}
		if card, found := defender.findBoardCard(blockerID); found && canBlock(card) {
			assigned[attackerID] = blockerID
			used[blockerID] = true
		}
	}
	for _, card := range defender.Board {
		if !HasKeyword(card, KeywordGuard) || !canBlock(card) || used[card.InstanceID] {
			continue
		}
		for _, attackerID := range attackedIDs {
			if _, blocked := assigned[attackerID]; blocked || !attacker.hasBoardCard(attackerID) {
				continue
			}
			assigned[attackerID] = card.InstanceID
			used[card.InstanceID] = true
			break
		}
	}
	return assigned
}

func (s *State) EndTurn(playerID int64) bool {
	if s.CurrentPlayer != playerID || s.PendingAttack {
		return false // Not player's turn, or combat still needs blocks declared
	}
	if mustAttack(s.Players[playerID]) {
		return false // a rage creature able to attack hasn't attacked yet
	}
	s.MarkActed()
	s.Phase = PhaseEnd
	s.endTurn()
	return true
}

func (s *State) ResolveOverflow(playerID int64, keep bool, discardCardID int64) bool {
	player := s.Players[playerID]
	if player == nil || len(player.Overflow) == 0 {
		return false
	}
	drawn := player.Overflow[0]

	if keep {
		idx := -1
		for i, card := range player.Hand {
			if card.ID == discardCardID {
				idx = i
				break
			}
		}
		if idx == -1 {
			return false
		}
		player.Graveyard = append(player.Graveyard, player.Hand[idx])
		player.Hand = append(player.Hand[:idx], player.Hand[idx+1:]...)
		player.Hand = append(player.Hand, drawn)
	} else {
		player.Graveyard = append(player.Graveyard, drawn)
	}

	player.Overflow = player.Overflow[1:]
	if playerID == s.CurrentPlayer {
		s.MarkActed()
	}
	return true
}

func (s *State) Forfeit(playerID int64) bool {
	player := s.Players[playerID]
	if player == nil || player.isDefeated() {
		return false
	}
	player.Life = 0

	if s.PendingAttack && (s.PendingAttackerID == playerID || s.PendingDefenderID == playerID) {
		s.PendingAttack = false
		s.PendingAttackerID = 0
		s.PendingDefenderID = 0
		s.PendingAttackerCardIDs = nil
	}
	if s.CurrentPlayer == playerID && s.livingPlayers() > 1 {
		s.passTurn()
	}
	return true
}

func (s *State) livingPlayers() int {
	n := 0
	for _, p := range s.Players {
		if !p.isDefeated() {
			n++
		}
	}
	return n
}
