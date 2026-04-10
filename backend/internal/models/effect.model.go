package models

//TODO [WCG-8]: add more fields (duration, target,..) to Effect struct as needed
// or create separate structs for different types of sort's effects.
type Effect struct {
	ID          int64  `json:"id"`
	Name        string `json:"name"`
	Description string `json:"description"`
}
