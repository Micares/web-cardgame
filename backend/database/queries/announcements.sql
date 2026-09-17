-- name: CreateAnnouncement :one
INSERT INTO announcements (author_id, content)
VALUES ($1, $2)
RETURNING *;

-- name: ListAnnouncements :many
SELECT a.id, a.author_id, a.content, a.created_at, u.username AS author_username
FROM announcements a
JOIN users u ON u.id = a.author_id
ORDER BY a.created_at DESC, a.id DESC
LIMIT $1;
