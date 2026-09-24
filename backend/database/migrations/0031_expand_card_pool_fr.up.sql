BEGIN;

UPDATE cards SET name = 'Gobelin',        description = NULL WHERE name = 'Goblin Riveter';
UPDATE cards SET name = 'Rat',            description = NULL WHERE name = 'Soot Rat';
UPDATE cards SET name = 'Milicien',       description = NULL WHERE name = 'Conscripted Militia';
UPDATE cards SET name = 'Chien de garde', description = NULL WHERE name = 'Junkyard Watchdog';
UPDATE cards SET name = 'Lancier',        description = NULL WHERE name = 'Pipeline Spearhand';
UPDATE cards SET name = 'Arbalétrier',    description = NULL WHERE name = 'Steam Crossbow Gnome';
UPDATE cards SET name = 'Forgeron',       description = NULL WHERE name = 'Iron Foreman';
UPDATE cards SET name = 'Molosse',        description = NULL WHERE name = 'Boiler Hound';
UPDATE cards SET name = 'Golem',          description = NULL WHERE name = 'Assembly Golem';
UPDATE cards SET name = 'Mécanicien',     description = NULL WHERE name = 'Veteran Machinist';
UPDATE cards SET name = 'Griffon',        description = NULL WHERE name = 'Zeppelin Griffon';
UPDATE cards SET name = 'Élémentaire',    description = NULL WHERE name = 'Coolant Elemental';
UPDATE cards SET name = 'Mage',           description = NULL WHERE name = 'Arc-Forge Mage';
UPDATE cards SET name = 'Ogre',           description = NULL WHERE name = 'Excavator Ogre';
UPDATE cards SET name = 'Assassin',       description = NULL WHERE name = 'Smog Assassin';
UPDATE cards SET name = 'Dragon',         description = NULL WHERE name = 'Ancient Combine-Dragon';
UPDATE cards SET name = 'Phénix',         description = NULL WHERE name = 'Phoenix Ironworks';
UPDATE cards SET name = 'Titan',          description = NULL WHERE name = 'Titan of the Foundry';

UPDATE cards SET name = 'Boule de feu',        description = 'Inflige 4 dégâts à toutes les créatures ennemies.' WHERE name = 'Test Fireball';
UPDATE cards SET name = 'Annihilation',        description = 'Détruit toutes les créatures ennemies.' WHERE name = 'Test Annihilate';
UPDATE cards SET name = 'Lumière guérisseuse', description = 'Restaure 3 points de vie.' WHERE name = 'Test Healing Light';
UPDATE cards SET name = 'Pioche arcanique',    description = 'Piochez 2 cartes.' WHERE name = 'Test Arcane Draw';
UPDATE cards SET name = 'Vague de mana',       description = 'Gagnez 2 mana ce tour-ci.' WHERE name = 'Test Mana Surge';
UPDATE cards SET name = 'Choc mental',         description = 'L''adversaire défausse une carte.' WHERE name = 'Test Mind Spike';
UPDATE cards SET name = 'Pillage',             description = 'L''adversaire perd 3 cartes du dessus de son deck.' WHERE name = 'Test Grave Robber';
UPDATE cards SET name = 'Renforcement',        description = 'Vos créatures gagnent +2 attaque pendant 2 tours.' WHERE name = 'Test Empower';
UPDATE cards SET name = 'Pétrification',       description = 'L''attaque de la créature ennemie ciblée tombe à 0.' WHERE name = 'Test Petrify';
UPDATE cards SET name = 'Invocation',          description = 'Invoque un Gobelin.' WHERE name = 'Test Conjure Ally';
UPDATE cards SET name = 'Rappel',              description = 'Renvoie la créature ennemie ciblée dans la main de son propriétaire.' WHERE name = 'Test Recall';
UPDATE cards SET name = 'Métamorphose',        description = 'Transforme la créature ennemie ciblée en Rat.' WHERE name = 'Test Polymorph';
UPDATE cards SET name = 'Rune de protection',  description = 'Vos créatures doivent être attaquées en priorité pendant 2 tours.' WHERE name = 'Test Empowering Rune';
UPDATE cards SET name = 'Barrière',            description = 'Vos créatures gagnent 2 points de bouclier.' WHERE name = 'Test Barrier';
UPDATE cards SET name = 'Silence',             description = 'Retire toutes les capacités de la créature ennemie ciblée.' WHERE name = 'Test Silence';
UPDATE cards SET name = 'Éclair',              description = 'Inflige 5 dégâts à l''adversaire.' WHERE name = 'Test Lightning Bolt';
UPDATE cards SET name = 'Contrôle mental',     description = 'Prend le contrôle de la créature ennemie ciblée.' WHERE name = 'Test Mind Control';
UPDATE cards SET name = 'Image miroir',        description = 'Crée une copie de la créature alliée ciblée.' WHERE name = 'Test Mirror Image';

UPDATE cards SET name = 'Gardien',    description = 'Doit être attaqué en priorité par les créatures ennemies.' WHERE name = 'Test Taunt Golem';
UPDATE cards SET name = 'Chargeur',   description = 'Peut attaquer dès son entrée en jeu.' WHERE name = 'Test Charge Raider';
UPDATE cards SET name = 'Duelliste',  description = 'Peut attaquer deux fois par tour.' WHERE name = 'Test Windfury Duelist';
UPDATE cards SET name = 'Voleur',     description = 'Ne peut pas être ciblé tant qu''il n''a pas attaqué.' WHERE name = 'Test Stealth Rogue';
UPDATE cards SET name = 'Vipère',     description = 'Toute créature qu''elle touche au combat meurt, peu importe les dégâts.' WHERE name = 'Test Poisonous Viper';

UPDATE cards SET name = 'Barde', description = NULL, attack = 3, defense = 3, mana_cost = 3
WHERE name = 'Test Frozen Statue';

DELETE FROM card_keywords
WHERE card_id = (SELECT id FROM cards WHERE name = 'Barde')
  AND keyword_id = (SELECT id FROM keywords WHERE name = 'frozen');

UPDATE cards SET name = 'Bombardier', description = 'Inflige 2 dégâts à l''adversaire quand elle entre en jeu.' WHERE name = 'Test Enter Play Bomber';
UPDATE cards SET name = 'Frappeur',   description = 'Gagne +1 attaque pendant un tour à chaque attaque.' WHERE name = 'Test Attack Buffer';
UPDATE cards SET name = 'Soigneur',   description = 'Vous rend 2 points de vie à chaque fois qu''elle bloque.' WHERE name = 'Test Block Healer';
UPDATE cards SET name = 'Explosif',   description = 'Inflige 2 dégâts à toutes les créatures ennemies quand elle meurt.' WHERE name = 'Test Death Nova';
UPDATE cards SET name = 'Éclaireur',  description = 'Pioche une carte au début de votre tour.' WHERE name = 'Test Turn Start Drawer';
UPDATE cards SET name = 'Guérisseur', description = 'Vous rend 1 point de vie à la fin de votre tour.' WHERE name = 'Test Turn End Healer';

UPDATE cards SET name = 'Forteresse',       description = 'Vos créatures gagnent +2 défense tant que ce bâtiment est en jeu.' WHERE name = 'Test Watchtower';
UPDATE cards SET name = 'Lame enchantée',   description = 'La créature équipée gagne +1 attaque.' WHERE name = 'Test Enchanted Blade';
UPDATE cards SET name = 'Chaînes maudites', description = 'La créature équipée perd 2 attaque.' WHERE name = 'Test Cursed Shackles';

INSERT INTO cards (name, description, card_type, rarity, attack, defense, mana_cost) VALUES
    ('Enragé', 'Doit attaquer chaque tour si possible et ne peut jamais bloquer.', 'creature', 'common', 3, 3, 2);

INSERT INTO card_keywords (card_id, keyword_id) VALUES
    ((SELECT id FROM cards WHERE name = 'Enragé'), (SELECT id FROM keywords WHERE name = 'rage'));

INSERT INTO cards (name, description, card_type, rarity, attack, defense, mana_cost) VALUES
    ('Gel', 'La créature ennemie ciblée ne peut plus attaquer ni bloquer pendant 2 tours.', 'spell', 'common', 0, 0, 2);

INSERT INTO card_effects (card_id, effect_id, trigger, target_selector, params, order_index) VALUES
    ((SELECT id FROM cards WHERE name = 'Gel'), (SELECT id FROM effects WHERE name = 'grant_keyword'), 'on_cast', 'target_enemy', jsonb_build_object('keyword', 'frozen', 'duration', 2), 0);

INSERT INTO cards (name, description, card_type, rarity, attack, defense, mana_cost) VALUES
    ('Autel de guerre', 'Vos créatures gagnent +1 attaque tant que ce bâtiment est en jeu.',                             'building', 'common',    0, 0, 3),
    ('Bastion de fer',  'Vos créatures gagnent +3 défense tant que ce bâtiment est en jeu.',                             'building', 'rare',      0, 0, 5),
    ('Sanctuaire',      'Vos créatures ont 2 points de bouclier tant que ce bâtiment est en jeu.',                        'building', 'uncommon',  0, 0, 4),
    ('Camp retranché',  'Vos créatures doivent être attaquées en priorité tant que ce bâtiment est en jeu.',             'building', 'uncommon',  0, 0, 4),
    ('Nid de brume',    'Vos créatures ne peuvent pas être ciblées tant qu''elles n''ont pas attaqué, tant que ce bâtiment est en jeu.', 'building', 'uncommon', 0, 0, 3),
    ('Cyclone',         'Vos créatures peuvent attaquer deux fois par tour tant que ce bâtiment est en jeu.',            'building', 'rare',      0, 0, 6),
    ('Antre venimeux',  'Vos créatures tuent tout ce qu''elles touchent au combat tant que ce bâtiment est en jeu.',     'building', 'legendary', 0, 0, 6),
    ('Glacier',         'Les créatures ennemies ont -1 attaque tant que ce bâtiment est en jeu.',                        'building', 'uncommon',  0, 0, 4),
    ('Flèches de guet', 'Les créatures ennemies ont -2 défense tant que ce bâtiment est en jeu.',                        'building', 'uncommon',  0, 0, 4);

INSERT INTO card_effects (card_id, effect_id, trigger, target_selector, params, order_index) VALUES
    ((SELECT id FROM cards WHERE name = 'Autel de guerre'), (SELECT id FROM effects WHERE name = 'buff_stat'),      'static', 'allies',  jsonb_build_object('stat', 'attack', 'amount', 1), 0),
    ((SELECT id FROM cards WHERE name = 'Bastion de fer'),  (SELECT id FROM effects WHERE name = 'buff_stat'),      'static', 'allies',  jsonb_build_object('stat', 'defense', 'amount', 3), 0),
    ((SELECT id FROM cards WHERE name = 'Sanctuaire'),      (SELECT id FROM effects WHERE name = 'prevent_damage'), 'static', 'allies',  jsonb_build_object('amount', 2), 0),
    ((SELECT id FROM cards WHERE name = 'Camp retranché'),  (SELECT id FROM effects WHERE name = 'grant_keyword'),  'static', 'allies',  jsonb_build_object('keyword', 'taunt'), 0),
    ((SELECT id FROM cards WHERE name = 'Nid de brume'),    (SELECT id FROM effects WHERE name = 'grant_keyword'),  'static', 'allies',  jsonb_build_object('keyword', 'stealth'), 0),
    ((SELECT id FROM cards WHERE name = 'Cyclone'),         (SELECT id FROM effects WHERE name = 'grant_keyword'),  'static', 'allies',  jsonb_build_object('keyword', 'windfury'), 0),
    ((SELECT id FROM cards WHERE name = 'Antre venimeux'),  (SELECT id FROM effects WHERE name = 'grant_keyword'),  'static', 'allies',  jsonb_build_object('keyword', 'poisonous'), 0),
    ((SELECT id FROM cards WHERE name = 'Glacier'),         (SELECT id FROM effects WHERE name = 'buff_stat'),      'static', 'enemies', jsonb_build_object('stat', 'attack', 'amount', -1), 0),
    ((SELECT id FROM cards WHERE name = 'Flèches de guet'), (SELECT id FROM effects WHERE name = 'buff_stat'),      'static', 'enemies', jsonb_build_object('stat', 'defense', 'amount', -2), 0);

INSERT INTO cards (name, description, card_type, rarity, attack, defense, mana_cost) VALUES
    ('Armure de fer',         'La créature équipée gagne +3 défense.',                                     'equipment', 'common',   0, 0, 3),
    ('Bouclier fissuré',      'La créature équipée perd 2 défense.',                                       'equipment', 'common',   0, 0, 2),
    ('Casque du berserker',   'La créature équipée gagne +3 attaque et perd 1 défense.',                   'equipment', 'uncommon', 0, 0, 3),
    ('Cape de l''ombre',      'La créature équipée ne peut pas être ciblée tant qu''elle n''a pas attaqué.', 'equipment', 'uncommon', 0, 0, 3),
    ('Collier de ronces',     'La créature équipée tue tout ce qu''elle touche au combat.',                'equipment', 'rare',     0, 0, 4),
    ('Ailes de tempête',      'La créature équipée peut attaquer deux fois par tour.',                     'equipment', 'rare',     0, 0, 4),
    ('Fers gelés',            'La créature équipée ne peut plus attaquer ni bloquer.',                     'equipment', 'uncommon', 0, 0, 3),
    ('Amulette protectrice',  'La créature équipée a 1 point de bouclier.',                                 'equipment', 'uncommon', 0, 0, 3);

INSERT INTO card_effects (card_id, effect_id, trigger, target_selector, params, order_index) VALUES
    ((SELECT id FROM cards WHERE name = 'Armure de fer'),        (SELECT id FROM effects WHERE name = 'buff_stat'),      'static', 'target_ally',  jsonb_build_object('stat', 'defense', 'amount', 3), 0),
    ((SELECT id FROM cards WHERE name = 'Bouclier fissuré'),     (SELECT id FROM effects WHERE name = 'buff_stat'),      'static', 'target_enemy', jsonb_build_object('stat', 'defense', 'amount', -2), 0),
    ((SELECT id FROM cards WHERE name = 'Casque du berserker'),  (SELECT id FROM effects WHERE name = 'buff_stat'),      'static', 'target_ally',  jsonb_build_object('stat', 'attack', 'amount', 3), 0),
    ((SELECT id FROM cards WHERE name = 'Casque du berserker'),  (SELECT id FROM effects WHERE name = 'buff_stat'),      'static', 'target_ally',  jsonb_build_object('stat', 'defense', 'amount', -1), 1),
    ((SELECT id FROM cards WHERE name = 'Cape de l''ombre'),     (SELECT id FROM effects WHERE name = 'grant_keyword'),  'static', 'target_ally',  jsonb_build_object('keyword', 'stealth'), 0),
    ((SELECT id FROM cards WHERE name = 'Collier de ronces'),    (SELECT id FROM effects WHERE name = 'grant_keyword'),  'static', 'target_ally',  jsonb_build_object('keyword', 'poisonous'), 0),
    ((SELECT id FROM cards WHERE name = 'Ailes de tempête'),     (SELECT id FROM effects WHERE name = 'grant_keyword'),  'static', 'target_ally',  jsonb_build_object('keyword', 'windfury'), 0),
    ((SELECT id FROM cards WHERE name = 'Fers gelés'),           (SELECT id FROM effects WHERE name = 'grant_keyword'),  'static', 'target_enemy', jsonb_build_object('keyword', 'frozen'), 0),
    ((SELECT id FROM cards WHERE name = 'Amulette protectrice'), (SELECT id FROM effects WHERE name = 'prevent_damage'), 'static', 'target_ally',  jsonb_build_object('amount', 1), 0);

UPDATE card_effects SET target_selector = 'self'
WHERE card_id = (SELECT id FROM cards WHERE name = 'Lumière guérisseuse')
  AND effect_id = (SELECT id FROM effects WHERE name = 'heal');

UPDATE card_effects SET target_selector = 'self'
WHERE card_id = (SELECT id FROM cards WHERE name = 'Guérisseur')
  AND effect_id = (SELECT id FROM effects WHERE name = 'heal');

UPDATE card_effects SET params = params - 'duration'
WHERE effect_id = (SELECT id FROM effects WHERE name = 'prevent_damage');

UPDATE effects SET description = 'Accorde {amount} points de bouclier qui absorbent les dégâts, remis à zéro chaque tour'
WHERE name = 'prevent_damage';

COMMIT;
