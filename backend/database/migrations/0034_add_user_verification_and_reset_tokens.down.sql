ALTER TABLE users
    DROP COLUMN email_verified,
    DROP COLUMN verification_token_hash,
    DROP COLUMN verification_token_expires_at,
    DROP COLUMN reset_token_hash,
    DROP COLUMN reset_token_expires_at;
