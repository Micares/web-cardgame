-- name: CreateFriendRequest :one
INSERT INTO friendships (user_id_1, user_id_2, status)
VALUES ($1, $2, 'pending')
RETURNING *;

-- name: GetFriendship :one
SELECT * FROM friendships
WHERE (user_id_1 = sqlc.arg(user_a) AND user_id_2 = sqlc.arg(user_b))
   OR (user_id_1 = sqlc.arg(user_b) AND user_id_2 = sqlc.arg(user_a));

-- name: AcceptFriendRequest :one
UPDATE friendships
SET status = 'accepted'
WHERE user_id_1 = $1 AND user_id_2 = $2 AND status = 'pending'
RETURNING *;

-- name: DeleteFriendship :exec
DELETE FROM friendships
WHERE (user_id_1 = sqlc.arg(user_a) AND user_id_2 = sqlc.arg(user_b))
   OR (user_id_1 = sqlc.arg(user_b) AND user_id_2 = sqlc.arg(user_a));

-- name: ListFriendshipsWithUsers :many
SELECT
    f.user_id_1,
    f.user_id_2,
    f.status,
    f.created_at,
    u1.username AS username_1,
    u2.username AS username_2
FROM friendships f
JOIN users u1 ON u1.id = f.user_id_1
JOIN users u2 ON u2.id = f.user_id_2
WHERE f.user_id_1 = sqlc.arg(user_id) OR f.user_id_2 = sqlc.arg(user_id);
