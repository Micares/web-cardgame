-- name: CreateCard :one
INSERT INTO cards (name, description, card_type, rarity, attack, defense, mana_cost)
VALUES ($1, $2, $3, $4, $5, $6, $7)
RETURNING *;

-- name: GetCardByID :one
SELECT * FROM cards
WHERE id = $1;

-- name: ListCards :many
SELECT * FROM cards
ORDER BY name;
