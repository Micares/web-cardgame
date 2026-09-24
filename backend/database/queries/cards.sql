-- name: CreateCard :one
INSERT INTO cards (name, description, card_type, rarity, attack, defense, mana_cost)
VALUES ($1, $2, $3, $4, $5, $6, $7)
RETURNING *;

-- name: GetCardByID :one
SELECT * FROM cards
WHERE id = $1;

-- name: UpdateCard :one
UPDATE cards
SET name = $2, description = $3, card_type = $4, rarity = $5, attack = $6, defense = $7, mana_cost = $8
WHERE id = $1
RETURNING *;

-- name: ListCards :many
SELECT * FROM cards
ORDER BY name;

-- name: UpdateCardIllustration :one
UPDATE cards
SET illustration_url = $2
WHERE id = $1
RETURNING *;

-- name: UpdateCardSound :one
UPDATE cards
SET sound_url = $2
WHERE id = $1
RETURNING *;
