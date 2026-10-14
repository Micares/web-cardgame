package game

import (
	"encoding/json"
	"sort"

	"github.com/Micares/web-cardgame/internal/models"
)

// triggerSource pairs a card with the player who controls it, for the
// purpose of collecting effects that should fire on some event.
// chosenTarget is the single creature instance the controller picked when
// playing the source card (0 if none/not applicable); it's only meaningful
// for the on_cast/on_enter_play/static effects fired at play time.
type triggerSource struct {
	card         models.Card
	controller   int64
	chosenTarget int64
}

// pendingEffect is a triggered card effect waiting to resolve, together with
// the context needed to run it: which card triggered it, who controls that
// card (the effect's "caster" for targeting purposes), and the target the
// controller chose when playing the card, if the effect needs one.
type pendingEffect struct {
	effect       models.CardEffect
	source       models.Card
	controller   int64
	chosenTarget int64
}

// EffectStack holds effects waiting to resolve, ordered by priority
// (OrderIndex): when several effects trigger at the same time, the ones
// with the lowest OrderIndex resolve first. Push inserts an effect in
// priority order; Pop removes and returns the highest-priority one, so
// resolving everything is just popping until the stack is empty.
type EffectStack struct {
	pending []pendingEffect
}

func (s *EffectStack) Push(effect models.CardEffect, source models.Card, controller int64, chosenTarget int64) {
	item := pendingEffect{effect: effect, source: source, controller: controller, chosenTarget: chosenTarget}
	i := sort.Search(len(s.pending), func(i int) bool {
		return s.pending[i].effect.OrderIndex > effect.OrderIndex
	})
	s.pending = append(s.pending, pendingEffect{})
	copy(s.pending[i+1:], s.pending[i:])
	s.pending[i] = item
}

func (s *EffectStack) Pop() (pendingEffect, bool) {
	if len(s.pending) == 0 {
		return pendingEffect{}, false
	}
	top := s.pending[0]
	s.pending = s.pending[1:]
	return top, true
}

func (s *EffectStack) Empty() bool {
	return len(s.pending) == 0
}

// fireTrigger collects every CardEffect matching trigger across sources,
// pushes them onto a priority stack, and resolves them one at a time in
// OrderIndex order.
func (s *State) fireTrigger(trigger models.EffectTrigger, sources []triggerSource) {
	var stack EffectStack
	for _, src := range sources {
		fired := false
		for _, ce := range src.card.Effects {
			if ce.Trigger == trigger {
				stack.Push(ce, src.card, src.controller, src.chosenTarget)
				fired = true
			}
		}
		if fired && trigger != models.TriggerOnEnterPlay && trigger != models.TriggerStatic {
			s.revealCard(src.controller, src.card.InstanceID)
		}
	}
	for {
		item, ok := stack.Pop()
		if !ok {
			return
		}
		s.resolveEffect(item)
	}
}

// revealCard marks the controller's board card as no longer hidden - see
// models.Card.Revealed and stealthHidden.
func (s *State) revealCard(controller int64, instanceID int64) {
	owner := s.Players[controller]
	if owner == nil {
		return
	}
	if card := owner.boardCardPtr(instanceID); card != nil {
		card.Revealed = true
	}
}

// enterPlay fires both the one-shot on_enter_play effects and the static
// (aura) effects a card carries. Static effects are applied once, here, as
// permanent modifiers rather than being continuously recomputed - they are
// removed when the source card leaves play (see stripModifiersFrom).
// chosenTarget is the creature the controller picked when playing card, if
// any of its effects need one (0 otherwise).
func (s *State) enterPlay(card models.Card, controller int64, chosenTarget int64) {
	sources := []triggerSource{{card: card, controller: controller, chosenTarget: chosenTarget}}
	s.fireTrigger(models.TriggerOnEnterPlay, sources)
	s.fireTrigger(models.TriggerStatic, sources)
	s.applyStandingAurasTo(card.InstanceID, controller)
}

func (s *State) applyStandingAurasTo(instanceID int64, ownerID int64) {
	owner := s.Players[ownerID]
	if owner == nil {
		return
	}
	target := owner.boardCardPtr(instanceID)
	if target == nil || target.CardType != "creature" {
		return
	}
	for sourceOwnerID, sourceOwner := range s.Players {
		for _, source := range sourceOwner.Board {
			if source.InstanceID == instanceID {
				continue
			}
			for _, ce := range source.Effects {
				if ce.Trigger != models.TriggerStatic || !standingAuraMatches(ce.TargetSelector, sourceOwnerID, ownerID) {
					continue
				}
				applyStaticModifier(target, ce, source.InstanceID)
			}
		}
	}
}

func standingAuraMatches(selector models.TargetSelector, sourceOwnerID, targetOwnerID int64) bool {
	switch selector {
	case models.TargetAllies:
		return sourceOwnerID == targetOwnerID
	case models.TargetEnemies, models.TargetOpponent:
		return sourceOwnerID != targetOwnerID
	case models.TargetAll:
		return true
	default:
		return false
	}
}

func applyStaticModifier(card *models.Card, ce models.CardEffect, sourceInstanceID int64) {
	params := paramsOf(ce.Params)
	switch ce.Name {
	case "buff_stat":
		stat := paramString(params, "stat", "attack")
		amount := paramInt(params, "amount", 0)
		switch stat {
		case "defense":
			card.Defense += amount
		default:
			card.Attack += amount
		}
		card.Modifiers = append(card.Modifiers, models.TemporaryModifier{
			Kind: models.ModifierBuffStat, Stat: stat, Amount: amount,
			RemainingTurns: -1, SourceInstanceID: sourceInstanceID,
		})

	case "grant_keyword":
		keyword := paramString(params, "keyword", "")
		if keyword == "" {
			return
		}
		card.Modifiers = append(card.Modifiers, models.TemporaryModifier{
			Kind: models.ModifierGrantKeyword, Keyword: keyword,
			RemainingTurns: -1, SourceInstanceID: sourceInstanceID,
		})

	case "prevent_damage":
		amount := paramInt(params, "amount", 0)
		card.Shield += amount
	}
}

func boardTriggerSources(p *Player, controller int64) []triggerSource {
	sources := make([]triggerSource, len(p.Board))
	for i, c := range p.Board {
		sources[i] = triggerSource{card: c, controller: controller}
	}
	return sources
}

// creatureRef is a resolved target creature together with the player whose
// board it's on.
type creatureRef struct {
	playerID int64
	card     models.Card
}

// resolveCreatureTargets expands a target_selector into concrete creatures,
// from controller's point of view. Chosen-target selectors (target_any/
// target_ally/target_enemy) resolve to exactly the single creature the
// controller picked when playing the card (validated earlier by
// validChosenTarget); every other selector applies to the whole matching group.
func (s *State) resolveCreatureTargets(controller int64, selector models.TargetSelector, sourceInstanceID int64, chosenTarget int64) []creatureRef {
	if selector.IsChosenTarget() {
		if chosenTarget == 0 {
			return nil
		}
		for pid, p := range s.Players {
			if card, ok := p.findBoardCard(chosenTarget); ok {
				return s.watchCreatures([]creatureRef{{pid, card}})
			}
		}
		return nil
	}

	var refs []creatureRef
	appendBoard := func(pid int64) {
		p := s.Players[pid]
		if p == nil {
			return
		}
		for _, c := range p.Board {
			if c.CardType != "creature" {
				continue
			}
			refs = append(refs, creatureRef{pid, c})
		}
	}
	switch selector {
	case models.TargetSelf:
		if owner := s.Players[controller]; owner != nil {
			if card, ok := owner.findBoardCard(sourceInstanceID); ok {
				refs = append(refs, creatureRef{controller, card})
			}
		}
	case models.TargetAllies:
		appendBoard(controller)
	case models.TargetEnemies, models.TargetOpponent:
		for pid := range s.Players {
			if pid != controller {
				appendBoard(pid)
			}
		}
	case models.TargetAll:
		for pid := range s.Players {
			appendBoard(pid)
		}
	}
	return s.watchCreatures(refs)
}

// resolvePlayerTargets expands a target_selector into concrete players.
func (s *State) resolvePlayerTargets(controller int64, selector models.TargetSelector) []int64 {
	switch selector {
	case models.TargetSelf:
		return s.watchPlayers([]int64{controller})
	case models.TargetOpponent, models.TargetEnemies:
		var ids []int64
		for pid := range s.Players {
			if pid != controller {
				ids = append(ids, pid)
			}
		}
		return s.watchPlayers(ids)
	case models.TargetAll, models.TargetAllies:
		var ids []int64
		for pid := range s.Players {
			ids = append(ids, pid)
		}
		return s.watchPlayers(ids)
	}
	return nil
}

func paramsOf(raw json.RawMessage) map[string]any {
	if len(raw) == 0 {
		return nil
	}
	var m map[string]any
	if err := json.Unmarshal(raw, &m); err != nil {
		return nil
	}
	return m
}

func paramInt(m map[string]any, key string, def int32) int32 {
	if v, ok := m[key]; ok {
		if f, ok := v.(float64); ok {
			return int32(f)
		}
	}
	return def
}

func paramString(m map[string]any, key, def string) string {
	if v, ok := m[key]; ok {
		if str, ok := v.(string); ok {
			return str
		}
	}
	return def
}

// modifierDuration turns an effect's "duration" param into a RemainingTurns
// value: a static-triggered effect (an aura) lasts until its source leaves
// play, everything else lasts for the given number of turns.
func modifierDuration(trigger models.EffectTrigger, params map[string]any) int32 {
	if trigger == models.TriggerStatic {
		return -1
	}
	return paramInt(params, "duration", 1)
}

// resolveEffect applies a single triggered effect. Effects target every
// creature/player matching their target_selector - see resolveCreatureTargets
// and resolvePlayerTargets.
func (s *State) resolveEffect(item pendingEffect) {
	params := paramsOf(item.effect.Params)
	selector := item.effect.TargetSelector

	switch item.effect.Name {
	case "deal_damage":
		amount := paramInt(params, "amount", 0)
		for _, t := range s.resolveCreatureTargets(item.controller, selector, item.source.InstanceID, item.chosenTarget) {
			s.damageCreature(t.playerID, t.card.InstanceID, amount, false)
		}

	case "destroy":
		for _, t := range s.resolveCreatureTargets(item.controller, selector, item.source.InstanceID, item.chosenTarget) {
			s.destroyBoardCard(t.playerID, t.card.InstanceID)
		}

	case "heal":
		amount := paramInt(params, "amount", 0)
		for _, pid := range s.resolvePlayerTargets(item.controller, selector) {
			s.healPlayer(pid, amount)
		}

	case "draw_card":
		count := paramInt(params, "count", 1)
		for _, pid := range s.resolvePlayerTargets(item.controller, selector) {
			if p := s.Players[pid]; p != nil {
				for i := int32(0); i < count; i++ {
					p.drawCard()
				}
			}
		}

	case "gain_mana":
		// Player.Mana is fully recomputed every startTurn, so a bonus
		// naturally expires at the player's next turn - duration beyond
		// that isn't tracked separately (a multi-turn player mana buff is
		// a possible follow-up).
		amount := paramInt(params, "amount", 0)
		for _, pid := range s.resolvePlayerTargets(item.controller, selector) {
			if p := s.Players[pid]; p != nil {
				p.Mana += int(amount)
			}
		}

	case "discard":
		count := paramInt(params, "count", 1)
		for _, pid := range s.resolvePlayerTargets(item.controller, selector) {
			p := s.Players[pid]
			if p == nil {
				continue
			}
			for i := int32(0); i < count && len(p.Hand) > 0; i++ {
				p.Graveyard = append(p.Graveyard, p.Hand[0])
				p.Hand = p.Hand[1:]
			}
		}

	case "mill":
		count := paramInt(params, "count", 1)
		for _, pid := range s.resolvePlayerTargets(item.controller, selector) {
			p := s.Players[pid]
			if p == nil {
				continue
			}
			for i := int32(0); i < count && len(p.Deck) > 0; i++ {
				p.Graveyard = append(p.Graveyard, p.Deck[0])
				p.Deck = p.Deck[1:]
			}
		}

	case "buff_stat":
		stat := paramString(params, "stat", "attack")
		amount := paramInt(params, "amount", 0)
		duration := modifierDuration(item.effect.Trigger, params)
		for _, t := range s.resolveCreatureTargets(item.controller, selector, item.source.InstanceID, item.chosenTarget) {
			owner := s.Players[t.playerID]
			if owner == nil {
				continue
			}
			card := owner.boardCardPtr(t.card.InstanceID)
			if card == nil {
				continue
			}
			switch stat {
			case "defense":
				card.Defense += amount
			default:
				card.Attack += amount
			}
			card.Modifiers = append(card.Modifiers, models.TemporaryModifier{
				Kind:             models.ModifierBuffStat,
				Stat:             stat,
				Amount:           amount,
				RemainingTurns:   duration,
				SourceInstanceID: item.source.InstanceID,
			})
		}

	case "set_stat":
		stat := paramString(params, "stat", "attack")
		value := paramInt(params, "value", 0)
		for _, t := range s.resolveCreatureTargets(item.controller, selector, item.source.InstanceID, item.chosenTarget) {
			owner := s.Players[t.playerID]
			if owner == nil {
				continue
			}
			card := owner.boardCardPtr(t.card.InstanceID)
			if card == nil {
				continue
			}
			switch stat {
			case "defense":
				card.Defense = value
				card.BaseDefense = value
			default:
				card.Attack = value
				card.BaseAttack = value
			}
		}

	case "summon":
		s.resolveSummon(item, params)

	case "return_to_hand":
		for _, t := range s.resolveCreatureTargets(item.controller, selector, item.source.InstanceID, item.chosenTarget) {
			owner := s.Players[t.playerID]
			if owner == nil {
				continue
			}
			card, ok := owner.removeBoardCard(t.card.InstanceID)
			if !ok {
				continue
			}
			s.detachEquipmentOf(card.InstanceID)
			s.stripModifiersFrom(card.InstanceID)
			card.InstanceID = 0
			card.SummoningSick = false
			card.HasAttacked = false
			card.AttacksUsed = 0
			card.Modifiers = nil
			card.Attack = card.BaseAttack
			card.Defense = card.BaseDefense
			owner.Hand = append(owner.Hand, card)
		}

	case "transform":
		s.resolveTransform(item, params)

	case "grant_keyword":
		keyword := paramString(params, "keyword", "")
		duration := modifierDuration(item.effect.Trigger, params)
		if keyword == "" {
			break
		}
		for _, t := range s.resolveCreatureTargets(item.controller, selector, item.source.InstanceID, item.chosenTarget) {
			owner := s.Players[t.playerID]
			if owner == nil {
				continue
			}
			card := owner.boardCardPtr(t.card.InstanceID)
			if card == nil {
				continue
			}
			card.Modifiers = append(card.Modifiers, models.TemporaryModifier{
				Kind:             models.ModifierGrantKeyword,
				Keyword:          keyword,
				RemainingTurns:   duration,
				SourceInstanceID: item.source.InstanceID,
			})
		}

	case "prevent_damage":
		// Grants Shield, a temporary pool of points that absorbs damage
		// before Defense does (see State.damageCreature). It never persists
		// on its own - a standing aura (building/equipment) re-grants it
		// every turn instead (see State.refreshStaticShields).
		amount := paramInt(params, "amount", 0)
		for _, t := range s.resolveCreatureTargets(item.controller, selector, item.source.InstanceID, item.chosenTarget) {
			owner := s.Players[t.playerID]
			if owner == nil {
				continue
			}
			card := owner.boardCardPtr(t.card.InstanceID)
			if card == nil {
				continue
			}
			card.Shield += amount
		}

	case "silence":
		for _, t := range s.resolveCreatureTargets(item.controller, selector, item.source.InstanceID, item.chosenTarget) {
			owner := s.Players[t.playerID]
			if owner == nil {
				continue
			}
			card := owner.boardCardPtr(t.card.InstanceID)
			if card == nil {
				continue
			}
			card.Effects = nil
			card.Keywords = nil
			s.stripModifiersFrom(card.InstanceID)
		}

	case "deal_damage_to_player":
		amount := paramInt(params, "amount", 0)
		for _, pid := range s.resolvePlayerTargets(item.controller, selector) {
			s.damagePlayer(pid, amount)
		}

	case "steal_control":
		for _, t := range s.resolveCreatureTargets(item.controller, selector, item.source.InstanceID, item.chosenTarget) {
			if t.playerID == item.controller {
				continue // can't steal your own creature
			}
			s.changeController(t.playerID, item.controller, t.card.InstanceID)
		}

	case "copy_card":
		for _, t := range s.resolveCreatureTargets(item.controller, selector, item.source.InstanceID, item.chosenTarget) {
			owner := s.Players[item.controller]
			if owner == nil {
				continue
			}
			copyCard := t.card
			copyCard.InstanceID = s.nextCardInstanceID()
			copyCard.Attack = t.card.BaseAttack
			copyCard.Defense = t.card.BaseDefense
			copyCard.Modifiers = nil
			copyCard.SummoningSick = !HasKeyword(copyCard, KeywordCharge)
			copyCard.HasAttacked = false
			copyCard.AttacksUsed = 0
			owner.Board = append(owner.Board, copyCard)
			s.enterPlay(copyCard, item.controller, 0)
		}
	}
}

func (s *State) resolveSummon(item pendingEffect, params map[string]any) {
	if s.catalog == nil {
		return
	}
	count := paramInt(params, "count", 1)
	cardRef := paramInt(params, "card_ref", 0)
	if cardRef == 0 {
		return
	}
	base, ok := s.catalog(int64(cardRef))
	if !ok {
		return
	}
	for _, pid := range s.resolvePlayerTargets(item.controller, item.effect.TargetSelector) {
		owner := s.Players[pid]
		if owner == nil {
			continue
		}
		for i := int32(0); i < count; i++ {
			instance := base
			instance.InstanceID = s.nextCardInstanceID()
			instance.BaseAttack = instance.Attack
			instance.BaseDefense = instance.Defense
			instance.SummoningSick = !HasKeyword(instance, KeywordCharge)
			owner.Board = append(owner.Board, instance)
			if s.spellWatch != nil {
				s.spellWatch.creatures[instance.InstanceID] = struct{}{}
			}
			s.enterPlay(instance, pid, 0)
		}
	}
}

func (s *State) resolveTransform(item pendingEffect, params map[string]any) {
	if s.catalog == nil {
		return
	}
	cardRef := paramInt(params, "card_ref", 0)
	if cardRef == 0 {
		return
	}
	base, ok := s.catalog(int64(cardRef))
	if !ok {
		return
	}
	for _, t := range s.resolveCreatureTargets(item.controller, item.effect.TargetSelector, item.source.InstanceID, item.chosenTarget) {
		owner := s.Players[t.playerID]
		if owner == nil {
			continue
		}
		card := owner.boardCardPtr(t.card.InstanceID)
		if card == nil {
			continue
		}
		s.stripModifiersFrom(card.InstanceID)
		instanceID := card.InstanceID
		summoningSick := card.SummoningSick
		*card = base
		card.InstanceID = instanceID
		card.SummoningSick = summoningSick
		card.BaseAttack = card.Attack
		card.BaseDefense = card.Defense
	}
}

func (s *State) changeController(fromID, toID, instanceID int64) {
	from, to := s.Players[fromID], s.Players[toID]
	if from == nil || to == nil {
		return
	}
	s.detachEquipmentOf(instanceID)

	forEachAura := func(fn func(target *models.Card, ce models.CardEffect, sourceInstanceID int64)) {
		for sourceOwner, sp := range s.Players {
			for _, source := range sp.Board {
				for _, ce := range source.Effects {
					if ce.Trigger != models.TriggerStatic {
						continue
					}
					for targetOwner, tp := range s.Players {
						for i := range tp.Board {
							target := &tp.Board[i]
							if target.CardType != "creature" || target.InstanceID == source.InstanceID ||
								(source.InstanceID != instanceID && target.InstanceID != instanceID) ||
								!standingAuraMatches(ce.TargetSelector, sourceOwner, targetOwner) {
								continue
							}
							fn(target, ce, source.InstanceID)
						}
					}
				}
			}
		}
	}

	forEachAura(func(target *models.Card, ce models.CardEffect, sourceInstanceID int64) {
		switch ce.Name {
		case "buff_stat", "grant_keyword":
			target.Modifiers = filterModifiers(target.Modifiers, sourceInstanceID, target)
		case "prevent_damage":
			target.Shield = max(0, target.Shield-paramInt(paramsOf(ce.Params), "amount", 0))
		}
	})
	card, ok := from.removeBoardCard(instanceID)
	if !ok {
		return // an equipment's on_death effect already took it out
	}
	to.Board = append(to.Board, card)
	forEachAura(applyStaticModifier)
}
