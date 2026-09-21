ALTER TABLE users
    ADD COLUMN email_verified BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN verification_token_hash TEXT,
    ADD COLUMN verification_token_expires_at TIMESTAMPTZ,
    ADD COLUMN reset_token_hash TEXT,
    ADD COLUMN reset_token_expires_at TIMESTAMPTZ;
