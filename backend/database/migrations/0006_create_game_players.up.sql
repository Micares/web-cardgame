CREATE TABLE game_players (
    game_id     BIGINT NOT NULL,
    user_id     BIGINT NOT NULL,
    deck_id     BIGINT REFERENCES decks(id) ON DELETE SET NULL,
    position    INTEGER NOT NULL CHECK (position IN (1, 2,3,4)),

    PRIMARY KEY (game_id, user_id),

    CONSTRAINT fk_game_player_game
        FOREIGN KEY (game_id)
        REFERENCES games(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_game_player_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)

);