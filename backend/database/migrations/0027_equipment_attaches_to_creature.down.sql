UPDATE cards SET description = 'Allied creatures gain +1 attack while this is in play.'
WHERE name = 'Test Enchanted Blade';

UPDATE card_effects SET target_selector = 'allies'
WHERE card_id = (SELECT id FROM cards WHERE name = 'Test Enchanted Blade')
  AND effect_id = (SELECT id FROM effects WHERE name = 'buff_stat');
