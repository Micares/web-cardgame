ALTER TABLE users
    ADD COLUMN role VARCHAR(20) NOT NULL DEFAULT 'regular' CHECK (role IN ('admin', 'regular', 'premium')),
    ADD COLUMN elo INTEGER NOT NULL DEFAULT 1000,
    ADD COLUMN money INTEGER NOT NULL DEFAULT 0 CHECK (money >= 0);
