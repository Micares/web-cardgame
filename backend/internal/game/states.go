package game

type Phase string

const (
	PhaseStart  Phase = "start"
	PhaseMain   Phase = "main"
	PhaseCombat Phase = "combat"
	PhaseSecond Phase = "second"
	PhaseEnd    Phase = "end"
)

type State struct {
	GameID        int64
	Players       map[int64]*Player
	numberPlayers int64
	TurnOrder     []int64
	currentIdx    int
	CurrentPlayer int64
	Phase         Phase
	TurnNumber    int
	Finished      bool
}

// NewState builds the live state for a match once every player has a deck.
// turnOrder is the player ID sequence (by lobby position) that CurrentPlayer rotates through.
func NewState(gameID int64, players map[int64]*Player, turnOrder []int64) *State {
	return &State{
		GameID:        gameID,
		Players:       players,
		numberPlayers: int64(len(turnOrder)),
		TurnOrder:     turnOrder,
		CurrentPlayer: turnOrder[0],
		Phase:         PhaseStart,
	}
}

func (s *State) NextPhase() {
	switch s.Phase {

	case PhaseStart:
		s.handleStart()
		s.Phase = PhaseMain

	case PhaseMain:
		s.Phase = PhaseCombat

	case PhaseCombat:
		s.Phase = PhaseEnd

	case PhaseSecond:
		s.Phase = PhaseEnd

	case PhaseEnd:
		s.endTurn()
	}
}

func (s *State) handleStart() {
	Player := s.Players[s.CurrentPlayer]
	Player.startTurn(3 + s.TurnNumber/int(s.numberPlayers)) // Example: Increase mana each turn
}

func (s *State) endTurn() {
	s.currentIdx = (s.currentIdx + 1) % len(s.TurnOrder)
	s.CurrentPlayer = s.TurnOrder[s.currentIdx]
	s.Phase = PhaseStart
	s.TurnNumber++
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
