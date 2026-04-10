package models

//TODO [WCG-6]: build a version for sort or plain card maybe.
type Card struct {
	ID          int64    `json:"id"`
	Name        string   `json:"name"`
	Description string   `json:"description"`
	CardType    string   `json:"card_type"`
	Rarity      string   `json:"rarity"`
	Attack      int32    `json:"attack"`
	Defense     int32    `json:"defense"`
	ManaCost    int32    `json:"mana_cost"`
	Effects     []Effect `json:"effects,omitempty"`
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
