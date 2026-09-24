-- name: AddEffectToCard :one
INSERT INTO card_effects (card_id, effect_id, trigger, target_selector, params, order_index)
VALUES ($1, $2, $3, $4, $5, $6)
RETURNING *;

-- name: RemoveEffectFromCard :exec
DELETE FROM card_effects
WHERE card_id = $1 AND effect_id = $2;

-- name: UpdateCardEffect :one
UPDATE card_effects
SET effect_id = $2, trigger = $3, target_selector = $4, params = $5, order_index = $6
WHERE id = $1
RETURNING *;

-- name: RemoveCardEffectByID :exec
DELETE FROM card_effects
WHERE id = $1;

-- name: ListEffectsByCard :many
SELECT e.*
FROM card_effects ce
JOIN effects e ON e.id = ce.effect_id
WHERE ce.card_id = $1
ORDER BY e.name;

-- name: ListCardEffectsByCard :many
SELECT ce.id, ce.card_id, ce.effect_id, ce.trigger, ce.target_selector, ce.params, ce.order_index,
       e.name AS effect_name, e.description AS effect_description
FROM card_effects ce
JOIN effects e ON e.id = ce.effect_id
WHERE ce.card_id = $1
ORDER BY ce.order_index, e.name;

-- name: ListCardsByEffect :many
SELECT c.*
FROM card_effects ce
JOIN cards c ON c.id = ce.card_id
WHERE ce.effect_id = $1
ORDER BY c.name;
