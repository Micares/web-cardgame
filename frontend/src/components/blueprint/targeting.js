// Mirrors the backend's chosen-target selectors (models.TargetChosen*): a
// card needs the player to pick a single creature when played if any of its
// effects use one of these target_selector values.
const POOL_BY_SELECTOR = {
  target_any: "any",
  target_ally: "ally",
  target_enemy: "enemy",
};

// Returns "any" | "ally" | "enemy" if card needs a chosen target when
// played, or null if it plays without one.
export function cardTargetPool(card) {
  const effect = (card.effects || []).find((e) => POOL_BY_SELECTOR[e.target_selector]);
  return effect ? POOL_BY_SELECTOR[effect.target_selector] : null;
}

// Whether a creature owned by targetOwnerId is a legal target for pool, from
// meId's point of view.
export function isValidTarget(pool, targetOwnerId, meId) {
  if (pool === "ally") return targetOwnerId === meId;
  if (pool === "enemy") return targetOwnerId !== meId;
  return true; // "any"
}
