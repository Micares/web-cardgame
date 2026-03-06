-- name: AddCardToDeck :one
INSERT INTO deck_cards (deck_id, card_id, quantity)
VALUES ($1, $2, $3)
RETURNING *;

-- name: RemoveCardFromDeck :exec
DELETE FROM deck_cards
WHERE deck_id = $1 AND card_id = $2;

-- name: ListCardsByDeck :many
SELECT c.*, dc.quantity
FROM deck_cards dc
JOIN cards c ON c.id = dc.card_id
WHERE dc.deck_id = $1
ORDER BY c.name;

-- name: UpdateCardQuantity :one
UPDATE deck_cards
SET quantity = $3
WHERE deck_id = $1 AND card_id = $2
RETURNING *;
