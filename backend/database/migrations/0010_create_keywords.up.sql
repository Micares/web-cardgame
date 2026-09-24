CREATE TABLE keywords (
    id          BIGSERIAL PRIMARY KEY,
    name        VARCHAR(50) NOT NULL UNIQUE,  -- 'taunt', 'charge', 'frozen', 'windfury', 'poisonous', 'stealth'
    description TEXT NOT NULL
);

CREATE TABLE card_keywords (
    card_id     BIGINT NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
    keyword_id  BIGINT NOT NULL REFERENCES keywords(id) ON DELETE CASCADE,
    PRIMARY KEY (card_id, keyword_id)
);

CREATE INDEX idx_card_keywords_card_id ON card_keywords(card_id);
