package game

import "github.com/Micares/web-cardgame/internal/models"

type Phase string

const (
	PhaseMain      Phase = "main"
	PhaseCombat    Phase = "combat"
	PhaseAfterMain Phase = "main2"
	PhaseEnd       Phase = "end"
)

// maxIdleTimeouts is how many turns a player may have skipped for inactivity
// back-to-back before they forfeit.
const maxIdleTimeouts = 3

type Rules struct {
	StartingLife int
	StartingMana int
	ManaPerTurn  int
	MaxMana      int
}

type State struct {
	GameID                 int64
	Players                map[int64]*Player
	numberPlayers          int64
	TurnOrder              []int64
	currentIdx             int
	CurrentPlayer          int64
	Phase                  Phase
	TurnNumber             int
	Finished               bool
	PendingAttack          bool
	PendingAttackerID      int64
	PendingDefenderID      int64
	PendingAttackerCardIDs []int64
	Rules                  Rules
	turnActed              bool
	idleTimeouts           map[int64]int
	LastSpell              *SpellCast
	LastCombat             *CombatResolution

	instanceCounter int64
	catalog         CatalogCardProvider
	spellSeq        int64
	spellWatch      *spellWatch
	combatSeq       int64
}

func NewState(gameID int64, players map[int64]*Player, turnOrder []int64, catalog CatalogCardProvider, rules Rules) *State {
	s := &State{
		GameID:        gameID,
		Players:       players,
		numberPlayers: int64(len(turnOrder)),
		TurnOrder:     turnOrder,
		CurrentPlayer: turnOrder[0],
		catalog:       catalog,
		Rules:         rules,
	}
	s.beginTurn()
	return s
}

func (s *State) MarkActed() {
	s.turnActed = true
	delete(s.idleTimeouts, s.CurrentPlayer)
}

// TimeoutPhase advances one phase when the phase clock runs out. Unlike
// NextPhase it doesn't wait on rage creatures in combat: an idle player can't
// be made to attack, so waiting would freeze the match forever.
func (s *State) TimeoutPhase() {
	if s.Phase == PhaseCombat && !s.PendingAttack {
		s.resetCombatDamage()
		s.Phase = PhaseAfterMain
		return
	}
	s.NextPhase()
}

func (s *State) NextPhase() {
	switch s.Phase {
	case PhaseMain:
		s.Phase = PhaseCombat

	case PhaseCombat:
		if s.PendingAttack == true {
			return // the defender still owes blocks on the pending attack
		}
		if mustAttack(s.Players[s.CurrentPlayer]) {
			return // a rage creature able to attack hasn't attacked yet
		}
		s.resetCombatDamage()
		s.Phase = PhaseAfterMain

	case PhaseAfterMain:
		// The end phase holds no player actions and no end-of-turn effects hook into it yet
		s.Phase = PhaseEnd
		s.endTurn()

	case PhaseEnd:
		s.endTurn()
	}
}

// beginTurn grants mana and draws a card for the current player, clears
// last turn's combat state off their board (summoning sickness wears off,
// attacks refresh), opens the main phase, then fires on_turn_start.
func (s *State) beginTurn() {
	player := s.Players[s.CurrentPlayer]
	mana := s.Rules.StartingMana + s.Rules.ManaPerTurn*(s.TurnNumber/int(s.numberPlayers))
	if mana > s.Rules.MaxMana {
		mana = s.Rules.MaxMana
	}
	player.startTurn(mana)
	//the first turn of the game doesn't draw a card
	if s.TurnNumber > 0 {
		player.drawCard()
	}
	for i := range player.Board {
		card := &player.Board[i]
		card.SummoningSick = false
		card.HasAttacked = false
		card.AttacksUsed = 0
	}
	s.clearShields(s.CurrentPlayer)
	s.refreshStaticShields(s.CurrentPlayer)
	s.Phase = PhaseMain
	s.turnActed = false
	s.fireTrigger(models.TriggerOnTurnStart, boardTriggerSources(player, s.CurrentPlayer))
}

// endTurn fires on_turn_end for the player whose turn just finished, lets
// their temporary modifiers tick down one turn, then advances to the next player.
func (s *State) endTurn() {
	player := s.Players[s.CurrentPlayer]
	s.tallyInactivity(s.CurrentPlayer)
	s.fireTrigger(models.TriggerOnTurnEnd, boardTriggerSources(player, s.CurrentPlayer))
	s.tickModifiers(player)
	s.passTurn()
}

// passTurn hands the turn to the next player still in the game and starts it.
func (s *State) passTurn() {
	for i := 0; i < len(s.TurnOrder); i++ {
		s.currentIdx = (s.currentIdx + 1) % len(s.TurnOrder)
		if next := s.Players[s.TurnOrder[s.currentIdx]]; next != nil && !next.isDefeated() {
			break
		}
	}
	s.CurrentPlayer = s.TurnOrder[s.currentIdx]
	s.TurnNumber++
	s.beginTurn()
}

func (s *State) tallyInactivity(playerID int64) {
	if s.turnActed {
		return
	}
	if s.idleTimeouts == nil {
		s.idleTimeouts = make(map[int64]int)
	}
	s.idleTimeouts[playerID]++
	if s.idleTimeouts[playerID] >= maxIdleTimeouts {
		// endTurn passes the turn right after this, so only eliminate here.
		s.Players[playerID].Life = 0
	}
}

func (s *State) nextCardInstanceID() int64 {
	s.instanceCounter++
	return s.instanceCounter
}

// Winner reports the surviving player once exactly one other player has been
// defeated. Scoped to 2-player matches for this MVP; a 3+ player free-for-all
// tie-break rule is left as a follow-up.
func (s *State) Winner() (int64, bool) {
	var defeated, alive []int64
	for id, p := range s.Players {
		if p.isDefeated() {
			defeated = append(defeated, id)
		} else {
			alive = append(alive, id)
		}
	}
	if len(defeated) > 0 && len(alive) == 1 {
		return alive[0], true
	}
	return 0, false
}
