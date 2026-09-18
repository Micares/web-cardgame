-- Announcements stay visible in the lobby banner until an admin retracts
-- them explicitly, rather than players being able to dismiss them.
ALTER TABLE announcements ADD COLUMN active BOOLEAN NOT NULL DEFAULT true;
