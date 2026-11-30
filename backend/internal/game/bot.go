package game

import (
	"sort"

	"github.com/Micares/web-cardgame/internal/models"
)

// The bot is a greedy one-ply search: for each legal move it plays the move
// forward on a copy of the state (see clone) through the real engine, scores
// the resulting position with evaluate, and keeps the best. Because moves go
// through the engine, every card effect - including ones added later from the
// admin panel - is understood without bot-specific code. A full minimax would
// be both costly and unreliable here: hands and deck order are hidden and the
// branching factor of a turn is large. One decision costs at most a few
// hundred cheap simulations (well under a millisecond each).
//
// The bot reads only public information about its opponents: their life,
// board and hand size. It never looks at their hand contents or deck order.

const (
	winScore = 1e6

	// minGain is how much better than doing nothing a move must score to be
	// played - keeps the bot from churning on moves that change nothing.
	minGain = 0.05

	// manaUseBonus nudges ties towards spending mana, since unspent mana is lost.
	manaUseBonus = 0.1

	handCardValue    = 1.0
	lowLifeThreshold = 10
	exposureWeight   = 0.5
	lethalThreatCost = 200
)

// BotMustAct reports whether the bot playing botID has a decision to make
// right now: an overflow draw to resolve, blocks to declare, or its own turn.
func (s *State) BotMustAct(botID int64) bool {
	p := s.Players[botID]
	if s.Finished || p == nil || p.isDefeated() {
		return false
	}
	if len(p.Overflow) > 0 {
		return true
	}
	if s.PendingAttack {
		return s.PendingDefenderID == botID
	}
	return s.CurrentPlayer == botID
}

// BotStep makes one decision for the bot playing botID and applies it to the
// live state: resolve an overflow draw, declare blocks, play one card, declare
// one attack, or move on to the next phase. The caller broadcasts the new
// state and calls BotStep again (after a short pause, so players can follow)
// for as long as BotMustAct holds. It returns false if there was nothing to do.
func (s *State) BotStep(botID int64) bool {
	if !s.BotMustAct(botID) {
		return false
	}
	bot := s.Players[botID]
	if len(bot.Overflow) > 0 {
		keep, discard := chooseOverflow(bot)
		return s.ResolveOverflow(botID, keep, discard)
	}

	search := s.searchRoot()
	if s.PendingAttack {
		if s.DeclareBlock(botID, search.chooseBlocks(botID)) {
			return true
		}
		return s.ResolveBlockTimeout(botID)
	}

	switch s.Phase {
	case PhaseMain, PhaseAfterMain:
		if cardID, target, ok := search.choosePlay(botID); ok && s.PlayCard(botID, cardID, target) {
			return true
		}
	case PhaseCombat:
		if defenderID, attackers, ok := search.chooseAttack(botID); ok && s.DeclareAttack(botID, defenderID, attackers) {
			return true
		}
	}
	s.MarkActed()
	s.NextPhase()
	return true
}

// searchRoot is the copy every simulation of one decision starts from, with
// catalog lookups cached for the duration of that decision.
func (s *State) searchRoot() *State {
	root := s.clone()
	root.catalog = cachedCatalog(s.catalog)
	return root
}

// choosePlay picks the card (and target) whose play improves the bot's
// position the most, or ok=false if no play beats holding the cards.
func (s *State) choosePlay(botID int64) (cardID, target int64, ok bool) {
	bot := s.Players[botID]
	best := s.evaluate(botID) + minGain
	tried := make(map[int64]bool, len(bot.Hand))
	for _, card := range bot.Hand {
		if tried[card.ID] || int(card.ManaCost) > bot.Mana {
			continue
		}
		tried[card.ID] = true
		targets := []int64{0}
		if selector, needed := chosenTargetSelector(card); needed {
			targets = s.chosenTargets(botID, selector)
		}
		for _, t := range targets {
			sim := s.clone()
			if !sim.PlayCard(botID, card.ID, t) {
				continue
			}
			score := sim.evaluate(botID) + manaUseBonus*float64(card.ManaCost)
			if score > best {
				best, cardID, target, ok = score, card.ID, t, true
			}
		}
	}
	return cardID, target, ok
}

// chosenTargets lists every creature a chosen-target card could be aimed at.
func (s *State) chosenTargets(controller int64, selector models.TargetSelector) []int64 {
	var targets []int64
	for _, p := range s.Players {
		for _, c := range p.Board {
			if s.validChosenTarget(controller, selector, c.InstanceID) {
				targets = append(targets, c.InstanceID)
			}
		}
	}
	return targets
}

// chooseAttack builds the attacking group greedily: starting from the rage
// creatures that must attack anyway, it keeps adding the creature that helps
// the most, then also tries an all-out attack the greedy steps can miss
// (e.g. lethal only when everyone swings). ok=false means don't attack.
func (s *State) chooseAttack(botID int64) (defenderID int64, attackers []int64, ok bool) {
	bot := s.Players[botID]
	defenderID, found := s.weakestOpponent(botID)
	if !found {
		return 0, nil, false
	}
	var candidates, chosen []int64
	for _, c := range bot.Board {
		if !canAttack(c) {
			continue
		}
		if HasKeyword(c, KeywordRage) {
			chosen = append(chosen, c.InstanceID)
		} else {
			candidates = append(candidates, c.InstanceID)
		}
	}

	best := s.evaluate(botID) + minGain
	if len(chosen) > 0 {
		best = s.simulateAttack(botID, defenderID, chosen)
	}
	for len(candidates) > 0 {
		pick, pickScore := -1, best
		for i, id := range candidates {
			if score := s.simulateAttack(botID, defenderID, append(append([]int64(nil), chosen...), id)); score > pickScore {
				pick, pickScore = i, score
			}
		}
		if pick < 0 {
			break
		}
		chosen = append(chosen, candidates[pick])
		candidates = append(candidates[:pick], candidates[pick+1:]...)
		best = pickScore
	}
	if len(candidates) > 0 {
		all := append(append([]int64(nil), chosen...), candidates...)
		if s.simulateAttack(botID, defenderID, all) > best {
			chosen = all
		}
	}
	return defenderID, chosen, len(chosen) > 0
}

// simulateAttack plays an attack forward on a copy, with the defender
// blocking as predictBlocks expects, and scores the outcome for the bot.
func (s *State) simulateAttack(botID, defenderID int64, attackers []int64) float64 {
	sim := s.clone()
	if !sim.DeclareAttack(botID, defenderID, attackers) {
		return -winScore
	}
	if sim.PendingAttack {
		sim.DeclareBlock(defenderID, sim.predictBlocks(defenderID))
	}
	return sim.evaluate(botID)
}

// weakestOpponent is the living opponent with the least life left.
func (s *State) weakestOpponent(botID int64) (int64, bool) {
	best, found := int64(0), false
	for _, id := range s.TurnOrder {
		p := s.Players[id]
		if id == botID || p == nil || p.isDefeated() {
			continue
		}
		if !found || p.Life < s.Players[best].Life {
			best, found = id, true
		}
	}
	return best, found
}

// chooseBlocks assigns the bot's blockers one attacker at a time, biggest
// attacker first, keeping each block only if the simulated combat comes out
// better for the bot - which covers good trades as well as chump blocks that
// prevent lethal damage.
func (s *State) chooseBlocks(botID int64) map[int64]int64 {
	attacker := s.Players[s.PendingAttackerID]
	defender := s.Players[botID]
	attackers := s.livingCards(attacker, s.PendingAttackerCardIDs)
	sort.Slice(attackers, func(i, j int) bool { return attackers[i].Attack > attackers[j].Attack })

	blocks := map[int64]int64{}
	used := map[int64]bool{}
	best := s.simulateBlocks(botID, blocks)
	for _, a := range attackers {
		pick := int64(0)
		for _, b := range defender.Board {
			if used[b.InstanceID] || !canBlock(b) {
				continue
			}
			blocks[a.InstanceID] = b.InstanceID
			if score := s.simulateBlocks(botID, blocks); score > best {
				best, pick = score, b.InstanceID
			}
			delete(blocks, a.InstanceID)
		}
		if pick != 0 {
			blocks[a.InstanceID] = pick
			used[pick] = true
		}
	}
	return blocks
}

func (s *State) simulateBlocks(botID int64, blocks map[int64]int64) float64 {
	sim := s.clone()
	sim.DeclareBlock(botID, blocks)
	return sim.evaluate(botID)
}

// predictBlocks guesses how an opponent will block, with a cheap rule of thumb
// rather than a search: block when the blocker survives or trades for
// something at least as valuable, and chump block only to avoid dying.
func (s *State) predictBlocks(defenderID int64) map[int64]int64 {
	attacker := s.Players[s.PendingAttackerID]
	defender := s.Players[defenderID]
	attackers := s.livingCards(attacker, s.PendingAttackerCardIDs)
	sort.Slice(attackers, func(i, j int) bool { return attackers[i].Attack > attackers[j].Attack })

	incoming := 0
	for _, a := range attackers {
		incoming += int(a.Attack)
	}
	blocks := map[int64]int64{}
	used := map[int64]bool{}
	for _, a := range attackers {
		var pick *models.Card
		for i := range defender.Board {
			b := &defender.Board[i]
			if used[b.InstanceID] || !canBlock(*b) {
				continue
			}
			survives := b.Defense+b.Shield > a.Attack && !HasKeyword(a, KeywordPoisonous)
			kills := b.Attack >= a.Defense+a.Shield || (b.Attack > 0 && HasKeyword(*b, KeywordPoisonous))
			goodTrade := kills && cardValue(*b) <= cardValue(a)
			lethal := incoming >= defender.Life
			if !survives && !goodTrade && !lethal {
				continue
			}
			if pick == nil || cardValue(*b) < cardValue(*pick) {
				pick = b
			}
		}
		if pick != nil {
			blocks[a.InstanceID] = pick.InstanceID
			used[pick.InstanceID] = true
			incoming -= int(a.Attack)
		}
	}
	return blocks
}

func (s *State) livingCards(p *Player, instanceIDs []int64) []models.Card {
	out := make([]models.Card, 0, len(instanceIDs))
	for _, id := range instanceIDs {
		if c, ok := p.findBoardCard(id); ok {
			out = append(out, c)
		}
	}
	return out
}

// chooseOverflow keeps an overflow draw only if it costs more than the
// cheapest card in hand, which is discarded instead - a rough proxy for
// "the drawn card is better".
func chooseOverflow(p *Player) (keep bool, discardCardID int64) {
	if len(p.Hand) == 0 {
		return false, 0
	}
	cheapest := p.Hand[0]
	for _, c := range p.Hand[1:] {
		if c.ManaCost < cheapest.ManaCost {
			cheapest = c
		}
	}
	if p.Overflow[0].ManaCost > cheapest.ManaCost {
		return true, cheapest.ID
	}
	return false, 0
}

// evaluate scores the position from playerID's point of view: higher is
// better. It weighs life totals (with low life counting extra), the value of
// each side's board, cards in hand, and how much damage the opponents could
// push through next turn against the creatures left to block.
func (s *State) evaluate(playerID int64) float64 {
	me := s.Players[playerID]
	if me.isDefeated() {
		return -winScore
	}
	score := lifeValue(me.Life) + boardValue(me) + handCardValue*float64(len(me.Hand))
	opponentsAlive := 0
	threat := 0
	for id, p := range s.Players {
		if id == playerID || p.isDefeated() {
			continue
		}
		opponentsAlive++
		score -= lifeValue(p.Life) + boardValue(p) + handCardValue*float64(len(p.Hand))
		threat += incomingDamage(p, me)
	}
	if opponentsAlive == 0 {
		return winScore
	}
	score -= exposureWeight * float64(threat)
	if threat >= me.Life {
		score -= lethalThreatCost
	}
	return score
}

func lifeValue(life int) float64 {
	v := float64(life)
	if life < lowLifeThreshold {
		v -= float64(lowLifeThreshold - life)
	}
	return v
}

func boardValue(p *Player) float64 {
	v := 0.0
	for _, c := range p.Board {
		v += cardValue(c)
	}
	return v
}

// cardValue is a rough worth for a card in play.
func cardValue(c models.Card) float64 {
	if c.CardType != "creature" {
		// Equipment and building effects already show in creature stats;
		// this only credits the permanent itself.
		return 1 + 0.5*float64(c.ManaCost)
	}
	atk, def := float64(c.Attack), float64(c.Defense)
	v := 1 + atk + 0.8*def + 0.5*float64(c.Shield)
	if HasKeyword(c, KeywordWindfury) {
		v += 0.7 * atk
	}
	if HasKeyword(c, KeywordPoisonous) {
		v += 2
	}
	if HasKeyword(c, KeywordStealth) || HasKeyword(c, KeywordGuard) {
		v += 0.5
	}
	if HasKeyword(c, KeywordFrozen) {
		v -= 0.5 * atk
	}
	return v
}

// incomingDamage estimates how much damage attacker's creatures could deal to
// defender on attacker's next turn, assuming the defender's creatures still
// able to block each stop one of the biggest hits.
func incomingDamage(attacker, defender *Player) int {
	var hits []int
	for _, c := range attacker.Board {
		if c.CardType == "creature" && c.Attack > 0 && !HasKeyword(c, KeywordGuard) {
			hits = append(hits, int(c.Attack)*int(maxAttacks(c)))
		}
	}
	sort.Sort(sort.Reverse(sort.IntSlice(hits)))
	blockers := 0
	for _, c := range defender.Board {
		if canBlock(c) {
			blockers++
		}
	}
	total := 0
	for i, h := range hits {
		if i >= blockers {
			total += h
		}
	}
	return total
}
