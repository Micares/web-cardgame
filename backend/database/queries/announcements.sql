-- name: CreateAnnouncement :one
INSERT INTO announcements (author_id, content)
VALUES ($1, $2)
RETURNING *;

-- name: ListAnnouncements :many
SELECT a.id, a.author_id, a.content, a.created_at, a.active, u.username AS author_username
FROM announcements a
JOIN users u ON u.id = a.author_id
ORDER BY a.created_at DESC, a.id DESC
LIMIT $1;

-- name: ListActiveAnnouncements :many
SELECT a.id, a.author_id, a.content, a.created_at, a.active, u.username AS author_username
FROM announcements a
JOIN users u ON u.id = a.author_id
WHERE a.active = true
ORDER BY a.created_at DESC, a.id DESC;

-- name: DeactivateAnnouncement :one
UPDATE announcements SET active = false
WHERE id = $1
RETURNING *;
