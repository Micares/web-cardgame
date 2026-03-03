CREATE TABLE games (
    id              BIGSERIAL PRIMARY KEY,
    started_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    ended_at        TIMESTAMP,
    status          VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'ongoing', 'finished')),
    winner_id       BIGINT REFERENCES users(id) ON DELETE SET NULL,
);