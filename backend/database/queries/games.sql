-- name: CreateGame :one
INSERT INTO games (number_of_players)
VALUES ($1)
RETURNING *;

-- name: GetGameByID :one
SELECT * FROM games
WHERE id = $1;

-- name: UpdateGameStatus :one
UPDATE games
SET status = $2
WHERE id = $1
RETURNING *;

-- name: SetGameWinner :one
UPDATE games
SET winner_id = $2, ended_at = NOW(), status = 'finished'
WHERE id = $1
RETURNING *;

-- name: ListGamesByUser :many
SELECT g.*
FROM games g
JOIN game_players gp ON gp.game_id = g.id
WHERE gp.user_id = $1
ORDER BY g.started_at DESC;
