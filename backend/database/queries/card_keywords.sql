-- name: AddKeywordToCard :exec
INSERT INTO card_keywords (card_id, keyword_id)
VALUES ($1, $2);

-- name: RemoveKeywordFromCard :exec
DELETE FROM card_keywords
WHERE card_id = $1 AND keyword_id = $2;

-- name: ListKeywordsByCard :many
SELECT k.*
FROM card_keywords ck
JOIN keywords k ON k.id = ck.keyword_id
WHERE ck.card_id = $1
ORDER BY k.name;

-- name: ListCardsByKeyword :many
SELECT c.*
FROM card_keywords ck
JOIN cards c ON c.id = ck.card_id
WHERE ck.keyword_id = $1
ORDER BY c.name;
