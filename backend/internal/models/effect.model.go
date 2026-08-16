package models

import "encoding/json"

// Effect is a catalog entry describing what an effect does in the abstract
// (e.g. "deal_damage": "Inflige {amount} dégâts à la cible"). Concrete
// instances attached to a card carry the trigger/target/params that turn
// this description into something the game engine can execute; see CardEffect.
type Effect struct {
	ID          int64  `json:"id"`
	Name        string `json:"name"`
	Description string `json:"description"`
}

// EffectTrigger is when a card effect fires, mirroring the trigger_type enum.
type EffectTrigger string

const (
	TriggerOnCast      EffectTrigger = "on_cast"
	TriggerOnEnterPlay EffectTrigger = "on_enter_play"
	TriggerOnAttack    EffectTrigger = "on_attack"
	TriggerOnBlock     EffectTrigger = "on_block"
	TriggerOnDeath     EffectTrigger = "on_death"
	TriggerOnTurnStart EffectTrigger = "on_turn_start"
	TriggerOnTurnEnd   EffectTrigger = "on_turn_end"
	TriggerStatic      EffectTrigger = "static"
)

// TargetSelector picks which board(s)/player(s) an effect applies to.
type TargetSelector string

const (
	TargetSelf     TargetSelector = "self"
	TargetOpponent TargetSelector = "opponent"
	TargetAllies   TargetSelector = "allies"
	TargetEnemies  TargetSelector = "enemies"
	TargetAll      TargetSelector = "all"
)

// CardEffect is one effect instance attached to a specific card: the catalog
// Effect it runs, plus the trigger/target/params that control how and when
// it resolves. OrderIndex is the effect's priority on the resolution stack —
// when several effects trigger at once, the ones with the lowest OrderIndex
// resolve first.
type CardEffect struct {
	Effect
	Trigger        EffectTrigger   `json:"trigger"`
	TargetSelector TargetSelector  `json:"target_selector"`
	Params         json.RawMessage `json:"params,omitempty"`
	OrderIndex     int32           `json:"order_index"`
}
