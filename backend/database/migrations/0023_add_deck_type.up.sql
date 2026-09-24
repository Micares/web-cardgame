ALTER TABLE decks
    ADD COLUMN type VARCHAR(20) NOT NULL DEFAULT 'duel' CHECK (type IN ('duel', 'assembly'));
