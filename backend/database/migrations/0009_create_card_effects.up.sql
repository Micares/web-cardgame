CREATE TABLE card_effects (
    card_id     BIGINT NOT NULL,
    effect_id   BIGINT NOT NULL,
    PRIMARY KEY (card_id, effect_id),
    FOREIGN KEY (card_id) REFERENCES cards(id) ON DELETE CASCADE,
    FOREIGN KEY (effect_id) REFERENCES effects(id) ON DELETE CASCADE
);
