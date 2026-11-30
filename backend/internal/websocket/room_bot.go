package websocket

import "time"

// Pacing of the bot's moves. Each move waits a short "thinking" pause, plus
// the length of the animation the previous move triggered, so the human
// player can follow what the bot did before it does the next thing.
const (
	botThinkDelay    = 1100 * time.Millisecond
	botSpellFxDelay  = 1200 * time.Millisecond // matches the client's ~1.1s spell flourish
	botCombatFxDelay = 1000 * time.Millisecond // per attacker, matches COMBAT_EVENT_MS on the client
)

// botToAct returns the bot seat that has a decision to make, if any.
func (r *Room) botToAct() (int64, bool) {
	if r.state == nil {
		return 0, false
	}
	for id := range r.bots {
		if r.state.BotMustAct(id) {
			return id, true
		}
	}
	return 0, false
}

// scheduleBot arms (or disarms) the timer for the bot's next move. It runs
// after every state broadcast, so the bot reacts to whatever just happened -
// its own previous move, a human action or a phase timeout. Only call from
// Run()'s goroutine.
func (r *Room) scheduleBot() {
	if r.botTimer != nil {
		r.botTimer.Stop()
		r.botTimer = nil
	}
	if r.state == nil || r.state.Finished {
		return
	}
	// Always consume the animation markers, even when a human acted, so an
	// old animation never delays a later bot move.
	delay := r.botFxDelay()
	if _, ok := r.botToAct(); !ok {
		return
	}
	r.botStepID++
	id := r.botStepID
	r.botTimer = time.AfterFunc(botThinkDelay+delay, func() {
		select {
		case r.botDue <- id:
		case <-r.closed:
		}
	})
}

// botFxDelay is how long the animations triggered since the last call take
// to play out on the client.
func (r *Room) botFxDelay() time.Duration {
	var delay time.Duration
	if spell := r.state.LastSpell; spell != nil && spell.Seq != r.seenSpellSeq {
		r.seenSpellSeq = spell.Seq
		delay += botSpellFxDelay
	}
	if combat := r.state.LastCombat; combat != nil && combat.Seq != r.seenCombatSeq {
		r.seenCombatSeq = combat.Seq
		delay += botCombatFxDelay * time.Duration(len(combat.Events))
	}
	return delay
}

// runBotStep plays the bot's next move when its timer fires. A stale timer
// (superseded by a newer schedule) is ignored.
func (r *Room) runBotStep(id uint64) {
	if id != r.botStepID || r.state == nil || r.state.Finished {
		return
	}
	botID, ok := r.botToAct()
	if !ok {
		return
	}
	if !r.state.BotStep(botID) {
		return
	}
	r.broadcastState()
	r.checkGameOver()
}
