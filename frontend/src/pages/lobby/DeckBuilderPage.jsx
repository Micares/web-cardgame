import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { api } from "../../api/client";
import Card from "../../components/shared/Card2D";
import ParallaxBackground from "../../components/shared/ParallaxBackground";
import FloatingHeader from "../../components/lobby/FloatingHeader";
import { CARD_H } from "../../components/blueprint/layout";

const DECK_TYPE_MAX_SIZE = { duel: 40, assembly: 60 };
const DECK_TYPE_LABELS = { duel: "Duel", assembly: "Assembly" };
const MAX_COPIES_PER_CARD = 4;
const PREVIEW_DELAY_MS = 400;
const PAGE_SIZE = 12;
const CARD_PREVIEW_WIDTH = 160;
const PREVIEW_CARD_WIDTH = 320; // Card2D "large"
const SORT_OPTIONS = [
  { value: "name", label: "Nom" },
  { value: "mana_cost", label: "Coût en mana" },
  { value: "attack", label: "Attaque" },
  { value: "defense", label: "Défense" },
  { value: "card_type", label: "Type" },
  { value: "rarity", label: "Rareté" },
];
// How the "Mon deck" list is ordered. Choice order lives only in this page's
// state: the API doesn't store it, so a loaded deck starts in the order it came back in.
const DECK_SORT_OPTIONS = [
  { value: "added", label: "Ordre d'ajout" },
  { value: "name", label: "A → Z" },
];
const RARITY_ORDER = { common: 0, uncommon: 1, rare: 2, legendary: 3 };
const CARD_TYPES = ["creature", "spell", "equipment", "building"];

// Deck list row colors per card type, matching each type's card
const TYPE_ROW_STYLES = {
  creature: "border-l-gray-400 bg-gray-400/10",
  spell: "border-l-purple-500 bg-purple-500/10",
  equipment: "border-l-amber-500 bg-amber-500/10",
  building: "border-l-teal-500 bg-teal-500/10",
};
const RARITIES = ["common", "uncommon", "rare", "legendary"];
const CARD_TYPE_LABELS = {
  creature: "Créature",
  spell: "Sort",
  equipment: "Équipement",
  building: "Bâtiment",
};
const RARITY_LABELS = {
  common: "Commune",
  uncommon: "Peu commune",
  rare: "Rare",
  legendary: "Légendaire",
};

// Where decks are loaded from and saved to: the player's own decks, or (for
// admins, with botMode) the decks the bot picks from at random each game.
const PLAYER_DECKS = {
  list: api.listDecks,
  get: api.getDeck,
  create: api.createDeck,
  setCards: api.setDeckCards,
};
const BOT_DECKS = {
  list: api.listBotDecks,
  get: api.getBotDeck,
  create: api.createBotDeck,
  setCards: api.setBotDeckCards,
  remove: api.deleteBotDeck,
};
const BOT_DECK_SIZE = DECK_TYPE_MAX_SIZE.duel;

function compareCards(a, b, sortBy) {
  switch (sortBy) {
    case "mana_cost":
      return a.mana_cost - b.mana_cost || a.name.localeCompare(b.name);
    case "attack":
      return (a.attack ?? 0) - (b.attack ?? 0) || a.name.localeCompare(b.name);
    case "defense":
      return (a.defense ?? 0) - (b.defense ?? 0) || a.name.localeCompare(b.name);
    case "card_type":
      return a.card_type.localeCompare(b.card_type) || a.name.localeCompare(b.name);
    case "rarity":
      return (RARITY_ORDER[a.rarity] ?? 0) - (RARITY_ORDER[b.rarity] ?? 0) || a.name.localeCompare(b.name);
    default:
      return a.name.localeCompare(b.name);
  }
}

export default function DeckBuilderPage({ token, onBack, user, onLogout, onUpdateUser, botMode = false }) {
  const deckApi = botMode ? BOT_DECKS : PLAYER_DECKS;
  const [cards, setCards] = useState([]);
  const [decks, setDecks] = useState([]);
  const [selectedDeckId, setSelectedDeckId] = useState(null);
  const [deckType, setDeckType] = useState("duel");
  const [deckEntries, setDeckEntries] = useState({});
  const [error, setError] = useState("");
  const [showSaveForm, setShowSaveForm] = useState(false);
  const [deckName, setDeckName] = useState("");
  // { card, left, top } - fixed-position preview of a deck-list card, anchored to
  // its row (fixed so the list's scroll/overflow clipping can't hide it).
  const [preview, setPreview] = useState(null);
  const previewTimeoutRef = useRef(null);
  const [saving, setSaving] = useState(false);
  const [sortBy, setSortBy] = useState("name");
  const [sortDir, setSortDir] = useState("asc");
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [filterRarity, setFilterRarity] = useState("all");
  const [deckSort, setDeckSort] = useState("added");
  const [lastAddedId, setLastAddedId] = useState(null);
  const addSeqRef = useRef(0);
  const lastRowRef = useRef(null);

  useEffect(() => {
    api
      .listCards(token)
      .then((data) => setCards(data || []))
      .catch((err) => setError(err.message));
    refreshDecks();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once on mount, token doesn't change
  }, []);

  useEffect(() => () => clearTimeout(previewTimeoutRef.current), []);

  // Keep the last added card visible in the deck list.
  useEffect(() => {
    lastRowRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [lastAddedId, deckSort]);

  function refreshDecks() {
    deckApi
      .list(token)
      .then((data) => setDecks(data || []))
      .catch((err) => setError(err.message));
  }

  const totalCount = Object.values(deckEntries).reduce((sum, e) => sum + e.quantity, 0);
  const maxDeckSize = DECK_TYPE_MAX_SIZE[deckType] ?? DECK_TYPE_MAX_SIZE.duel;
  const deckList = Object.values(deckEntries).sort((a, b) =>
    deckSort === "name" ? a.card.name.localeCompare(b.card.name) : a.order - b.order,
  );

  const trimmedSearch = search.trim().toLowerCase();
  const filteredCards = cards.filter((c) => {
    if (filterType !== "all" && c.card_type !== filterType) return false;
    if (filterRarity !== "all" && c.rarity !== filterRarity) return false;
    if (trimmedSearch && !c.name.toLowerCase().includes(trimmedSearch)) return false;
    return true;
  });
  const sortedCards = [...filteredCards].sort((a, b) => {
    const cmp = compareCards(a, b, sortBy);
    return sortDir === "asc" ? cmp : -cmp;
  });
  const totalPages = Math.max(1, Math.ceil(sortedCards.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pagedCards = sortedCards.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const placeholderCount = PAGE_SIZE - pagedCards.length;

  function changeSort(value) {
    setSortBy(value);
    setPage(1);
  }

  function toggleSortDir() {
    setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    setPage(1);
  }

  function changeSearch(value) {
    setSearch(value);
    setPage(1);
  }

  function changeFilterType(value) {
    setFilterType(value);
    setPage(1);
  }

  function changeFilterRarity(value) {
    setFilterRarity(value);
    setPage(1);
  }

  function startNewDeck() {
    setSelectedDeckId(null);
    setDeckType("duel");
    setDeckEntries({});
    setLastAddedId(null);
    setDeckName("");
    setError("");
  }

  async function loadDeck(deckId) {
    setError("");
    try {
      const deck = await deckApi.get(token, deckId);
      const entries = {};
      (deck.cards || []).forEach(({ card, quantity }) => {
        entries[card.id] = { card, quantity, order: ++addSeqRef.current };
      });
      setDeckEntries(entries);
      setLastAddedId(null);
      setSelectedDeckId(deck.id);
      setDeckType(deck.type || "duel");
      setDeckName(deck.name);
    } catch (err) {
      setError(err.message);
    }
  }

  function addCard(card) {
    if (totalCount >= maxDeckSize) {
      setError(`Le deck contient déjà le maximum de ${maxDeckSize} cartes.`);
      return;
    }
    if ((deckEntries[card.id]?.quantity || 0) >= MAX_COPIES_PER_CARD) {
      setError(`Vous ne pouvez pas avoir plus de ${MAX_COPIES_PER_CARD} exemplaires de la même carte.`);
      return;
    }
    setError("");
    const order = deckEntries[card.id]?.order ?? ++addSeqRef.current;
    setDeckEntries((prev) => ({
      ...prev,
      [card.id]: { card, quantity: (prev[card.id]?.quantity || 0) + 1, order },
    }));
    setLastAddedId(card.id);
  }

  function removeCard(cardId) {
    // The row unmounts without a mouseleave, so close its preview here.
    clearTimeout(previewTimeoutRef.current);
    setPreview(null);
    if (lastAddedId === cardId) setLastAddedId(null);
    setDeckEntries((prev) => {
      const next = { ...prev };
      delete next[cardId];
      return next;
    });
  }

  function changeQuantity(cardId, delta) {
    const entry = deckEntries[cardId];
    if (!entry) return;
    const newQuantity = entry.quantity + delta;
    if (newQuantity <= 0) {
      removeCard(cardId);
      return;
    }
    if (delta > 0 && totalCount >= maxDeckSize) {
      setError(`Le deck contient déjà le maximum de ${maxDeckSize} cartes.`);
      return;
    }
    if (delta > 0 && newQuantity > MAX_COPIES_PER_CARD) {
      setError(`Vous ne pouvez pas avoir plus de ${MAX_COPIES_PER_CARD} exemplaires de la même carte.`);
      return;
    }
    setError("");
    setDeckEntries((prev) => ({
      ...prev,
      [cardId]: { ...prev[cardId], quantity: newQuantity },
    }));
    if (delta > 0) setLastAddedId(cardId);
  }

  function handlePreviewEnter(card, rowEl) {
    clearTimeout(previewTimeoutRef.current);
    const rect = rowEl.getBoundingClientRect();
    const height = PREVIEW_CARD_WIDTH * CARD_H;
    const top = Math.min(Math.max(8, rect.top + rect.height / 2 - height / 2), window.innerHeight - height - 8);
    previewTimeoutRef.current = setTimeout(
      () => setPreview({ card, left: rect.left - 12, top }),
      PREVIEW_DELAY_MS,
    );
  }

  function handlePreviewLeave() {
    clearTimeout(previewTimeoutRef.current);
    setPreview(null);
  }

  // The full card list, sent in one request when saving a deck. Each entry is { card_id, quantity }.
  function deckCardsPayload() {
    return Object.values(deckEntries).map(({ card, quantity }) => ({ card_id: card.id, quantity }));
  }

  function handleSaveClick() {
    if (totalCount === 0) {
      setError("Ajoutez au moins une carte avant d'enregistrer le deck.");
      return;
    }
    setError("");
    if (selectedDeckId) {
      saveExistingDeck();
    } else {
      setDeckName("");
      setShowSaveForm(true);
    }
  }

  async function saveExistingDeck() {
    setSaving(true);
    setError("");
    try {
      await deckApi.setCards(token, selectedDeckId, deckCardsPayload());
      refreshDecks();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteDeck() {
    const deck = decks.find((d) => d.id === selectedDeckId);
    if (!deck || !window.confirm(`Supprimer le deck « ${deck.name} » ?`)) return;
    setSaving(true);
    setError("");
    try {
      await deckApi.remove(token, deck.id);
      startNewDeck();
      refreshDecks();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmSave(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const deck = await deckApi.create(token, deckName.trim(), deckType, deckCardsPayload());
      setSelectedDeckId(deck.id);
      setShowSaveForm(false);
      refreshDecks();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-neutral-950 text-white">
      <ParallaxBackground opacity={0.45} tint="#7c8fff" parallaxStrength={0.3} />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,transparent_0%,rgba(10,10,14,0.55)_60%,rgba(8,6,5,0.92)_100%)]" />

      <FloatingHeader
        title={botMode ? "Decks de l'Automate" : "Deck Builder"}
        onBack={onBack}
        user={user}
        token={token}
        onLogout={onLogout}
        onUpdateUser={onUpdateUser}
      />

      <main className="relative z-10 mx-auto max-w-6xl px-4 pb-8 pt-24">
        {botMode && (
          <p className="mb-4 rounded-lg border border-indigo-400/30 bg-indigo-500/10 px-3 py-2 text-sm text-indigo-100">
            À chaque partie, l'Automate pioche au hasard un de ses decks Duel complets ({BOT_DECK_SIZE} cartes).
            S'il n'en a aucun, il joue une copie du deck de son adversaire.
          </p>
        )}
        {error && (
          <p className="mb-4 rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
            {error}
          </p>
        )}

        <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-sm">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold uppercase tracking-widest text-white/50">
                Cartes disponibles
              </h3>
              <div className="flex items-center gap-1.5">
                <label htmlFor="sort-select" className="sr-only">
                  Trier par
                </label>
                <select
                  id="sort-select"
                  value={sortBy}
                  onChange={(e) => changeSort(e.target.value)}
                  className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-white outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30"
                >
                  {SORT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={toggleSortDir}
                  aria-label={sortDir === "asc" ? "Ordre croissant" : "Ordre décroissant"}
                  title={sortDir === "asc" ? "Ordre croissant" : "Ordre décroissant"}
                  className="flex h-8 w-8 flex-shrink-0 appearance-none items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white/70 transition hover:border-indigo-400 hover:text-white"
                >
                  {sortDir === "asc" ? <ArrowUp className="h-3.5 w-3.5" /> : <ArrowDown className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>

            <div className="mb-4 flex flex-wrap items-center gap-2">
              <div className="relative min-w-[9rem] flex-1">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/40" />
                <input
                  value={search}
                  onChange={(e) => changeSearch(e.target.value)}
                  placeholder="Rechercher une carte…"
                  className="w-full rounded-lg border border-white/10 bg-white/5 py-1.5 pl-8 pr-2.5 text-xs text-white placeholder-white/30 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30"
                />
              </div>
              <select
                value={filterType}
                onChange={(e) => changeFilterType(e.target.value)}
                className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-white outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30"
              >
                <option value="all">Tous les types</option>
                {CARD_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {CARD_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
              <select
                value={filterRarity}
                onChange={(e) => changeFilterRarity(e.target.value)}
                className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-white outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30"
              >
                <option value="all">Toutes les raretés</option>
                {RARITIES.map((r) => (
                  <option key={r} value={r}>
                    {RARITY_LABELS[r]}
                  </option>
                ))}
              </select>
            </div>

            <div className="relative">
              <div className="grid grid-cols-2 justify-items-center gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {pagedCards.map((card) => (
                  <Card
                    key={card.id}
                    card={card}
                    onClick={() => addCard(card)}
                    className="cursor-pointer transition duration-200 hover:z-20 hover:scale-[1.6] hover:delay-300 hover:shadow-2xl hover:shadow-black/70"
                  />
                ))}
                {Array.from({ length: placeholderCount }).map((_, i) => (
                  <div
                    key={`placeholder-${i}`}
                    className="invisible"
                    style={{ width: CARD_PREVIEW_WIDTH, height: CARD_PREVIEW_WIDTH * CARD_H }}
                  />
                ))}
              </div>
              {sortedCards.length === 0 && (
                <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-white/40">
                  Aucune carte ne correspond aux filtres.
                </p>
              )}
            </div>

            <div className="mt-4 flex items-center justify-center gap-3 border-t border-white/10 pt-4">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={currentPage <= 1}
                aria-label="Page précédente"
                className="flex h-8 w-8 appearance-none items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white/70 transition hover:border-indigo-400 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-xs text-white/60">
                Page {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage >= totalPages}
                aria-label="Page suivante"
                className="flex h-8 w-8 appearance-none items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white/70 transition hover:border-indigo-400 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="relative min-h-0">
            <div className="absolute inset-0 flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-sm">
            <div className="mb-4 border-b border-white/10 pb-4">
              <h3 className="mb-2 text-sm font-semibold uppercase tracking-widest text-white/50">
                {botMode ? "Decks de l'Automate" : "Mes decks"}
              </h3>
              <ul className="flex max-h-40 flex-col gap-1 overflow-y-auto">
                <li>
                  <button
                    type="button"
                    onClick={startNewDeck}
                    className={`w-full appearance-none truncate rounded-lg px-2.5 py-1.5 text-left text-sm transition ${
                      selectedDeckId === null
                        ? "bg-indigo-500 font-medium text-white"
                        : "text-white/70 hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    + Nouveau deck
                  </button>
                </li>
                {decks.map((deck) => (
                  <li key={deck.id}>
                    <button
                      type="button"
                      onClick={() => loadDeck(deck.id)}
                      className={`w-full appearance-none truncate rounded-lg px-2.5 py-1.5 text-left text-sm transition ${
                        selectedDeckId === deck.id
                          ? "bg-indigo-500 font-medium text-white"
                          : "text-white/70 hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      {deck.name}
                      {botMode && deck.card_count !== BOT_DECK_SIZE && (
                        <span className="ml-1.5 text-xs text-amber-300/80">
                          (incomplet : {deck.card_count}/{BOT_DECK_SIZE})
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mb-3 flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-white">
                  {botMode ? "Deck" : "Mon deck"} ({totalCount}/{maxDeckSize})
                </h3>
                <div className="flex rounded-lg border border-white/10 bg-white/5 p-0.5" role="group" aria-label="Trier le deck">
                  {DECK_SORT_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setDeckSort(opt.value)}
                      aria-pressed={deckSort === opt.value}
                      className={`appearance-none rounded-md px-2 py-1 text-[11px] font-medium transition ${
                        deckSort === opt.value ? "bg-indigo-500 text-white" : "text-white/60 hover:text-white"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              {botMode ? (
                <p className="text-xs text-white/50">Type : Duel ({BOT_DECK_SIZE} cartes)</p>
              ) : selectedDeckId === null ? (
                <label className="flex items-center justify-between gap-2 text-xs text-white/60">
                  Type de deck
                  <select
                    value={deckType}
                    onChange={(e) => setDeckType(e.target.value)}
                    className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-white outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30"
                  >
                    {Object.keys(DECK_TYPE_MAX_SIZE).map((t) => (
                      <option key={t} value={t}>
                        {DECK_TYPE_LABELS[t]} ({DECK_TYPE_MAX_SIZE[t]} cartes)
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <p className="text-xs text-white/50">
                  Type : {DECK_TYPE_LABELS[deckType] ?? deckType} ({maxDeckSize} cartes max)
                </p>
              )}
              <button
                type="button"
                onClick={handleSaveClick}
                disabled={saving}
                className="w-full appearance-none rounded-lg bg-indigo-500 py-2 text-sm font-semibold text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {selectedDeckId ? "Enregistrer les modifications" : "Enregistrer le deck"}
              </button>
              {botMode && selectedDeckId && (
                <button
                  type="button"
                  onClick={handleDeleteDeck}
                  disabled={saving}
                  className="flex w-full appearance-none items-center justify-center gap-1.5 rounded-lg border border-red-400/30 bg-red-500/10 py-2 text-sm font-medium text-red-200 transition hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" />
                  Supprimer ce deck
                </button>
              )}
            </div>

            <ul className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto">
              {deckList.length === 0 && (
                <li className="py-6 text-center text-sm text-white/40">
                  Cliquez sur une carte pour l'ajouter
                </li>
              )}
              {deckList.map(({ card, quantity }) => (
                <li
                  key={card.id}
                  ref={card.id === lastAddedId ? lastRowRef : undefined}
                  onMouseEnter={(e) => handlePreviewEnter(card, e.currentTarget)}
                  onMouseLeave={handlePreviewLeave}
                  className={`flex items-center justify-between gap-2 rounded-md border-l-4 px-2 py-1.5 ${
                    TYPE_ROW_STYLES[card.card_type] ?? "border-l-white/20 bg-white/5"
                  } ${card.id === lastAddedId ? "ring-1 ring-inset ring-indigo-400" : ""}`}
                >
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-white/90" title={card.name}>
                    {card.name}
                  </span>
                  {card.id === lastAddedId && (
                    <span className="flex-shrink-0 rounded bg-indigo-500 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                      Dernière
                    </span>
                  )}
                  <div className="flex flex-shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => changeQuantity(card.id, -1)}
                      className="flex h-6 w-6 appearance-none items-center justify-center rounded-md border border-white/10 bg-white/5 text-white/70 transition hover:border-indigo-400 hover:text-white"
                    >
                      -
                    </button>
                    <span className="w-4 text-center text-sm text-white/80">{quantity}</span>
                    <button
                      type="button"
                      onClick={() => changeQuantity(card.id, 1)}
                      className="flex h-6 w-6 appearance-none items-center justify-center rounded-md border border-white/10 bg-white/5 text-white/70 transition hover:border-indigo-400 hover:text-white"
                    >
                      +
                    </button>
                    <button
                      type="button"
                      aria-label="Supprimer"
                      onClick={() => removeCard(card.id)}
                      className="flex h-6 w-6 appearance-none items-center justify-center rounded-md text-red-400/70 transition hover:bg-red-500/10 hover:text-red-400"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            </div>
          </div>
        </div>
      </main>

      {preview && (
        <div
          className="pointer-events-none fixed z-40 -translate-x-full shadow-2xl shadow-black/70"
          style={{ left: preview.left, top: preview.top }}
        >
          <Card card={preview.card} size="large" />
        </div>
      )}

      {showSaveForm && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 backdrop-blur-sm"
          onClick={() => !saving && setShowSaveForm(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleConfirmSave}
            className="flex w-full max-w-sm flex-col gap-4 rounded-2xl border border-white/10 bg-neutral-900 p-6 shadow-2xl shadow-black/60"
          >
            <h3 className="text-base font-semibold text-white">Enregistrer le deck</h3>
            <label className="flex flex-col gap-1.5 text-xs font-medium text-white/70">
              Nom du deck
              <input
                value={deckName}
                onChange={(e) => setDeckName(e.target.value)}
                required
                autoFocus
                className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSaveForm(false)}
                disabled={saving}
                className="appearance-none rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-white/80 transition hover:border-white/30 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={saving}
                className="appearance-none rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Confirmer
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
