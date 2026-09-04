package models

type Friend struct {
	UserID   int64  `json:"user_id"`
	Username string `json:"username"`
}

type FriendRequest struct {
	UserID    int64  `json:"user_id"`
	Username  string `json:"username"`
	Direction string `json:"direction"`
}

type SendFriendRequestBody struct {
	Username string `json:"username"`
}

type UserSearchResult struct {
	ID       int64  `json:"id"`
	Username string `json:"username"`
}
