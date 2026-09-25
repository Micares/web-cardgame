ALTER TABLE game_players DROP CONSTRAINT fk_game_player_user;
ALTER TABLE game_players
    ADD CONSTRAINT fk_game_player_user
        FOREIGN KEY (user_id)
        REFERENCES users(id);
