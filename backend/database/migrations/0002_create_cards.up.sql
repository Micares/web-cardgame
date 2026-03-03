CREATE TABLE cards (
    id              BIGSERIAL PRIMARY KEY,
    name            VARCHAR(100) NOT NULL,
    description     TEXT,
    attack          INTEGER NOT NULL DEFAULT 0,
    defense         INTEGER NOT NULL DEFAULT 0,
    mana_cost       INTEGER NOT NULL DEFAULT 0,
);