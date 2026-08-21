import { useEffect, useState } from "react";
import { ArrowLeft, FilePlus2, FolderOpen, X } from "lucide-react";
import { api } from "../api/client";
import Card from "../components/Card2D";
import ParallaxBackground from "../components/ParallaxBackground";

const CARD_TYPES = ["creature", "spell", "equipment", "building"];
const RARITIES = ["common", "uncommon", "rare", "legendary"];
const TRIGGERS = [
  "on_cast",
  "on_enter_play",
  "on_attack",
  "on_block",
  "on_death",
  "on_turn_start",
  "on_turn_end",
  "static",
];
const TARGET_SELECTORS = [
  "self",
  "opponent",
  "allies",
  "enemies",
  "all",
  "target_any",
  "target_ally",
  "target_enemy",
];

const EMPTY_FORM = {
  name: "",
  description: "",
  card_type: CARD_TYPES[0],
  rarity: RARITIES[0],
  attack: 0,
  defense: 0,
  mana_cost: 0,
};

const EMPTY_NEW_EFFECT = {
  effect_id: "",
  trigger: TRIGGERS[0],
  target_selector: TARGET_SELECTORS[0],
  order_index: 0,
  params: "{}",
};

// Baking a card to a texture and re-encoding it as a data URL (Card2D) costs
// real time on a 480x660 canvas - fine for occasional renders, but the form
// fields below feed the preview on every keystroke. Debouncing what actually
// reaches the preview means a fast typist triggers one bake per pause
// instead of one per character.
const PREVIEW_DEBOUNCE_MS = 200;

function useDebounced(value, delayMs) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

function toFormState(card) {
  return {
    name: card.name,
    description: card.description || "",
    card_type: card.card_type,
    rarity: card.rarity,
    attack: card.attack,
    defense: card.defense,
    mana_cost: card.mana_cost,
  };
}

// A field-labeled input, matching every other control on this form.
function Field({ label, className = "", children }) {
  return (
    <label className={`flex flex-col gap-1.5 text-xs font-medium text-white/70 ${className}`}>
      {label}
      {children}
    </label>
  );
}

const inputClass =
  "rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30";

export default function AdminPage({ token, onBack }) {
  const [cards, setCards] = useState([]);
  const [keywords, setKeywords] = useState([]);
  const [effects, setEffects] = useState([]);
  const [error, setError] = useState("");
  const [editingCard, setEditingCard] = useState(null); // null = building a brand-new card
  const [form, setForm] = useState(EMPTY_FORM);
  const [loadCardId, setLoadCardId] = useState("");
  const [saving, setSaving] = useState(false);
  const [mutatingAbility, setMutatingAbility] = useState(false);
  const [addKeywordId, setAddKeywordId] = useState("");
  const [newEffect, setNewEffect] = useState(EMPTY_NEW_EFFECT);
  const [editingEffectId, setEditingEffectId] = useState(null); // card_effect_id, or null when adding a new one

  useEffect(() => {
    refreshCards();
    api
      .listKeywords(token)
      .then((data) => setKeywords(data || []))
      .catch((err) => setError(err.message));
    api
      .listEffects(token)
      .then((data) => setEffects(data || []))
      .catch((err) => setError(err.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once on mount, token doesn't change
  }, []);

  function refreshCards() {
    return api
      .listCards(token)
      .then((data) => {
        setCards(data || []);
        return data || [];
      })
      .catch((err) => {
        setError(err.message);
        return [];
      });
  }

  // Refetches the catalog and, if the edited card is still loaded, replaces
  // it with its freshly reloaded copy so newly granted/removed keywords and
  // effects show up right away.
  async function refreshAndSyncEditingCard(cardId) {
    const data = await refreshCards();
    const updated = data.find((c) => c.id === cardId);
    if (updated) setEditingCard(updated);
  }

  function startNewCard() {
    setEditingCard(null);
    setForm(EMPTY_FORM);
    setLoadCardId("");
    setAddKeywordId("");
    setNewEffect(EMPTY_NEW_EFFECT);
    setEditingEffectId(null);
    setError("");
  }

  function handleLoadCard() {
    const card = cards.find((c) => c.id === Number(loadCardId));
    if (!card) return;
    setEditingCard(card);
    setForm(toFormState(card));
    setAddKeywordId("");
    setNewEffect(EMPTY_NEW_EFFECT);
    setEditingEffectId(null);
    setError("");
  }

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    const payload = {
      ...form,
      attack: Number(form.attack) || 0,
      defense: Number(form.defense) || 0,
      mana_cost: Number(form.mana_cost) || 0,
    };
    try {
      if (editingCard) {
        await api.updateCard(token, editingCard.id, payload);
        await refreshAndSyncEditingCard(editingCard.id);
      } else {
        const created = await api.createCard(token, payload);
        // Drop straight into edit mode on the new card so keywords/effects
        // can be attached right away.
        const data = await refreshCards();
        const synced = data.find((c) => c.id === created.id) || created;
        setEditingCard(synced);
        setForm(toFormState(synced));
        setLoadCardId(String(synced.id));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleAddKeyword() {
    if (!addKeywordId) return;
    setMutatingAbility(true);
    setError("");
    try {
      await api.addCardKeyword(token, editingCard.id, Number(addKeywordId));
      setAddKeywordId("");
      await refreshAndSyncEditingCard(editingCard.id);
    } catch (err) {
      setError(err.message);
    } finally {
      setMutatingAbility(false);
    }
  }

  async function handleRemoveKeyword(keywordId) {
    setMutatingAbility(true);
    setError("");
    try {
      await api.removeCardKeyword(token, editingCard.id, keywordId);
      await refreshAndSyncEditingCard(editingCard.id);
    } catch (err) {
      setError(err.message);
    } finally {
      setMutatingAbility(false);
    }
  }

  // Loads an already-granted effect instance into the form below so its
  // trigger/target/params/order can be edited, instead of only being able to
  // add new ones or remove it outright.
  function loadEffectForEdit(ce) {
    setEditingEffectId(ce.card_effect_id);
    setNewEffect({
      effect_id: String(ce.id),
      trigger: ce.trigger,
      target_selector: ce.target_selector,
      order_index: ce.order_index,
      params: ce.params ? JSON.stringify(ce.params) : "{}",
    });
    setError("");
  }

  function cancelEffectEdit() {
    setEditingEffectId(null);
    setNewEffect(EMPTY_NEW_EFFECT);
  }

  async function handleSaveEffect(e) {
    e.preventDefault();
    if (!newEffect.effect_id) return;
    let parsedParams;
    try {
      parsedParams = JSON.parse(newEffect.params || "{}");
    } catch {
      setError("Les paramètres de l'effet doivent être un JSON valide.");
      return;
    }
    setMutatingAbility(true);
    setError("");
    const payload = {
      effect_id: Number(newEffect.effect_id),
      trigger: newEffect.trigger,
      target_selector: newEffect.target_selector,
      order_index: Number(newEffect.order_index) || 0,
      params: parsedParams,
    };
    try {
      if (editingEffectId) {
        await api.updateCardEffect(token, editingCard.id, editingEffectId, payload);
      } else {
        await api.addCardEffect(token, editingCard.id, payload);
      }
      cancelEffectEdit();
      await refreshAndSyncEditingCard(editingCard.id);
    } catch (err) {
      setError(err.message);
    } finally {
      setMutatingAbility(false);
    }
  }

  async function handleRemoveEffect(cardEffectId) {
    setMutatingAbility(true);
    setError("");
    try {
      await api.removeCardEffect(token, editingCard.id, cardEffectId);
      if (editingEffectId === cardEffectId) cancelEffectEdit();
      await refreshAndSyncEditingCard(editingCard.id);
    } catch (err) {
      setError(err.message);
    } finally {
      setMutatingAbility(false);
    }
  }

  const grantedKeywordIds = new Set((editingCard?.keywords || []).map((k) => k.id));
  const availableKeywords = keywords.filter((k) => !grantedKeywordIds.has(k.id));

  // What the live preview renders - the form fields as typed, plus whatever
  // keywords/effects the loaded card already carries (those can only change
  // once the card exists, via the sections below).
  const debouncedForm = useDebounced(form, PREVIEW_DEBOUNCE_MS);
  const previewCard = {
    id: editingCard?.id ?? 0,
    name: debouncedForm.name || "Nouvelle carte",
    description: debouncedForm.description,
    card_type: debouncedForm.card_type,
    rarity: debouncedForm.rarity,
    attack: Number(debouncedForm.attack) || 0,
    defense: Number(debouncedForm.defense) || 0,
    mana_cost: Number(debouncedForm.mana_cost) || 0,
    keywords: editingCard?.keywords || [],
    effects: editingCard?.effects || [],
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-neutral-950 text-white">
      <ParallaxBackground opacity={0.45} tint="#7c8fff" parallaxStrength={0.3} />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,transparent_0%,rgba(10,10,14,0.55)_60%,rgba(8,6,5,0.92)_100%)]" />

      <header className="sticky top-0 z-20 border-b border-white/10 bg-neutral-950/70 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
          <button
            type="button"
            onClick={onBack}
            className="flex appearance-none items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm font-medium text-white/80 transition hover:border-indigo-400 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Retour
          </button>
          <h1 className="bg-gradient-to-r from-indigo-300 via-white to-indigo-300 bg-clip-text text-lg font-bold tracking-tight text-transparent">
            Administration des cartes
          </h1>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-4 py-8">
        {error && (
          <p className="mb-4 rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
            {error}
          </p>
        )}

        <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
          {/* Left: live preview of what's being built, and a way to load an
              existing card into the builder instead of starting from scratch. */}
          <div className="flex flex-col items-center gap-4 lg:sticky lg:top-24 lg:self-start">
            <Card card={previewCard} size="large" className="shadow-2xl shadow-black/60" />

            <div className="flex w-full flex-col gap-2 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
              <h3 className="text-xs font-semibold uppercase tracking-widest text-white/50">
                Charger une carte
              </h3>
              <select
                value={loadCardId}
                onChange={(e) => setLoadCardId(e.target.value)}
                className={inputClass}
              >
                <option value="">Choisir une carte…</option>
                {cards.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleLoadCard}
                disabled={!loadCardId}
                className="flex appearance-none items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm font-medium text-white/80 transition hover:border-indigo-400 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                <FolderOpen className="h-4 w-4" />
                Charger
              </button>
              <button
                type="button"
                onClick={startNewCard}
                className="flex appearance-none items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-white/60 transition hover:text-white"
              >
                <FilePlus2 className="h-4 w-4" />
                Nouvelle carte
              </button>
            </div>
          </div>

          {/* Right: every parameter for the card currently loaded/being built. */}
          <form
            onSubmit={handleSubmit}
            className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-6"
          >
            <h3 className="text-base font-semibold text-white">
              {editingCard ? `Modifier « ${editingCard.name} »` : "Nouvelle carte"}
            </h3>

            <Field label="Nom">
              <input
                value={form.name}
                onChange={(e) => updateField("name", e.target.value)}
                required
                className={inputClass}
              />
            </Field>

            <Field label="Description">
              <textarea
                value={form.description}
                onChange={(e) => updateField("description", e.target.value)}
                rows={2}
                className={`resize-none ${inputClass}`}
              />
            </Field>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Field label="Type">
                <select
                  value={form.card_type}
                  onChange={(e) => updateField("card_type", e.target.value)}
                  className={inputClass}
                >
                  {CARD_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Rareté">
                <select
                  value={form.rarity}
                  onChange={(e) => updateField("rarity", e.target.value)}
                  className={inputClass}
                >
                  {RARITIES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Coût en mana">
                <input
                  type="number"
                  min="0"
                  value={form.mana_cost}
                  onChange={(e) => updateField("mana_cost", e.target.value)}
                  className={inputClass}
                />
              </Field>

              <Field label="Attaque">
                <input
                  type="number"
                  min="0"
                  value={form.attack}
                  onChange={(e) => updateField("attack", e.target.value)}
                  className={inputClass}
                />
              </Field>

              <Field label="Défense">
                <input
                  type="number"
                  min="0"
                  value={form.defense}
                  onChange={(e) => updateField("defense", e.target.value)}
                  className={inputClass}
                />
              </Field>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="appearance-none rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {editingCard ? "Enregistrer" : "Créer"}
              </button>
            </div>

            {!editingCard && (
              <p className="text-center text-xs text-white/40">
                Créez d'abord la carte pour lui ajouter des mots-clés ou des effets.
              </p>
            )}

            {editingCard && (
              <>
                <div className="border-t border-white/10 pt-4">
                  <h4 className="mb-2 text-xs font-semibold uppercase tracking-widest text-white/50">
                    Mots-clés
                  </h4>
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    {(editingCard.keywords || []).length === 0 && (
                      <p className="text-xs text-white/40">Aucun mot-clé.</p>
                    )}
                    {(editingCard.keywords || []).map((k) => (
                      <span
                        key={k.id}
                        title={k.description}
                        className="flex items-center gap-1 rounded-full border border-indigo-400/30 bg-indigo-500/10 py-1 pl-2.5 pr-1.5 text-xs text-indigo-100"
                      >
                        {k.name}
                        <button
                          type="button"
                          disabled={mutatingAbility}
                          onClick={() => handleRemoveKeyword(k.id)}
                          className="flex h-4 w-4 appearance-none items-center justify-center rounded-full text-indigo-200/70 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <select
                      value={addKeywordId}
                      onChange={(e) => setAddKeywordId(e.target.value)}
                      className="flex-1 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30"
                    >
                      <option value="">Choisir un mot-clé…</option>
                      {availableKeywords.map((k) => (
                        <option key={k.id} value={k.id}>
                          {k.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!addKeywordId || mutatingAbility}
                      onClick={handleAddKeyword}
                      className="appearance-none rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/80 transition hover:border-indigo-400 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Ajouter
                    </button>
                  </div>
                </div>

                <div className="border-t border-white/10 pt-4">
                  <h4 className="mb-2 text-xs font-semibold uppercase tracking-widest text-white/50">
                    Effets
                  </h4>
                  <ul className="mb-3 flex flex-col gap-1.5">
                    {(editingCard.effects || []).length === 0 && (
                      <p className="text-xs text-white/40">Aucun effet.</p>
                    )}
                    {(editingCard.effects || []).map((ce) => (
                      <li
                        key={ce.card_effect_id}
                        className={`flex items-start justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition ${
                          editingEffectId === ce.card_effect_id
                            ? "border-indigo-400/60 bg-indigo-500/10"
                            : "border-white/10 bg-white/5"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => loadEffectForEdit(ce)}
                          className="min-w-0 flex-1 appearance-none text-left transition hover:opacity-80"
                        >
                          <span className="block truncate text-white/80">
                            <span className="font-medium text-white">{ce.name}</span> · {ce.trigger} →{" "}
                            {ce.target_selector} · ordre {ce.order_index}
                          </span>
                          <span className="block truncate font-mono text-[0.65rem] text-white/40">
                            {JSON.stringify(ce.params ?? {})}
                          </span>
                        </button>
                        <button
                          type="button"
                          aria-label="Retirer l'effet"
                          disabled={mutatingAbility}
                          onClick={() => handleRemoveEffect(ce.card_effect_id)}
                          className="flex h-5 w-5 flex-shrink-0 appearance-none items-center justify-center rounded-full text-red-400/70 transition hover:bg-red-500/10 hover:text-red-400 disabled:cursor-not-allowed"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>

                  <div className="flex flex-col gap-2 rounded-lg border border-white/10 bg-white/5 p-3">
                    <div className="flex items-center justify-between">
                      <h5 className="text-[0.65rem] font-semibold uppercase tracking-widest text-white/40">
                        {editingEffectId ? "Modifier l'effet" : "Ajouter un effet"}
                      </h5>
                      {editingEffectId && (
                        <button
                          type="button"
                          onClick={cancelEffectEdit}
                          className="text-[0.65rem] font-medium text-white/50 transition hover:text-white"
                        >
                          Annuler
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={newEffect.effect_id}
                        onChange={(e) => setNewEffect((p) => ({ ...p, effect_id: e.target.value }))}
                        className="col-span-2 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-white outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30"
                      >
                        <option value="">Choisir un effet…</option>
                        {effects.map((eff) => (
                          <option key={eff.id} value={eff.id}>
                            {eff.name}
                          </option>
                        ))}
                      </select>

                      <select
                        value={newEffect.trigger}
                        onChange={(e) => setNewEffect((p) => ({ ...p, trigger: e.target.value }))}
                        className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-white outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30"
                      >
                        {TRIGGERS.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>

                      <select
                        value={newEffect.target_selector}
                        onChange={(e) =>
                          setNewEffect((p) => ({ ...p, target_selector: e.target.value }))
                        }
                        className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-white outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30"
                      >
                        {TARGET_SELECTORS.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>

                      <input
                        type="number"
                        placeholder="Ordre"
                        value={newEffect.order_index}
                        onChange={(e) => setNewEffect((p) => ({ ...p, order_index: e.target.value }))}
                        className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-white outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30"
                      />

                      <input
                        placeholder='Paramètres JSON, ex: {"amount":3}'
                        value={newEffect.params}
                        onChange={(e) => setNewEffect((p) => ({ ...p, params: e.target.value }))}
                        className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 font-mono text-xs text-white outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={!newEffect.effect_id || mutatingAbility}
                      onClick={handleSaveEffect}
                      className="appearance-none self-end rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/80 transition hover:border-indigo-400 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {editingEffectId ? "Mettre à jour" : "Ajouter l'effet"}
                    </button>
                  </div>
                </div>
              </>
            )}
          </form>
        </div>
      </main>
    </div>
  );
}
