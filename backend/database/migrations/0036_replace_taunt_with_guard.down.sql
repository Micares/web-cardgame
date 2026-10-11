UPDATE card_effects
SET effect_id = (SELECT id FROM effects WHERE name = 'grant_keyword'),
    params = jsonb_build_object('keyword', 'taunt')
WHERE card_id = (SELECT id FROM cards WHERE name = 'Camp retranché');
UPDATE cards SET description = 'Vos créatures doivent être attaquées en priorité tant que ce bâtiment est en jeu.'
WHERE name = 'Camp retranché';

UPDATE card_effects SET target_selector = 'allies'
WHERE card_id = (SELECT id FROM cards WHERE name = 'Rune de protection')
  AND effect_id = (SELECT id FROM effects WHERE name = 'grant_keyword');
UPDATE cards SET description = 'Vos créatures doivent être attaquées en priorité pendant 2 tours.'
WHERE name = 'Rune de protection';

UPDATE cards SET description = 'Doit être attaqué en priorité par les créatures ennemies.'
WHERE name = 'Gardien';

UPDATE card_effects
SET params = jsonb_set(params, '{keyword}', '"taunt"')
WHERE params->>'keyword' = 'guard';

UPDATE keywords
SET name = 'taunt',
    description = 'L''adversaire doit cibler cette créature en priorité en combat'
WHERE name = 'guard';
