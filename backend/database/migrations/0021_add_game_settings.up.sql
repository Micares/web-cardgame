ALTER TABLE games
    ADD COLUMN starting_life INTEGER NOT NULL DEFAULT 20 CHECK (starting_life > 0),
    ADD COLUMN starting_mana INTEGER NOT NULL DEFAULT 0 CHECK (starting_mana >= 0),
    ADD COLUMN max_mana      INTEGER NOT NULL DEFAULT 10 CHECK (max_mana >= 0),
    ADD COLUMN mana_per_turn INTEGER NOT NULL DEFAULT 1 CHECK (mana_per_turn >= 0);
