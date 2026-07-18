package websocket

import "encoding/json"

type MessageType string

const (
	//Join is also in the rest api
	MsgJoinGame      MessageType = "join_game"
	MsgPlayCard      MessageType = "play_card"
	MsgDeclareAttack MessageType = "declare_attack"
	MsgDeclareBlock  MessageType = "declare_block"
	MsgEndTurn       MessageType = "end_turn"
	MsgGameState     MessageType = "game_state"
	MsgError         MessageType = "error"
	MsgGameOver      MessageType = "game_over"
	MsgChangePhase   MessageType = "change_phase"
)

type Message struct {
	Type    MessageType     `json:"type"`
	UserID  string          `json:"user_id"`
	Payload json.RawMessage `json:"payload"`
}

type Response struct {
	Type    MessageType `json:"type"`
	Payload any         `json:"payload"`
	Error   string      `json:"error,omitempty"`
}

// PlayCardPayload is the Message.Payload shape for MsgPlayCard.
type PlayCardPayload struct {
	CardID int64 `json:"card_id"`
}

// DeclareAttackPayload is the Message.Payload shape for MsgDeclareAttack.
type DeclareAttackPayload struct {
	DefenderID      int64   `json:"defender_id"`
	AttackerCardIDs []int64 `json:"attacker_card_ids"`
}

type DeclareBlockPayload struct {
	Blocks []BlockPair `json:"blocks"`
}

type BlockPair struct {
	AttackerCardID int64 `json:"attacker_card_id"`
	BlockerCardID  int64 `json:"blocker_card_id"`
}
