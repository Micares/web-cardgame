-- name: AddEffectToCard :exec
INSERT INTO card_effects (card_id, effect_id)
VALUES ($1, $2);

-- name: RemoveEffectFromCard :exec
DELETE FROM card_effects
WHERE card_id = $1 AND effect_id = $2;

-- name: ListEffectsByCard :many
SELECT e.*
FROM card_effects ce
JOIN effects e ON e.id = ce.effect_id
WHERE ce.card_id = $1
ORDER BY e.name;

-- name: ListCardsByEffect :many
SELECT c.*
FROM card_effects ce
JOIN cards c ON c.id = ce.card_id
WHERE ce.effect_id = $1
ORDER BY c.name;
