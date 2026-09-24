-- Equipment now really attaches to a single ally creature when played
-- (the engine forces a target pick for every equipment card and resolves
-- its effects against exactly that creature, regardless of the stored
-- target_selector). Update the test card's selector and description to
-- match - it used to read as a board-wide aura like a building.
UPDATE cards SET description = 'The equipped creature gains +1 attack while it wears this.'
WHERE name = 'Test Enchanted Blade';

UPDATE card_effects SET target_selector = 'target_ally'
WHERE card_id = (SELECT id FROM cards WHERE name = 'Test Enchanted Blade')
  AND effect_id = (SELECT id FROM effects WHERE name = 'buff_stat');
