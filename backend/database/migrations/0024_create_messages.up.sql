CREATE TABLE messages (
    id           BIGSERIAL PRIMARY KEY,
    sender_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    recipient_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content      TEXT NOT NULL,
    created_at   TIMESTAMP NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_messages_distinct_users CHECK (sender_id <> recipient_id)
);

CREATE INDEX idx_messages_conversation
    ON messages (LEAST(sender_id, recipient_id), GREATEST(sender_id, recipient_id), created_at);
