UPDATE card_effects SET target_selector = 'enemies'
WHERE card_id = (SELECT id FROM cards WHERE name = 'Test Recall')
  AND effect_id = (SELECT id FROM effects WHERE name = 'return_to_hand');

UPDATE card_effects SET target_selector = 'enemies'
WHERE card_id = (SELECT id FROM cards WHERE name = 'Test Polymorph')
  AND effect_id = (SELECT id FROM effects WHERE name = 'transform');

UPDATE card_effects SET target_selector = 'enemies'
WHERE card_id = (SELECT id FROM cards WHERE name = 'Test Mind Control')
  AND effect_id = (SELECT id FROM effects WHERE name = 'steal_control');

UPDATE card_effects SET target_selector = 'enemies'
WHERE card_id = (SELECT id FROM cards WHERE name = 'Test Silence')
  AND effect_id = (SELECT id FROM effects WHERE name = 'silence');

UPDATE card_effects SET target_selector = 'enemies'
WHERE card_id = (SELECT id FROM cards WHERE name = 'Test Petrify')
  AND effect_id = (SELECT id FROM effects WHERE name = 'set_stat');

UPDATE card_effects SET target_selector = 'allies'
WHERE card_id = (SELECT id FROM cards WHERE name = 'Test Mirror Image')
  AND effect_id = (SELECT id FROM effects WHERE name = 'copy_card');
