-- name: CreateEffect :one
INSERT INTO effects (name, description)
VALUES ($1, $2)
RETURNING *;

-- name: GetEffectByID :one
SELECT * FROM effects
WHERE id = $1;

-- name: ListEffects :many
SELECT * FROM effects
ORDER BY name;

-- name: DeleteEffect :exec
DELETE FROM effects
WHERE id = $1;
