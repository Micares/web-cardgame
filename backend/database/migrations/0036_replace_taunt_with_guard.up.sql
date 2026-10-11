-- Taunt never matched how this engine resolves combat (attackers don't pick
-- targets, the defender assigns blockers), so it becomes "guard": the
-- creature can't attack and automatically blocks an attacker left unblocked.
UPDATE keywords
SET name = 'guard',
    description = 'Ne peut pas attaquer. Bloque automatiquement un attaquant ennemi laissé sans bloqueur.'
WHERE name = 'taunt';

-- Any grant_keyword effect (including admin-made ones) granting taunt now grants guard.
UPDATE card_effects
SET params = jsonb_set(params, '{keyword}', '"guard"')
WHERE params->>'keyword' = 'taunt';

UPDATE cards SET description = 'Ne peut pas attaquer. Bloque automatiquement un attaquant ennemi laissé sans bloqueur.'
WHERE name = 'Gardien';

-- Guard is a drawback for its owner, so the rune now pins down an enemy instead.
UPDATE cards SET description = 'La créature ennemie ciblée ne peut plus attaquer et doit bloquer pendant 2 tours.'
WHERE name = 'Rune de protection';
UPDATE card_effects SET target_selector = 'target_enemy'
WHERE card_id = (SELECT id FROM cards WHERE name = 'Rune de protection')
  AND effect_id = (SELECT id FROM effects WHERE name = 'grant_keyword');

-- Granting guard to all allies would stop every attack, so the camp buffs defense instead.
UPDATE cards SET description = 'Vos créatures gagnent +2 défense tant que ce bâtiment est en jeu.'
WHERE name = 'Camp retranché';
UPDATE card_effects
SET effect_id = (SELECT id FROM effects WHERE name = 'buff_stat'),
    params = jsonb_build_object('stat', 'defense', 'amount', 2)
WHERE card_id = (SELECT id FROM cards WHERE name = 'Camp retranché');
