package game

type Phase string

const (
	PhaseMain   Phase = "main"
	PhaseCombat Phase = "combat"
	PhaseEnd    Phase = "end"
)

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

	instanceCounter int64
}

// NewState builds the live state for a match once every player has a deck.
func NewState(gameID int64, players map[int64]*Player, turnOrder []int64) *State {
	s := &State{
		GameID:        gameID,
		Players:       players,
		numberPlayers: int64(len(turnOrder)),
		TurnOrder:     turnOrder,
		CurrentPlayer: turnOrder[0],
	}
	s.beginTurn()
	return s
}

// NextPhase advances the phases a player manually validates: main -> combat
// -> end. The end phase automatically triggers the next player's turn, which is
// always main phase.
func (s *State) NextPhase() {
	switch s.Phase {
	case PhaseMain:
		s.Phase = PhaseCombat

	case PhaseCombat:
		if s.PendingAttack == true {
			return // the defender still owes blocks on the pending attack
		}
		s.Phase = PhaseEnd

	case PhaseEnd:
		s.endTurn()
	}
}

// beginTurn grants mana and draws a card for the current player, then opens the main phase.
func (s *State) beginTurn() {
	player := s.Players[s.CurrentPlayer]
	player.startTurn(3 + s.TurnNumber/int(s.numberPlayers))
	s.Phase = PhaseMain
}

func (s *State) endTurn() {
	s.currentIdx = (s.currentIdx + 1) % len(s.TurnOrder)
	s.CurrentPlayer = s.TurnOrder[s.currentIdx]
	s.TurnNumber++
	s.beginTurn()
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
