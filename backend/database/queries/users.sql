-- name: CreateUser :one
INSERT INTO users (username, email, password_hash)
VALUES ($1, $2, $3)
RETURNING *;

-- name: GetUserByEmail :one
SELECT * FROM users
WHERE email = $1;

-- name: GetUserByID :one
SELECT * FROM users
WHERE id = $1;

-- name: GetUserByUsername :one
SELECT * FROM users
WHERE username = $1;

-- name: SearchUsersByUsername :many
SELECT id, username FROM users
WHERE username ILIKE $1 AND id <> $2
ORDER BY username
LIMIT 20;

-- name: UpdateUser :one
UPDATE users
SET username = $2, email = $3
WHERE id = $1
RETURNING *;

-- name: UpdateUserElo :one
UPDATE users
SET elo = $2
WHERE id = $1
RETURNING *;

-- name: UpdateUserAvatar :one
UPDATE users
SET avatar_url = $2
WHERE id = $1
RETURNING *;

-- name: DeleteUser :exec
DELETE FROM users
WHERE id = $1;
