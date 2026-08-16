package models

type Card struct {
	ID          int64        `json:"id"`
	Name        string       `json:"name"`
	Description string       `json:"description"`
	CardType    string       `json:"card_type"`
	Rarity      string       `json:"rarity"`
	Attack      int32        `json:"attack"`
	Defense     int32        `json:"defense"`
	ManaCost    int32        `json:"mana_cost"`
	Effects     []CardEffect `json:"effects,omitempty"`
	Keywords    []Keyword    `json:"keywords,omitempty"`

	// InstanceID identifies which card is in play, so a specific creature can be targeted even when the board has duplicate copies of the same card.
	InstanceID int64 `json:"instance_id,omitempty"`

	// The fields below are live combat state, not catalog data - they only
	// matter for a card instance currently on a board and are never persisted.
	SummoningSick bool  `json:"-"`
	HasAttacked   bool  `json:"-"`
	AttacksUsed   int32 `json:"-"`

	// BaseAttack/BaseDefense are the printed stats captured when the card
	// instance entered play, used as the heal cap and as the reset point
	// when the card leaves the board (returned to hand or destroyed).
	BaseAttack  int32 `json:"-"`
	BaseDefense int32 `json:"-"`

	Modifiers []TemporaryModifier `json:"-"`
}

// ModifierKind is the kind of change a TemporaryModifier applies.
type ModifierKind string

const (
	ModifierBuffStat      ModifierKind = "buff_stat"
	ModifierGrantKeyword  ModifierKind = "grant_keyword"
	ModifierPreventDamage ModifierKind = "prevent_damage"
)

// TemporaryModifier is a time-boxed change applied to a card or player by an
// effect - a stat buff, a granted keyword, or a damage shield. It reverts
// itself once RemainingTurns reaches zero; a negative RemainingTurns means
// it lasts until the game ends.
type TemporaryModifier struct {
	Kind ModifierKind

	// Stat/Amount are used by ModifierBuffStat ("attack" or "defense", and
	// the delta) and by ModifierPreventDamage (Amount is the remaining
	// shield; Amount < 0 means "prevent all damage").
	Stat   string
	Amount int32

	// Keyword is used by ModifierGrantKeyword.
	Keyword string

	// RemainingTurns counts down to zero, at which point the modifier is
	// reverted and dropped. A negative value means "until the source card
	// leaves play" (used by static/aura effects) - it never ticks down and
	// is instead removed explicitly when SourceInstanceID's card dies.
	RemainingTurns int32

	// SourceInstanceID is the board instance of the card whose effect
	// created this modifier, so it can be stripped if that source is
	// silenced or destroyed before the modifier would naturally expire.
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
