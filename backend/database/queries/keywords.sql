-- name: CreateKeyword :one
INSERT INTO keywords (name, description)
VALUES ($1, $2)
RETURNING *;

-- name: GetKeywordByID :one
SELECT * FROM keywords
WHERE id = $1;

-- name: ListKeywords :many
SELECT * FROM keywords
ORDER BY name;

-- name: DeleteKeyword :exec
DELETE FROM keywords
WHERE id = $1;
