import { useEffect, useRef, useState } from "react";
import { FilePlus2, FolderOpen, ImageUp, Megaphone, Music, Send, X } from "lucide-react";
import { api } from "../../api/client";
import Card from "../../components/shared/Card2D";
import ParallaxBackground from "../../components/shared/ParallaxBackground";
import FloatingHeader from "../../components/lobby/FloatingHeader";

const TABS = [
  { id: "cards", label: "Cartes" },
  { id: "announcements", label: "Annonces" },
  // Not an in-page tab: opens the deck builder on the bot's decks.
  { id: "bot-decks", label: "Decks de l'Automate" },
];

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
  params: {},
};

const STAT_OPTIONS = ["attack", "defense"];
const FALLBACK_KEYWORDS = ["guard", "charge", "windfury", "stealth", "poisonous", "frozen", "rage"];

const EFFECT_PARAM_FIELDS = {
  deal_damage: [{ key: "amount", label: "Dégâts", type: "number", default: 0 }],
  destroy: [],
  heal: [{ key: "amount", label: "Points de vie restaurés", type: "number", default: 0 }],
  draw_card: [{ key: "count", label: "Nombre de cartes", type: "number", default: 1 }],
  gain_mana: [{ key: "amount", label: "Mana gagné", type: "number", default: 0 }],
  discard: [{ key: "count", label: "Nombre de cartes", type: "number", default: 1 }],
  mill: [{ key: "count", label: "Nombre de cartes", type: "number", default: 1 }],
  buff_stat: [
    { key: "stat", label: "Statistique", type: "select", options: STAT_OPTIONS, default: "attack" },
    { key: "amount", label: "Bonus", type: "number", default: 0 },
    { key: "duration", label: "Durée (tours)", type: "number", default: 1 },
  ],
  set_stat: [
    { key: "stat", label: "Statistique", type: "select", options: STAT_OPTIONS, default: "attack" },
    { key: "value", label: "Valeur", type: "number", default: 0 },
  ],
  summon: [
    { key: "count", label: "Nombre", type: "number", default: 1 },
    { key: "card_ref", label: "Carte à invoquer", type: "card", default: undefined },
  ],
  return_to_hand: [],
  transform: [{ key: "card_ref", label: "Se transforme en", type: "card", default: null }],
  grant_keyword: [
    { key: "keyword", label: "Mot-clé", type: "keyword", default: "" },
    { key: "duration", label: "Durée (tours)", type: "number", default: 1 },
  ],
  prevent_damage: [
    { key: "amount", label: "Points de bouclier", type: "number", default: 0 },
  ],
  silence: [],
  deal_damage_to_player: [{ key: "amount", label: "Dégâts", type: "number", default: 0 }],
  steal_control: [],
  copy_card: [],
};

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

// Admin-only banner message form + history, posted to /announcements and
// shown to every player via AnnouncementBanner.
function AnnouncementsPanel({ token }) {
  const [announcements, setAnnouncements] = useState([]);
  const [content, setContent] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [retractingId, setRetractingId] = useState(null);

  useEffect(() => {
    api
      .listAnnouncements(token)
      .then((data) => setAnnouncements(data || []))
      .catch((err) => setError(err.message));
  }, [token]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!content.trim()) return;
    setSending(true);
    setError("");
    try {
      const data = await api.createAnnouncement(token, content.trim());
      setAnnouncements(data || []);
      setContent("");
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  async function handleRetract(id) {
    setRetractingId(id);
    setError("");
    try {
      const data = await api.deactivateAnnouncement(token, id);
      setAnnouncements(data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setRetractingId(null);
    }
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      {error && (
        <p className="rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
          {error}
        </p>
      )}

      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-6"
      >
        <h3 className="flex items-center gap-2 text-base font-semibold text-white">
          <Megaphone className="h-4 w-4 text-indigo-300" />
          Nouvelle annonce
        </h3>
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          rows={3}
          maxLength={2000}
          placeholder="Maintenance prévue ce soir à 22h, nouvelle mise à jour disponible, etc."
          className="resize-none rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30"
        />
        <button
          type="submit"
          disabled={!content.trim() || sending}
          className="flex appearance-none items-center justify-center gap-1.5 self-end rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
          {sending ? "Envoi…" : "Publier"}
        </button>
      </form>

      <div className="flex flex-col gap-2 rounded-2xl border border-white/10 bg-white/[0.04] p-6">
        <h3 className="mb-1 text-xs font-semibold uppercase tracking-widest text-white/50">
          Historique
        </h3>
        {announcements.length === 0 && <p className="text-sm text-white/40">Aucune annonce.</p>}
        {announcements.map((a) => (
          <div
            key={a.id}
            className={`flex items-start justify-between gap-3 rounded-lg border px-3 py-2 ${
              a.active ? "border-indigo-400/40 bg-indigo-500/10" : "border-white/10 bg-white/5"
            }`}
          >
            <div className="flex flex-col gap-0.5">
              <p className="text-sm text-white/90">{a.content}</p>
              <p className="text-[0.65rem] text-white/40">
                {a.author_username} · {new Date(a.created_at).toLocaleString()}
                {a.active && <span className="ml-1.5 font-medium text-indigo-300">· affichée</span>}
              </p>
            </div>
            {a.active && (
              <button
                type="button"
                onClick={() => handleRetract(a.id)}
                disabled={retractingId === a.id}
                className="flex-shrink-0 appearance-none rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[0.65rem] font-medium text-white/70 transition hover:border-red-400 hover:text-red-300 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {retractingId === a.id ? "…" : "Retirer"}
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function AdminPage({ token, onBack, user, onLogout, onUpdateUser, onOpenBotDecks, initialTab = "cards" }) {
  const [tab, setTab] = useState(initialTab);
  const [cards, setCards] = useState([]);
  const [keywords, setKeywords] = useState([]);
  const [effects, setEffects] = useState([]);
  const [error, setError] = useState("");
  const [editingCard, setEditingCard] = useState(null); // null = building a brand-new card
  const [form, setForm] = useState(EMPTY_FORM);
  const [loadCardId, setLoadCardId] = useState("");
  const [saving, setSaving] = useState(false);

  // Local state for the card being built, which may differ from the saved card in the DB (editingCard) until the user hits "save".
  const [localKeywords, setLocalKeywords] = useState([]);
  const [localEffects, setLocalEffects] = useState([]);
  const [pendingIllustrationFile, setPendingIllustrationFile] = useState(null);
  const [pendingIllustrationUrl, setPendingIllustrationUrl] = useState(null);
  const [pendingSoundFile, setPendingSoundFile] = useState(null);
  const [addKeywordId, setAddKeywordId] = useState("");
  const [newEffect, setNewEffect] = useState(EMPTY_NEW_EFFECT);
  const [editingEffectId, setEditingEffectId] = useState(null); // card_effect_id, or null when adding a new one
  const nextLocalEffectId = useRef(-1); // negative ids mark not-yet-saved effect instances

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

  useEffect(() => {
    return () => {
      if (pendingIllustrationUrl) URL.revokeObjectURL(pendingIllustrationUrl);
    };
  }, [pendingIllustrationUrl]);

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

  function loadCardIntoBuilder(card) {
    setEditingCard(card);
    setForm(toFormState(card));
    setLocalKeywords(card.keywords || []);
    setLocalEffects((card.effects || []).map((ce) => ({ ...ce })));
    setPendingIllustrationFile(null);
    setPendingIllustrationUrl(null);
    setPendingSoundFile(null);
    setLoadCardId(String(card.id));
    setAddKeywordId("");
    setNewEffect(EMPTY_NEW_EFFECT);
    setEditingEffectId(null);
  }

  function startNewCard() {
    setEditingCard(null);
    setForm(EMPTY_FORM);
    setLocalKeywords([]);
    setLocalEffects([]);
    setPendingIllustrationFile(null);
    setPendingIllustrationUrl(null);
    setPendingSoundFile(null);
    setLoadCardId("");
    setAddKeywordId("");
    setNewEffect(EMPTY_NEW_EFFECT);
    setEditingEffectId(null);
    setError("");
  }

  function handleLoadCard() {
    const card = cards.find((c) => c.id === Number(loadCardId));
    if (!card) return;
    loadCardIntoBuilder(card);
    setError("");
  }

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function stageIllustration(e) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-picking the same file later
    if (!file) return;
    setPendingIllustrationFile(file);
    setPendingIllustrationUrl(URL.createObjectURL(file));
  }

  function stageSound(e) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-picking the same file later
    if (!file) return;
    setPendingSoundFile(file);
  }

  function stageAddKeyword() {
    if (!addKeywordId) return;
    const keyword = keywords.find((k) => k.id === Number(addKeywordId));
    if (!keyword) return;
    setLocalKeywords((prev) => [...prev, keyword]);
    setAddKeywordId("");
  }

  function stageRemoveKeyword(keywordId) {
    setLocalKeywords((prev) => prev.filter((k) => k.id !== keywordId));
  }
  function loadEffectForEdit(ce) {
    setEditingEffectId(ce.card_effect_id);
    setNewEffect({
      effect_id: String(ce.id),
      trigger: ce.trigger,
      target_selector: ce.target_selector,
      order_index: ce.order_index,
      params: ce.params ?? {},
    });
    setError("");
  }

  function cancelEffectEdit() {
    setEditingEffectId(null);
    setNewEffect(EMPTY_NEW_EFFECT);
  }

  function selectEffect(effectIdStr) {
    const catalogEffect = effects.find((eff) => String(eff.id) === effectIdStr);
    const fields = EFFECT_PARAM_FIELDS[catalogEffect?.name] ?? [];
    const defaults = {};
    fields.forEach((f) => {
      if (f.default !== undefined) defaults[f.key] = f.default;
    });
    setNewEffect((p) => ({ ...p, effect_id: effectIdStr, params: defaults }));
  }

  function updateEffectParam(key, value) {
    setNewEffect((p) => {
      const params = { ...p.params };
      if (value === undefined) delete params[key];
      else params[key] = value;
      return { ...p, params };
    });
  }

  function stageSaveEffect(e) {
    e.preventDefault();
    if (!newEffect.effect_id) return;
    setError("");
    const catalogEffect = effects.find((eff) => eff.id === Number(newEffect.effect_id));
    const entry = {
      card_effect_id: editingEffectId ?? nextLocalEffectId.current--,
      id: Number(newEffect.effect_id),
      name: catalogEffect?.name ?? "",
      description: catalogEffect?.description ?? "",
      trigger: newEffect.trigger,
      target_selector: newEffect.target_selector,
      order_index: Number(newEffect.order_index) || 0,
      params: newEffect.params ?? {},
    };
    setLocalEffects((prev) => {
      const idx = prev.findIndex((eff) => eff.card_effect_id === entry.card_effect_id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = entry;
        return next;
      }
      return [...prev, entry];
    });
    cancelEffectEdit();
  }

  function stageRemoveEffect(cardEffectId) {
    setLocalEffects((prev) => prev.filter((eff) => eff.card_effect_id !== cardEffectId));
    if (editingEffectId === cardEffectId) cancelEffectEdit();
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload = {
        ...form,
        attack: Number(form.attack) || 0,
        defense: Number(form.defense) || 0,
        mana_cost: Number(form.mana_cost) || 0,
      };
      const card = editingCard
        ? await api.updateCard(token, editingCard.id, payload)
        : await api.createCard(token, payload);
      const cardId = card.id;

      if (pendingIllustrationFile) {
        await api.uploadCardIllustration(token, cardId, pendingIllustrationFile);
      }
      if (pendingSoundFile) {
        await api.uploadCardSound(token, cardId, pendingSoundFile);
      }

      const originalKeywordIds = new Set((editingCard?.keywords || []).map((k) => k.id));
      const localKeywordIds = new Set(localKeywords.map((k) => k.id));
      for (const k of localKeywords) {
        if (!originalKeywordIds.has(k.id)) await api.addCardKeyword(token, cardId, k.id);
      }
      for (const k of editingCard?.keywords || []) {
        if (!localKeywordIds.has(k.id)) await api.removeCardKeyword(token, cardId, k.id);
      }

      const localEffectIds = new Set(localEffects.map((eff) => eff.card_effect_id));
      for (const eff of localEffects) {
        const effectPayload = {
          effect_id: eff.id,
          trigger: eff.trigger,
          target_selector: eff.target_selector,
          order_index: eff.order_index,
          params: eff.params,
        };
        if (eff.card_effect_id < 0) {
          await api.addCardEffect(token, cardId, effectPayload);
        } else {
          await api.updateCardEffect(token, cardId, eff.card_effect_id, effectPayload);
        }
      }
      for (const orig of editingCard?.effects || []) {
        if (!localEffectIds.has(orig.card_effect_id)) {
          await api.removeCardEffect(token, cardId, orig.card_effect_id);
        }
      }

      const data = await refreshCards();
      const synced = data.find((c) => c.id === cardId);
      if (synced) loadCardIntoBuilder(synced);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const grantedKeywordIds = new Set(localKeywords.map((k) => k.id));
  const availableKeywords = keywords.filter((k) => !grantedKeywordIds.has(k.id));

  const selectedCatalogEffect = effects.find((eff) => String(eff.id) === newEffect.effect_id);
  const effectParamFields = EFFECT_PARAM_FIELDS[selectedCatalogEffect?.name] ?? [];

  // What the live preview renders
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
    keywords: localKeywords,
    effects: localEffects,
    illustration_url: pendingIllustrationUrl || editingCard?.illustration_url,
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-neutral-950 text-white">
      <ParallaxBackground opacity={0.45} tint="#7c8fff" parallaxStrength={0.3} />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,transparent_0%,rgba(10,10,14,0.55)_60%,rgba(8,6,5,0.92)_100%)]" />

      <FloatingHeader
        title="Administration"
        onBack={onBack}
        user={user}
        token={token}
        onLogout={onLogout}
        onUpdateUser={onUpdateUser}
      />

      <main className="relative z-10 mx-auto max-w-6xl px-4 pb-8 pt-24">
        <div className="mb-6 flex justify-center gap-2">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => (t.id === "bot-decks" ? onOpenBotDecks() : setTab(t.id))}
              className={`appearance-none rounded-full border px-4 py-1.5 text-sm font-medium transition ${
                tab === t.id
                  ? "border-indigo-400 bg-indigo-500/20 text-white"
                  : "border-white/10 bg-white/5 text-white/60 hover:border-white/20 hover:text-white"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === "announcements" ? (
          <AnnouncementsPanel token={token} />
        ) : (
          <>
        {error && (
          <p className="mb-4 rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
            {error}
          </p>
        )}

        <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
          {/* Left: card preview, illustration upload, and card load/new controls. */}
          <div className="flex flex-col items-center gap-4 lg:sticky lg:top-24 lg:self-start">
            <Card card={previewCard} size="large" className="shadow-2xl shadow-black/60" />

            <div className="flex w-full flex-col gap-2 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
              <h3 className="text-xs font-semibold uppercase tracking-widest text-white/50">
                Illustration
              </h3>
              <label
                className={`flex appearance-none items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium transition ${
                  saving
                    ? "cursor-not-allowed border-white/10 bg-white/5 text-white/30"
                    : "cursor-pointer border-white/10 bg-white/5 text-white/80 hover:border-indigo-400 hover:text-white"
                }`}
              >
                <ImageUp className="h-4 w-4" />
                Choisir une image
                <input
                  type="file"
                  accept="image/*"
                  disabled={saving}
                  onChange={stageIllustration}
                  className="hidden"
                />
              </label>
              {pendingIllustrationFile && (
                <p className="truncate text-center text-[0.65rem] text-white/40">
                  {pendingIllustrationFile.name} - envoyée à l'enregistrement
                </p>
              )}
            </div>

            <div className="flex w-full flex-col gap-2 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
              <h3 className="text-xs font-semibold uppercase tracking-widest text-white/50">
                Son d'invocation
              </h3>
              <label
                className={`flex appearance-none items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium transition ${
                  saving
                    ? "cursor-not-allowed border-white/10 bg-white/5 text-white/30"
                    : "cursor-pointer border-white/10 bg-white/5 text-white/80 hover:border-indigo-400 hover:text-white"
                }`}
              >
                <Music className="h-4 w-4" />
                Choisir un son
                <input
                  type="file"
                  accept="audio/*"
                  disabled={saving}
                  onChange={stageSound}
                  className="hidden"
                />
              </label>
              {pendingSoundFile ? (
                <p className="truncate text-center text-[0.65rem] text-white/40">
                  {pendingSoundFile.name} - envoyé à l'enregistrement
                </p>
              ) : editingCard?.sound_url ? (
                <p className="truncate text-center text-[0.65rem] text-white/40">Son personnalisé enregistré</p>
              ) : (
                <p className="truncate text-center text-[0.65rem] text-white/30">
                  Son d'invocation par défaut
                </p>
              )}
            </div>

            <div className="flex w-full flex-col gap-2 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
              <h3 className="text-xs font-semibold uppercase tracking-widest text-white/50">
                Charger une carte
              </h3>
              <select
                value={loadCardId}
                onChange={(e) => setLoadCardId(e.target.value)}
                disabled={saving}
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
                disabled={!loadCardId || saving}
                className="flex appearance-none items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm font-medium text-white/80 transition hover:border-indigo-400 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                <FolderOpen className="h-4 w-4" />
                Charger
              </button>
              <button
                type="button"
                onClick={startNewCard}
                disabled={saving}
                className="flex appearance-none items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-white/60 transition hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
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

            <div className="border-t border-white/10 pt-4">
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-widest text-white/50">
                Mots-clés
              </h4>
              <div className="mb-2 flex flex-wrap gap-1.5">
                {localKeywords.length === 0 && <p className="text-xs text-white/40">Aucun mot-clé.</p>}
                {localKeywords.map((k) => (
                  <span
                    key={k.id}
                    title={k.description}
                    className="flex items-center gap-1 rounded-full border border-indigo-400/30 bg-indigo-500/10 py-1 pl-2.5 pr-1.5 text-xs text-indigo-100"
                  >
                    {k.name}
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => stageRemoveKeyword(k.id)}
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
                  disabled={saving}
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
                  disabled={!addKeywordId || saving}
                  onClick={stageAddKeyword}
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
                {localEffects.length === 0 && <p className="text-xs text-white/40">Aucun effet.</p>}
                {localEffects.map((ce) => (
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
                        {ce.card_effect_id < 0 && <span className="text-white/40"> · non enregistré</span>}
                      </span>
                      <span className="block truncate font-mono text-[0.65rem] text-white/40">
                        {JSON.stringify(ce.params ?? {})}
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label="Retirer l'effet"
                      disabled={saving}
                      onClick={() => stageRemoveEffect(ce.card_effect_id)}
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
                    onChange={(e) => selectEffect(e.target.value)}
                    className="col-span-2 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-white outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30"
                  >
                    <option value="">Choisir un effet…</option>
                    {effects.map((eff) => (
                      <option key={eff.id} value={eff.id}>
                        {eff.name}
                      </option>
                    ))}
                  </select>

                  {selectedCatalogEffect?.description && (
                    <p className="col-span-2 -mt-1 text-[0.65rem] text-white/40">
                      {selectedCatalogEffect.description}
                    </p>
                  )}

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
                    onChange={(e) => setNewEffect((p) => ({ ...p, target_selector: e.target.value }))}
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
                    className="col-span-2 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-white outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30"
                  />
                </div>

                {newEffect.effect_id && (
                  <div className="flex flex-col gap-2 border-t border-white/10 pt-2">
                    <h6 className="text-[0.65rem] font-semibold uppercase tracking-widest text-white/40">
                      Paramètres
                    </h6>
                    {effectParamFields.length === 0 && (
                      <p className="text-xs text-white/40">Cet effet n'a pas de paramètre.</p>
                    )}
                    <div className="grid grid-cols-2 gap-2">
                      {effectParamFields.map((field) => (
                        <Field key={field.key} label={field.label}>
                          {field.type === "select" && (
                            <select
                              value={newEffect.params?.[field.key] ?? field.default ?? ""}
                              onChange={(e) => updateEffectParam(field.key, e.target.value)}
                              className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-white outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30"
                            >
                              {field.options.map((o) => (
                                <option key={o} value={o}>
                                  {o}
                                </option>
                              ))}
                            </select>
                          )}

                          {field.type === "keyword" && (
                            <select
                              value={newEffect.params?.[field.key] ?? ""}
                              onChange={(e) => updateEffectParam(field.key, e.target.value)}
                              className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-white outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30"
                            >
                              <option value="">Choisir un mot-clé…</option>
                              {(keywords.length > 0 ? keywords.map((k) => k.name) : FALLBACK_KEYWORDS).map((name) => (
                                <option key={name} value={name}>
                                  {name}
                                </option>
                              ))}
                            </select>
                          )}

                          {field.type === "card" && (
                            <select
                              value={newEffect.params?.[field.key] ?? ""}
                              onChange={(e) =>
                                updateEffectParam(field.key, e.target.value ? Number(e.target.value) : undefined)
                              }
                              className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-white outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30"
                            >
                              <option value="">Choisir une carte…</option>
                              {cards.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name}
                                </option>
                              ))}
                            </select>
                          )}

                          {field.type === "number" && (
                            <input
                              type="number"
                              placeholder={field.allowEmpty ? field.emptyPlaceholder : undefined}
                              value={newEffect.params?.[field.key] ?? ""}
                              onChange={(e) => {
                                const raw = e.target.value;
                                if (raw === "") {
                                  updateEffectParam(field.key, field.allowEmpty ? undefined : field.default ?? 0);
                                } else {
                                  updateEffectParam(field.key, Number(raw));
                                }
                              }}
                              className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-white outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30"
                            />
                          )}
                        </Field>
                      ))}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  disabled={!newEffect.effect_id || saving}
                  onClick={stageSaveEffect}
                  className="appearance-none self-end rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/80 transition hover:border-indigo-400 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {editingEffectId ? "Mettre à jour" : "Ajouter l'effet"}
                </button>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="appearance-none rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? "Enregistrement…" : editingCard ? "Enregistrer" : "Créer"}
              </button>
            </div>
          </form>
        </div>
          </>
        )}
      </main>
    </div>
  );
}
