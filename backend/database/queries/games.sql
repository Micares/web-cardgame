-- name: CreateGame :one
INSERT INTO games (number_of_players, starting_life, starting_mana, max_mana, mana_per_turn, deck_size)
VALUES ($1, $2, $3, $4, $5, $6)
RETURNING *;

-- name: GetGameByID :one
SELECT * FROM games
WHERE id = $1;

-- name: UpdateGameStatus :one
UPDATE games
SET status = $2
WHERE id = $1
RETURNING *;

-- name: UpdateGameSettings :one
UPDATE games
SET number_of_players = $2, starting_life = $3, starting_mana = $4, max_mana = $5, mana_per_turn = $6, deck_size = $7
WHERE id = $1 AND status = 'pending'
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
