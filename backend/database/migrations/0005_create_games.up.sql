CREATE TABLE games (
    id              BIGSERIAL PRIMARY KEY,
    started_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    ended_at        TIMESTAMP,
    current_turn    INTEGER NOT NULL DEFAULT 1,
    number_of_players INTEGER NOT NULL CHECK (number_of_players IN (2, 3, 4)),
    status          VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'ongoing', 'finished')),
    winner_id       BIGINT REFERENCES users(id) ON DELETE SET NULL
);