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
	Players       map[int64]*Player
	numberPlayers int64
	TurnOrder     []int64
	CurrentPlayer int64
	Phase         Phase
	TurnNumber    int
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

	case PhaseEnd:
		s.endTurn()
	}
}

func (s *State) handleStart() {
	Player := s.Players[s.CurrentPlayer]
	Player.startTurn(3 + s.TurnNumber/int(s.numberPlayers)) // Example: Increase mana each turn
}

func (s *State) endTurn() {
	s.CurrentPlayer = (s.CurrentPlayer + 1) % s.numberPlayers
	s.Phase = PhaseStart
	s.TurnNumber++
}
