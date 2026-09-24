CREATE TABLE friendships (
    user_id_1   BIGINT NOT NULL,
    user_id_2   BIGINT NOT NULL,
    status      VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'blocked')),
    created_at  TIMESTAMP NOT NULL DEFAULT NOW(),

    PRIMARY KEY (user_id_1, user_id_2),

    CONSTRAINT chk_friendships_distinct_users
        CHECK (user_id_1 <> user_id_2),

    CONSTRAINT fk_friendships_user_1
        FOREIGN KEY (user_id_1)
        REFERENCES users(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_friendships_user_2
        FOREIGN KEY (user_id_2)
        REFERENCES users(id)
        ON DELETE CASCADE
);
