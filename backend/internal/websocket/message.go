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

//TODO [WCG-11]: Make specific payload structs for each message type if needed
type Response struct {
	Type    MessageType `json:"type"`
	Payload any         `json:"payload"`
	Error   string      `json:"error,omitempty"`
}
