-- name: CreateDeck :one
INSERT INTO decks (user_id, name, type)
VALUES ($1, $2, $3)
RETURNING *;

-- name: GetDeckByID :one
SELECT * FROM decks
WHERE id = $1;

-- name: ListDecksByUser :many
SELECT * FROM decks
WHERE user_id = $1
ORDER BY created_at DESC;

-- name: DeleteDeck :exec
DELETE FROM decks
WHERE id = $1;
