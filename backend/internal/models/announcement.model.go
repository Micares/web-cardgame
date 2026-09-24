package models

import "time"

// Announcement is a lobby-wide message posted by an admin.
type Announcement struct {
	ID             int64     `json:"id"`
	AuthorID       int64     `json:"author_id"`
	AuthorUsername string    `json:"author_username"`
	Content        string    `json:"content"`
	Active         bool      `json:"active"`
	CreatedAt      time.Time `json:"created_at"`
}

type CreateAnnouncementRequest struct {
	Content string `json:"content"`
}
