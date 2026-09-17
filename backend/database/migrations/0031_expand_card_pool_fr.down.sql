BEGIN;

UPDATE effects SET description = 'Empêche {amount} dégâts (ou tous) pendant {duration} tour(s)'
WHERE name = 'prevent_damage';

UPDATE card_effects SET params = jsonb_set(params, '{duration}', '2')
WHERE card_id = (SELECT id FROM cards WHERE name = 'Barrière')
  AND effect_id = (SELECT id FROM effects WHERE name = 'prevent_damage');

UPDATE card_effects SET target_selector = 'allies'
WHERE card_id = (SELECT id FROM cards WHERE name = 'Lumière guérisseuse')
  AND effect_id = (SELECT id FROM effects WHERE name = 'heal');

UPDATE card_effects SET target_selector = 'allies'
WHERE card_id = (SELECT id FROM cards WHERE name = 'Guérisseur')
  AND effect_id = (SELECT id FROM effects WHERE name = 'heal');

DELETE FROM cards WHERE name IN (
    'Enragé', 'Gel',
    'Autel de guerre', 'Bastion de fer', 'Sanctuaire', 'Camp retranché',
    'Nid de brume', 'Cyclone', 'Antre venimeux', 'Glacier', 'Flèches de guet',
    'Armure de fer', 'Bouclier fissuré', 'Casque du berserker', 'Cape de l''ombre',
    'Collier de ronces', 'Ailes de tempête', 'Fers gelés', 'Amulette protectrice'
);

UPDATE cards SET name = 'Test Watchtower',      description = 'Allied creatures gain +2 defense while this is in play.' WHERE name = 'Forteresse';
UPDATE cards SET name = 'Test Enchanted Blade', description = 'The equipped creature gains +1 attack while it wears this.' WHERE name = 'Lame enchantée';
UPDATE cards SET name = 'Test Cursed Shackles', description = 'The equipped enemy creature loses 2 attack while shackled.' WHERE name = 'Chaînes maudites';

UPDATE cards SET name = 'Test Enter Play Bomber', description = 'Deals 2 damage to the opponent when played.'         WHERE name = 'Bombardier';
UPDATE cards SET name = 'Test Attack Buffer',     description = 'Gains +1 attack for a turn whenever it attacks.'     WHERE name = 'Frappeur';
UPDATE cards SET name = 'Test Block Healer',      description = 'Heals 2 defense whenever it blocks.'                 WHERE name = 'Soigneur';
UPDATE cards SET name = 'Test Death Nova',        description = 'Deals 2 damage to enemies when it dies.'             WHERE name = 'Explosif';
UPDATE cards SET name = 'Test Turn Start Drawer', description = 'Draws a card at the start of your turn.'             WHERE name = 'Éclaireur';
UPDATE cards SET name = 'Test Turn End Healer',   description = 'Heals 1 defense on allies at the end of your turn.'  WHERE name = 'Guérisseur';

INSERT INTO card_keywords (card_id, keyword_id)
    SELECT id, (SELECT id FROM keywords WHERE name = 'frozen') FROM cards WHERE name = 'Barde';
UPDATE cards SET name = 'Test Frozen Statue', description = 'Cannot attack or block.', attack = 0, defense = 5, mana_cost = 1
WHERE name = 'Barde';

UPDATE cards SET name = 'Test Taunt Golem',      description = 'Must be attacked before other creatures.'   WHERE name = 'Gardien';
UPDATE cards SET name = 'Test Charge Raider',    description = 'Can attack the turn it is played.'          WHERE name = 'Chargeur';
UPDATE cards SET name = 'Test Windfury Duelist', description = 'Can attack twice per turn.'                 WHERE name = 'Duelliste';
UPDATE cards SET name = 'Test Stealth Rogue',    description = 'Cannot be targeted until it has attacked.'  WHERE name = 'Voleur';
UPDATE cards SET name = 'Test Poisonous Viper',  description = 'Destroys anything it damages in combat.'    WHERE name = 'Vipère';

UPDATE cards SET name = 'Test Fireball',        description = 'Deals 4 damage to enemy creatures.'                  WHERE name = 'Boule de feu';
UPDATE cards SET name = 'Test Annihilate',      description = 'Destroys enemy creatures outright.'                  WHERE name = 'Annihilation';
UPDATE cards SET name = 'Test Healing Light',   description = 'Heals 3 defense on allied creatures.'                WHERE name = 'Lumière guérisseuse';
UPDATE cards SET name = 'Test Arcane Draw',     description = 'Draws 2 cards.'                                      WHERE name = 'Pioche arcanique';
UPDATE cards SET name = 'Test Mana Surge',      description = 'Gain 2 mana this turn.'                              WHERE name = 'Vague de mana';
UPDATE cards SET name = 'Test Mind Spike',      description = 'Forces the opponent to discard a card.'              WHERE name = 'Choc mental';
UPDATE cards SET name = 'Test Grave Robber',    description = 'Mills 3 cards from the opponent''s deck.'            WHERE name = 'Pillage';
UPDATE cards SET name = 'Test Empower',         description = '+2 attack to allies for 2 turns.'                    WHERE name = 'Renforcement';
UPDATE cards SET name = 'Test Petrify',         description = 'Sets an enemy creature''s attack to 0.'              WHERE name = 'Pétrification';
UPDATE cards SET name = 'Test Conjure Ally',    description = 'Summons a Goblin Riveter.'                           WHERE name = 'Invocation';
UPDATE cards SET name = 'Test Recall',          description = 'Returns an enemy creature to its owner''s hand.'     WHERE name = 'Rappel';
UPDATE cards SET name = 'Test Polymorph',       description = 'Transforms an enemy creature into a Soot Rat.'       WHERE name = 'Métamorphose';
UPDATE cards SET name = 'Test Empowering Rune', description = 'Grants allies taunt for 2 turns.'                    WHERE name = 'Rune de protection';
UPDATE cards SET name = 'Test Barrier',         description = 'Prevents 2 damage to allies for 2 turns.'            WHERE name = 'Barrière';
UPDATE cards SET name = 'Test Silence',         description = 'Silences an enemy creature.'                         WHERE name = 'Silence';
UPDATE cards SET name = 'Test Lightning Bolt',  description = 'Deals 5 damage to the opponent.'                     WHERE name = 'Éclair';
UPDATE cards SET name = 'Test Mind Control',    description = 'Takes control of an enemy creature.'                 WHERE name = 'Contrôle mental';
UPDATE cards SET name = 'Test Mirror Image',    description = 'Creates a copy of an allied creature.'               WHERE name = 'Image miroir';

UPDATE cards SET name = 'Goblin Riveter',         description = 'Traded the raid for a rivet gun.'                                   WHERE name = 'Gobelin';
UPDATE cards SET name = 'Soot Rat',               description = 'Swarms the coal chutes.'                                            WHERE name = 'Rat';
UPDATE cards SET name = 'Conscripted Militia',    description = 'Drafted straight onto the factory floor.'                           WHERE name = 'Milicien';
UPDATE cards SET name = 'Junkyard Watchdog',      description = 'Guards the scrapyard through the night shift.'                      WHERE name = 'Chien de garde';
UPDATE cards SET name = 'Pipeline Spearhand',     description = 'Holds the line against strikebreakers.'                             WHERE name = 'Lancier';
UPDATE cards SET name = 'Steam Crossbow Gnome',   description = 'Fires a bolt before the boiler cools.'                              WHERE name = 'Arbalétrier';
UPDATE cards SET name = 'Iron Foreman',           description = 'Nearly impossible to bring down.'                                   WHERE name = 'Forgeron';
UPDATE cards SET name = 'Boiler Hound',           description = 'Bred to patrol the furnace lines.'                                  WHERE name = 'Molosse';
UPDATE cards SET name = 'Assembly Golem',         description = 'Slow but tireless on the line.'                                     WHERE name = 'Golem';
UPDATE cards SET name = 'Veteran Machinist',      description = 'Survived a hundred shift changes.'                                  WHERE name = 'Mécanicien';
UPDATE cards SET name = 'Zeppelin Griffon',       description = 'Strikes from above the smokestacks.'                                WHERE name = 'Griffon';
UPDATE cards SET name = 'Coolant Elemental',      description = 'Radiates a cold that keeps the engines from melting down.'          WHERE name = 'Élémentaire';
UPDATE cards SET name = 'Arc-Forge Mage',         description = 'Channels raw industrial arcana into combat.'                        WHERE name = 'Mage';
UPDATE cards SET name = 'Excavator Ogre',         description = 'Crushes fortifications with mining claws.'                          WHERE name = 'Ogre';
UPDATE cards SET name = 'Smog Assassin',          description = 'Strikes from the factory haze.'                                     WHERE name = 'Assassin';
UPDATE cards SET name = 'Ancient Combine-Dragon', description = 'A living legend of fire, gears, and ruin.'                           WHERE name = 'Dragon';
UPDATE cards SET name = 'Phoenix Ironworks',      description = 'Rises reforged from its own slag.'                                  WHERE name = 'Phénix';
UPDATE cards SET name = 'Titan of the Foundry',   description = 'An immovable force of the factory floor.'                           WHERE name = 'Titan';

COMMIT;
