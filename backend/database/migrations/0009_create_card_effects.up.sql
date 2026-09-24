CREATE TYPE trigger_type AS ENUM (
    'on_cast',
    'on_enter_play',
    'on_attack',
    'on_block',
    'on_death',
    'on_turn_start',
    'on_turn_end',
    'static'           --tant que la carte est en jeu
);

CREATE TABLE card_effects (
    id              BIGSERIAL PRIMARY KEY,
    card_id         BIGINT NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
    effect_id       BIGINT NOT NULL REFERENCES effects(id) ON DELETE CASCADE,
    trigger         trigger_type NOT NULL,
    target_selector VARCHAR(50) NOT NULL,   -- 'self', 'opponent', 'allies', 'enemies', 'all'
    params          JSONB NOT NULL DEFAULT '{}',
    order_index     INT NOT NULL DEFAULT 0
);

CREATE INDEX idx_card_effects_card_id ON card_effects(card_id);
CREATE INDEX idx_card_effects_trigger ON card_effects(trigger);
