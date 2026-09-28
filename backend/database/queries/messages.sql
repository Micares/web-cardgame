-- name: CreateMessage :one
INSERT INTO messages (sender_id, recipient_id, content)
VALUES ($1, $2, $3)
RETURNING *;

-- name: ListConversation :many
SELECT * FROM messages
WHERE (sender_id = sqlc.arg(user_a) AND recipient_id = sqlc.arg(user_b))
   OR (sender_id = sqlc.arg(user_b) AND recipient_id = sqlc.arg(user_a))
ORDER BY created_at ASC
LIMIT sqlc.arg(row_limit);


-- name: ListMessagesByUser :many
SELECT * FROM messages
WHERE sender_id = $1 OR recipient_id = $1
ORDER BY created_at ASC;
