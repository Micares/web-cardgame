-- Test/dev cards exercising every effect (via spells, on_cast), every
-- keyword (via creatures), and every remaining trigger (on_enter_play,
-- on_attack, on_block, on_death, on_turn_start, on_turn_end, static) across
-- creature/building/equipment, so each mechanic seeded in 0012/0013 has at
-- least one card to test it with.

INSERT INTO cards (name, description, card_type, rarity, attack, defense, mana_cost) VALUES
    ('Test Fireball',          'Deals 4 damage to enemy creatures.',                       'spell',     'common',    0, 0, 3),
    ('Test Annihilate',        'Destroys enemy creatures outright.',                       'spell',     'common',    0, 0, 4),
    ('Test Healing Light',     'Heals 3 defense on allied creatures.',                     'spell',     'common',    0, 0, 2),
    ('Test Arcane Draw',       'Draws 2 cards.',                                           'spell',     'common',    0, 0, 2),
    ('Test Mana Surge',        'Gain 2 mana this turn.',                                   'spell',     'common',    0, 0, 1),
    ('Test Mind Spike',        'Forces the opponent to discard a card.',                   'spell',     'common',    0, 0, 2),
    ('Test Grave Robber',      'Mills 3 cards from the opponent''s deck.',                 'spell',     'common',    0, 0, 1),
    ('Test Empower',           '+2 attack to allies for 2 turns.',                         'spell',     'uncommon', 0, 0, 2),
    ('Test Petrify',           'Sets an enemy creature''s attack to 0.',                   'spell',     'uncommon', 0, 0, 3),
    ('Test Conjure Ally',      'Summons a Goblin Riveter.',                                'spell',     'uncommon', 0, 0, 3),
    ('Test Recall',            'Returns an enemy creature to its owner''s hand.',          'spell',     'common',    0, 0, 2),
    ('Test Polymorph',         'Transforms an enemy creature into a Soot Rat.',            'spell',     'rare',      0, 0, 4),
    ('Test Empowering Rune',   'Grants allies taunt for 2 turns.',                         'spell',     'uncommon', 0, 0, 2),
    ('Test Barrier',           'Prevents 2 damage to allies for 2 turns.',                 'spell',     'uncommon', 0, 0, 2),
    ('Test Silence',           'Silences an enemy creature.',                              'spell',     'common',    0, 0, 1),
    ('Test Lightning Bolt',    'Deals 5 damage to the opponent.',                          'spell',     'rare',      0, 0, 3),
    ('Test Mind Control',      'Takes control of an enemy creature.',                      'spell',     'legendary', 0, 0, 5),
    ('Test Mirror Image',      'Creates a copy of an allied creature.',                    'spell',     'rare',      0, 0, 3),

    ('Test Taunt Golem',       'Must be attacked before other creatures.',                 'creature',  'common',    2, 5, 2),
    ('Test Charge Raider',     'Can attack the turn it is played.',                        'creature',  'common',    3, 2, 2),
    ('Test Windfury Duelist',  'Can attack twice per turn.',                               'creature',  'common',    2, 2, 2),
    ('Test Stealth Rogue',     'Cannot be targeted until it has attacked.',                'creature',  'common',    2, 1, 2),
    ('Test Poisonous Viper',   'Destroys anything it damages in combat.',                  'creature',  'common',    1, 1, 1),
    ('Test Frozen Statue',     'Cannot attack or block.',                                  'creature',  'common',    0, 5, 1),

    ('Test Enter Play Bomber', 'Deals 2 damage to the opponent when played.',              'creature',  'common',    2, 2, 2),
    ('Test Attack Buffer',     'Gains +1 attack for a turn whenever it attacks.',          'creature',  'common',    2, 2, 2),
    ('Test Block Healer',      'Heals 2 defense whenever it blocks.',                      'creature',  'common',    1, 4, 2),
    ('Test Death Nova',        'Deals 2 damage to enemies when it dies.',                  'creature',  'common',    2, 2, 2),
    ('Test Turn Start Drawer', 'Draws a card at the start of your turn.',                  'creature',  'uncommon', 1, 3, 3),
    ('Test Turn End Healer',   'Heals 1 defense on allies at the end of your turn.',       'creature',  'uncommon', 1, 3, 2),

    ('Test Watchtower',        'Allied creatures gain +2 defense while this is in play.',  'building',  'common',    0, 0, 3),
    ('Test Enchanted Blade',   'Allied creatures gain +1 attack while this is in play.',   'equipment', 'common',    0, 0, 2);

INSERT INTO card_effects (card_id, effect_id, trigger, target_selector, params, order_index) VALUES
    ((SELECT id FROM cards WHERE name = 'Test Fireball'),          (SELECT id FROM effects WHERE name = 'deal_damage'),          'on_cast',       'enemies',  jsonb_build_object('amount', 4), 0),
    ((SELECT id FROM cards WHERE name = 'Test Annihilate'),        (SELECT id FROM effects WHERE name = 'destroy'),              'on_cast',       'enemies',  '{}'::jsonb, 0),
    ((SELECT id FROM cards WHERE name = 'Test Healing Light'),     (SELECT id FROM effects WHERE name = 'heal'),                 'on_cast',       'allies',   jsonb_build_object('amount', 3), 0),
    ((SELECT id FROM cards WHERE name = 'Test Arcane Draw'),       (SELECT id FROM effects WHERE name = 'draw_card'),            'on_cast',       'self',     jsonb_build_object('count', 2), 0),
    ((SELECT id FROM cards WHERE name = 'Test Mana Surge'),        (SELECT id FROM effects WHERE name = 'gain_mana'),            'on_cast',       'self',     jsonb_build_object('amount', 2, 'duration', 1), 0),
    ((SELECT id FROM cards WHERE name = 'Test Mind Spike'),        (SELECT id FROM effects WHERE name = 'discard'),              'on_cast',       'opponent', jsonb_build_object('count', 1), 0),
    ((SELECT id FROM cards WHERE name = 'Test Grave Robber'),      (SELECT id FROM effects WHERE name = 'mill'),                 'on_cast',       'opponent', jsonb_build_object('count', 3), 0),
    ((SELECT id FROM cards WHERE name = 'Test Empower'),           (SELECT id FROM effects WHERE name = 'buff_stat'),            'on_cast',       'allies',   jsonb_build_object('stat', 'attack', 'amount', 2, 'duration', 2), 0),
    ((SELECT id FROM cards WHERE name = 'Test Petrify'),           (SELECT id FROM effects WHERE name = 'set_stat'),             'on_cast',       'enemies',  jsonb_build_object('stat', 'attack', 'value', 0), 0),
    ((SELECT id FROM cards WHERE name = 'Test Conjure Ally'),      (SELECT id FROM effects WHERE name = 'summon'),               'on_cast',       'self',     jsonb_build_object('count', 1, 'card_ref', (SELECT id FROM cards WHERE name = 'Goblin Riveter')), 0),
    ((SELECT id FROM cards WHERE name = 'Test Recall'),            (SELECT id FROM effects WHERE name = 'return_to_hand'),       'on_cast',       'enemies',  '{}'::jsonb, 0),
    ((SELECT id FROM cards WHERE name = 'Test Polymorph'),         (SELECT id FROM effects WHERE name = 'transform'),            'on_cast',       'enemies',  jsonb_build_object('card_ref', (SELECT id FROM cards WHERE name = 'Soot Rat')), 0),
    ((SELECT id FROM cards WHERE name = 'Test Empowering Rune'),   (SELECT id FROM effects WHERE name = 'grant_keyword'),        'on_cast',       'allies',   jsonb_build_object('keyword', 'taunt', 'duration', 2), 0),
    ((SELECT id FROM cards WHERE name = 'Test Barrier'),           (SELECT id FROM effects WHERE name = 'prevent_damage'),       'on_cast',       'allies',   jsonb_build_object('amount', 2, 'duration', 2), 0),
    ((SELECT id FROM cards WHERE name = 'Test Silence'),           (SELECT id FROM effects WHERE name = 'silence'),              'on_cast',       'enemies',  '{}'::jsonb, 0),
    ((SELECT id FROM cards WHERE name = 'Test Lightning Bolt'),    (SELECT id FROM effects WHERE name = 'deal_damage_to_player'), 'on_cast',      'opponent', jsonb_build_object('amount', 5), 0),
    ((SELECT id FROM cards WHERE name = 'Test Mind Control'),      (SELECT id FROM effects WHERE name = 'steal_control'),        'on_cast',       'enemies',  '{}'::jsonb, 0),
    ((SELECT id FROM cards WHERE name = 'Test Mirror Image'),      (SELECT id FROM effects WHERE name = 'copy_card'),            'on_cast',       'allies',   '{}'::jsonb, 0),

    ((SELECT id FROM cards WHERE name = 'Test Enter Play Bomber'), (SELECT id FROM effects WHERE name = 'deal_damage_to_player'), 'on_enter_play', 'opponent', jsonb_build_object('amount', 2), 0),
    ((SELECT id FROM cards WHERE name = 'Test Attack Buffer'),     (SELECT id FROM effects WHERE name = 'buff_stat'),            'on_attack',     'self',     jsonb_build_object('stat', 'attack', 'amount', 1, 'duration', 1), 0),
    ((SELECT id FROM cards WHERE name = 'Test Block Healer'),      (SELECT id FROM effects WHERE name = 'heal'),                 'on_block',      'self',     jsonb_build_object('amount', 2), 0),
    ((SELECT id FROM cards WHERE name = 'Test Death Nova'),        (SELECT id FROM effects WHERE name = 'deal_damage'),          'on_death',      'enemies',  jsonb_build_object('amount', 2), 0),
    ((SELECT id FROM cards WHERE name = 'Test Turn Start Drawer'), (SELECT id FROM effects WHERE name = 'draw_card'),            'on_turn_start', 'self',     jsonb_build_object('count', 1), 0),
    ((SELECT id FROM cards WHERE name = 'Test Turn End Healer'),   (SELECT id FROM effects WHERE name = 'heal'),                 'on_turn_end',   'allies',   jsonb_build_object('amount', 1), 0),

    ((SELECT id FROM cards WHERE name = 'Test Watchtower'),        (SELECT id FROM effects WHERE name = 'buff_stat'),            'static',        'allies',   jsonb_build_object('stat', 'defense', 'amount', 2), 0),
    ((SELECT id FROM cards WHERE name = 'Test Enchanted Blade'),   (SELECT id FROM effects WHERE name = 'buff_stat'),            'static',        'allies',   jsonb_build_object('stat', 'attack', 'amount', 1), 0);

INSERT INTO card_keywords (card_id, keyword_id) VALUES
    ((SELECT id FROM cards WHERE name = 'Test Taunt Golem'),      (SELECT id FROM keywords WHERE name = 'taunt')),
    ((SELECT id FROM cards WHERE name = 'Test Charge Raider'),    (SELECT id FROM keywords WHERE name = 'charge')),
    ((SELECT id FROM cards WHERE name = 'Test Windfury Duelist'), (SELECT id FROM keywords WHERE name = 'windfury')),
    ((SELECT id FROM cards WHERE name = 'Test Stealth Rogue'),    (SELECT id FROM keywords WHERE name = 'stealth')),
    ((SELECT id FROM cards WHERE name = 'Test Poisonous Viper'),  (SELECT id FROM keywords WHERE name = 'poisonous')),
    ((SELECT id FROM cards WHERE name = 'Test Frozen Statue'),    (SELECT id FROM keywords WHERE name = 'frozen'));
