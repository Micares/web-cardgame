-- name: AddPlayerToGame :one
INSERT INTO game_players (game_id, user_id, position)
VALUES ($1, $2, $3)
RETURNING *;

-- name: GetPlayersByGame :many
SELECT gp.*, u.username, u.avatar_url, u.elo
FROM game_players gp
JOIN users u ON u.id = gp.user_id
WHERE gp.game_id = $1
ORDER BY gp.position;

-- name: SetPlayerDeck :one
UPDATE game_players
SET deck_id = $3
WHERE game_id = $1 AND user_id = $2
RETURNING *;

-- name: RemovePlayerFromGame :exec
DELETE FROM game_players
WHERE game_id = $1 AND user_id = $2;
