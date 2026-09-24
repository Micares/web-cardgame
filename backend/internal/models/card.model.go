package models

import "encoding/json"

type Card struct {
	ID              int64        `json:"id"`
	Name            string       `json:"name"`
	Description     string       `json:"description"`
	CardType        string       `json:"card_type"`
	Rarity          string       `json:"rarity"`
	Attack          int32        `json:"attack"`
	Defense         int32        `json:"defense"`
	ManaCost        int32        `json:"mana_cost"`
	Effects         []CardEffect `json:"effects,omitempty"`
	Keywords        []Keyword    `json:"keywords,omitempty"`
	IllustrationURL string       `json:"illustration_url,omitempty"`
	SoundURL        string       `json:"sound_url,omitempty"`

	// InstanceID identifies which card is in play
	InstanceID    int64 `json:"instance_id,omitempty"`
	Engaged       bool  `json:"engaged"`
	SummoningSick bool  `json:"-"`
	HasAttacked   bool  `json:"-"`
	AttacksUsed   int32 `json:"-"`
	BaseAttack    int32 `json:"base_attack"`
	BaseDefense   int32 `json:"base_defense"`
	Shield        int32 `json:"shield"`
	EquippedTo    int64 `json:"equipped_to,omitempty"`
	Revealed      bool  `json:"-"`
	Hidden        bool  `json:"hidden,omitempty"`

	Modifiers []TemporaryModifier `json:"-"`
}

// ModifierKind is the kind of change a TemporaryModifier applies.
type ModifierKind string

const (
	ModifierBuffStat      ModifierKind = "buff_stat"
	ModifierGrantKeyword  ModifierKind = "grant_keyword"
	ModifierPreventDamage ModifierKind = "prevent_damage"
)

type TemporaryModifier struct {
	Kind           ModifierKind
	Stat           string
	Amount         int32
	Keyword        string
	RemainingTurns int32

	// SourceInstanceID is the InstanceID of the card that granted this effect
	SourceInstanceID int64
}

type CreateCardRequest struct {
	Name        string `json:"name"`
	Description string `json:"description"`
	CardType    string `json:"card_type"`
	Rarity      string `json:"rarity"`
	Attack      int32  `json:"attack"`
	Defense     int32  `json:"defense"`
	ManaCost    int32  `json:"mana_cost"`
}

type UpdateCardRequest struct {
	Name        string `json:"name"`
	Description string `json:"description"`
	CardType    string `json:"card_type"`
	Rarity      string `json:"rarity"`
	Attack      int32  `json:"attack"`
	Defense     int32  `json:"defense"`
	ManaCost    int32  `json:"mana_cost"`
}

type AddCardKeywordRequest struct {
	KeywordID int64 `json:"keyword_id"`
}

type AddCardEffectRequest struct {
	EffectID       int64           `json:"effect_id"`
	Trigger        string          `json:"trigger"`
	TargetSelector string          `json:"target_selector"`
	Params         json.RawMessage `json:"params"`
	OrderIndex     int32           `json:"order_index"`
}
