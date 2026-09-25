-- Let a user delete their account (GDPR right to erasure): without ON DELETE
-- CASCADE, any user who ever played a game could not be deleted.
ALTER TABLE game_players DROP CONSTRAINT fk_game_player_user;
ALTER TABLE game_players
    ADD CONSTRAINT fk_game_player_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE;
