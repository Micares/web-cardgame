package game

type CombatEvent struct {
	AttackerInstanceID int64
	BlockerInstanceID  int64
	DefenderID         int64
	AttackerDamage     int32 // the attacker's Attack at the time it struck
	BlockerDamage      int32 // the blocker's Attack dealt back, 0 if it didn't retaliate
	AttackerDied       bool
	BlockerDied        bool
}

type CombatResolution struct {
	Seq        int64
	AttackerID int64
	Events     []CombatEvent
}
