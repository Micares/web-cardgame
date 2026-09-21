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

-- name: SetVerificationToken :exec
UPDATE users
SET verification_token_hash = $2, verification_token_expires_at = $3
WHERE id = $1;

-- name: VerifyEmailByTokenHash :one
UPDATE users
SET email_verified = true, verification_token_hash = NULL, verification_token_expires_at = NULL
WHERE verification_token_hash = $1 AND verification_token_expires_at > NOW()
RETURNING *;

-- name: SetResetToken :exec
UPDATE users
SET reset_token_hash = $2, reset_token_expires_at = $3
WHERE id = $1;

-- name: GetUserByResetTokenHash :one
SELECT * FROM users
WHERE reset_token_hash = $1 AND reset_token_expires_at > NOW();

-- name: UpdateUserPassword :exec
UPDATE users
SET password_hash = $2, reset_token_hash = NULL, reset_token_expires_at = NULL
WHERE id = $1;
