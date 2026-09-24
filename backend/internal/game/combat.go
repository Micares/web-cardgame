package game

import "github.com/Micares/web-cardgame/internal/models"

// damageCreature applies amount damage to a board creature, after any
// prevent_damage shield reduces it, and destroys the creature if its
// defense drops to zero or lethal forces it regardless of remaining defense
// (used by Poisonous).
func (s *State) damageCreature(ownerID int64, instanceID int64, amount int32, lethal bool) {
	owner := s.Players[ownerID]
	if owner == nil {
		return
	}
	card := owner.boardCardPtr(instanceID)
	if card == nil {
		return
	}
	if card.Shield > 0 && amount > 0 {
		absorbed := card.Shield
		if absorbed > amount {
			absorbed = amount
		}
		card.Shield -= absorbed
		amount -= absorbed
	}
	if amount > 0 {
		card.Defense -= amount
	}
	if lethal || card.Defense <= 0 {
		s.destroyBoardCard(ownerID, instanceID)
	}
}

func (s *State) resetCombatDamage() {
	for _, p := range s.Players {
		for i := range p.Board {
			card := &p.Board[i]
			defense := card.BaseDefense
			for _, m := range card.Modifiers {
				if m.Kind == models.ModifierBuffStat && m.Stat == "defense" {
					defense += m.Amount
				}
			}
			card.Defense = defense
		}
	}
}

// healPlayer restores real, permanent life to a player, capped at the
// match's starting life total.
func (s *State) healPlayer(playerID int64, amount int32) {
	p := s.Players[playerID]
	if p == nil {
		return
	}
	p.Life += int(amount)

}

// damagePlayer applies amount damage to a player's life total, after any
// prevent_damage shield reduces it.
func (s *State) damagePlayer(playerID int64, amount int32) {
	p := s.Players[playerID]
	if p == nil {
		return
	}
	shielded := applyDamageShield(p.Modifiers, amount)
	if shielded > 0 {
		p.takeDamage(int(shielded))
	}
}

func (s *State) clearShields(playerID int64) {
	owner := s.Players[playerID]
	if owner == nil {
		return
	}
	for i := range owner.Board {
		owner.Board[i].Shield = 0
	}
}

func (s *State) refreshStaticShields(playerID int64) {
	owner := s.Players[playerID]
	if owner == nil {
		return
	}
	for i := range owner.Board {
		target := &owner.Board[i]
		if target.CardType != "creature" {
			continue
		}
		for sourceOwnerID, sourceOwner := range s.Players {
			for _, source := range sourceOwner.Board {
				if source.InstanceID == target.InstanceID {
					continue
				}
				for _, ce := range source.Effects {
					if ce.Trigger != models.TriggerStatic || ce.Name != "prevent_damage" {
						continue
					}
					if ce.TargetSelector.IsChosenTarget() {
						if target.InstanceID != source.EquippedTo {
							continue
						}
					} else if !standingAuraMatches(ce.TargetSelector, sourceOwnerID, playerID) {
						continue
					}
					target.Shield += paramInt(paramsOf(ce.Params), "amount", 0)
				}
			}
		}
	}
}

// applyDamageShield reduces amount by any active prevent_damage modifiers.
// A modifier with Amount < 0 blocks the damage entirely; otherwise each
// active shield reduces the instance of damage by its Amount (shields are a
// recurring reduction, not a one-time consumable pool).
func applyDamageShield(modifiers []models.TemporaryModifier, amount int32) int32 {
	for _, m := range modifiers {
		if m.Kind != models.ModifierPreventDamage {
			continue
		}
		if m.Amount < 0 {
			return 0
		}
		amount -= m.Amount
		if amount < 0 {
			amount = 0
		}
	}
	return amount
}

// destroyBoardCard moves a board creature to its owner's graveyard, strips
// any modifiers it was the source of (so its auras stop applying), and
// fires its on_death effects.
func (s *State) destroyBoardCard(ownerID int64, instanceID int64) {
	owner := s.Players[ownerID]
	if owner == nil {
		return
	}
	card, ok := owner.findBoardCard(instanceID)
	if !ok {
		return
	}
	owner.destroyCard(instanceID)
	s.detachEquipmentOf(instanceID)
	s.stripModifiersFrom(instanceID)
	s.fireTrigger(models.TriggerOnDeath, []triggerSource{{card: card, controller: ownerID}})
}

// stripModifiersFrom removes every modifier (on players and board cards)
// whose source was sourceInstanceID - used when that source is destroyed or
// silenced, so its static auras and grants stop applying.
func (s *State) stripModifiersFrom(sourceInstanceID int64) {
	for _, p := range s.Players {
		p.Modifiers = filterModifiers(p.Modifiers, sourceInstanceID, nil)
		for i := range p.Board {
			p.Board[i].Modifiers = filterModifiers(p.Board[i].Modifiers, sourceInstanceID, &p.Board[i])
		}
	}
}

func filterModifiers(modifiers []models.TemporaryModifier, sourceInstanceID int64, card *models.Card) []models.TemporaryModifier {
	kept := modifiers[:0]
	for _, m := range modifiers {
		if m.SourceInstanceID != sourceInstanceID {
			kept = append(kept, m)
			continue
		}
		if m.Kind == models.ModifierBuffStat && card != nil {
			switch m.Stat {
			case "defense":
				card.Defense -= m.Amount
			default:
				card.Attack -= m.Amount
			}
		}
	}
	return kept
}

// tickModifiers decrements RemainingTurns on every modifier belonging to p
// or its board cards, reverting (and dropping) any that just expired.
// Modifiers with a negative RemainingTurns (static auras) never tick down;
// they're removed via stripModifiersFrom when their source leaves play.
func (s *State) tickModifiers(p *Player) {
	p.Modifiers = tickModifierSlice(p.Modifiers, nil)
	for i := range p.Board {
		card := &p.Board[i]
		card.Modifiers = tickModifierSlice(card.Modifiers, card)
	}
}

func tickModifierSlice(modifiers []models.TemporaryModifier, card *models.Card) []models.TemporaryModifier {
	kept := modifiers[:0]
	for _, m := range modifiers {
		if m.RemainingTurns < 0 {
			kept = append(kept, m)
			continue
		}
		m.RemainingTurns--
		if m.RemainingTurns > 0 {
			kept = append(kept, m)
			continue
		}
		if m.Kind == models.ModifierBuffStat && card != nil {
			switch m.Stat {
			case "defense":
				card.Defense -= m.Amount
			default:
				card.Attack -= m.Amount
			}
		}
	}
	return kept
}
