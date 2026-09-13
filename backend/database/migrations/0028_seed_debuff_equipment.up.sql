-- A debuff/curse equipment card, exercising the target_enemy pool for
-- equipment (buffs use target_ally like "Test Enchanted Blade" from 0014;
-- equipment isn't restricted to allies - see internal/game/tools.go).
INSERT INTO cards (name, description, card_type, rarity, attack, defense, mana_cost) VALUES
    ('Test Cursed Shackles', 'The equipped enemy creature loses 2 attack while shackled.', 'equipment', 'common', 0, 0, 2);

INSERT INTO card_effects (card_id, effect_id, trigger, target_selector, params, order_index) VALUES
    ((SELECT id FROM cards WHERE name = 'Test Cursed Shackles'), (SELECT id FROM effects WHERE name = 'buff_stat'), 'static', 'target_enemy', jsonb_build_object('stat', 'attack', 'amount', -2), 0);
