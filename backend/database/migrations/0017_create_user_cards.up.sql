CREATE TABLE user_cards (
    user_id     BIGINT NOT NULL,
    card_id     BIGINT NOT NULL,
    quantity    INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),

    PRIMARY KEY (user_id, card_id),

    CONSTRAINT fk_user_cards_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_user_cards_card
        FOREIGN KEY (card_id)
        REFERENCES cards(id)
        ON DELETE RESTRICT
);
