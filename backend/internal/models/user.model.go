package models

type User struct {
	ID        int64   `json:"id"`
	Username  string  `json:"username"`
	Email     string  `json:"email"`
	Role      string  `json:"role"`
	Elo       int32   `json:"elo"`
	AvatarURL *string `json:"avatar_url,omitempty"`
}

type UserProfile struct {
	ID         int64   `json:"id"`
	Username   string  `json:"username"`
	Elo        int32   `json:"elo"`
	AvatarURL  *string `json:"avatar_url,omitempty"`
	Friendship string  `json:"friendship"`
}

type RegisterRequest struct {
	Username string `json:"username"`
	Email    string `json:"email"`
	Password string `json:"password"`
}

type AuthResponse struct {
	Token string `json:"token"`
	User  User   `json:"user"`
}

type LoginRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}
