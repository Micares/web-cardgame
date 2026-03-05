CREATE TABLE deck_cards (
    deck_id     BIGINT NOT NULL,
    card_id     BIGINT NOT NULL,
    quantity    INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),

    PRIMARY KEY (deck_id, card_id),

    CONSTRAINT fk_deck_cards_deck
        FOREIGN KEY (deck_id)
        REFERENCES decks(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_deck_cards_card
        FOREIGN KEY (card_id)
        REFERENCES cards(id)
        ON DELETE RESTRICT
);