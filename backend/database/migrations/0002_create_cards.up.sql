CREATE TABLE cards (
    id          BIGSERIAL PRIMARY KEY,
    name        VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    card_type   VARCHAR(50) NOT NULL CHECK (card_type IN ('creature', 'spell', 'equipment', 'building')),
    rarity      VARCHAR(20) NOT NULL CHECK (rarity IN ('common', 'uncommon', 'rare', 'legendary')),
    attack      INTEGER NOT NULL DEFAULT 0,
    defense     INTEGER NOT NULL DEFAULT 0,
    mana_cost   INTEGER NOT NULL DEFAULT 0
);