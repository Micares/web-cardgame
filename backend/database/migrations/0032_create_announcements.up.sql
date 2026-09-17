-- Lobby announcements: short messages written by admins and shown to every
-- player in the lobby's "Info" panel, newest first, with the full history kept.
CREATE TABLE announcements (
    id         BIGSERIAL PRIMARY KEY,
    author_id  BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content    TEXT NOT NULL CHECK (char_length(content) BETWEEN 1 AND 2000),
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_announcements_created_at ON announcements (created_at DESC, id DESC);
