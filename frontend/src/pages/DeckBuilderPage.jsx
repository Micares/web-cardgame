import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Minus, Plus, X } from "lucide-react";
import { api } from "../api/client";
import Card from "../components/Card";
import AmbientCardBackground from "../components/AmbientCardBackground";

const MAX_DECK_SIZE = 40;
const PREVIEW_DELAY_MS = 400;

export default function DeckBuilderPage({ token, onBack }) {
  const [cards, setCards] = useState([]);
  const [decks, setDecks] = useState([]);
  const [selectedDeckId, setSelectedDeckId] = useState(null);
  const [deckEntries, setDeckEntries] = useState({});
  const [initialEntries, setInitialEntries] = useState({});
  const [error, setError] = useState("");
  const [showSaveForm, setShowSaveForm] = useState(false);
  const [deckName, setDeckName] = useState("");
  const [previewCardId, setPreviewCardId] = useState(null);
  const previewTimeoutRef = useRef(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .listCards(token)
      .then((data) => setCards(data || []))
      .catch((err) => setError(err.message));
    refreshDecks();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once on mount, token doesn't change
  }, []);

  useEffect(() => () => clearTimeout(previewTimeoutRef.current), []);

  function refreshDecks() {
    api
      .listDecks(token)
      .then((data) => setDecks(data || []))
      .catch((err) => setError(err.message));
  }

  const totalCount = Object.values(deckEntries).reduce((sum, e) => sum + e.quantity, 0);

  function startNewDeck() {
    setSelectedDeckId(null);
    setDeckEntries({});
    setInitialEntries({});
    setDeckName("");
    setError("");
  }

  async function loadDeck(deckId) {
    setError("");
    try {
      const deck = await api.getDeck(token, deckId);
      const entries = {};
      (deck.cards || []).forEach(({ card, quantity }) => {
        entries[card.id] = { card, quantity };
      });
      setDeckEntries(entries);
      setInitialEntries(entries);
      setSelectedDeckId(deck.id);
      setDeckName(deck.name);
    } catch (err) {
      setError(err.message);
    }
  }

  function addCard(card) {
    if (totalCount >= MAX_DECK_SIZE) {
      setError(`Le deck contient déjà le maximum de ${MAX_DECK_SIZE} cartes.`);
      return;
    }
    setError("");
    setDeckEntries((prev) => ({
      ...prev,
      [card.id]: { card, quantity: (prev[card.id]?.quantity || 0) + 1 },
    }));
  }

  function removeCard(cardId) {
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
    if (delta > 0 && totalCount >= MAX_DECK_SIZE) {
      setError(`Le deck contient déjà le maximum de ${MAX_DECK_SIZE} cartes.`);
      return;
    }
    setError("");
    setDeckEntries((prev) => ({
      ...prev,
      [cardId]: { ...prev[cardId], quantity: newQuantity },
    }));
  }

  function handlePreviewEnter(cardId) {
    clearTimeout(previewTimeoutRef.current);
    previewTimeoutRef.current = setTimeout(() => setPreviewCardId(cardId), PREVIEW_DELAY_MS);
  }

  function handlePreviewLeave() {
    clearTimeout(previewTimeoutRef.current);
    setPreviewCardId(null);
  }

  // Sends only the card quantities that actually changed since the deck was
  // loaded (or nothing, for a brand-new deck), including removals (quantity 0).
  async function persistDeckCards(deckId) {
    for (const cardIdStr of Object.keys(initialEntries)) {
      if (!deckEntries[cardIdStr]) {
        await api.setCardQuantity(token, deckId, Number(cardIdStr), 0);
      }
    }
    for (const entry of Object.values(deckEntries)) {
      const previousQuantity = initialEntries[entry.card.id]?.quantity;
      if (previousQuantity !== entry.quantity) {
        await api.setCardQuantity(token, deckId, entry.card.id, entry.quantity);
      }
    }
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
      await persistDeckCards(selectedDeckId);
      setInitialEntries(deckEntries);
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
      const deck = await api.createDeck(token, deckName.trim());
      await persistDeckCards(deck.id);
      setSelectedDeckId(deck.id);
      setInitialEntries(deckEntries);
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
      <AmbientCardBackground count={3} opacity={0.3} tint="#7c8fff" parallaxStrength={0.3} />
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
            Deck Builder
          </h1>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-4 py-8">
        {error && (
          <p className="mb-4 rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
            {error}
          </p>
        )}

        <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-sm">
            <h3 className="mb-3 text-sm font-semibold uppercase tracking-widest text-white/50">
              Cartes disponibles
            </h3>
            <div className="grid grid-cols-2 justify-items-center gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {cards.map((card) => (
                <Card
                  key={card.id}
                  card={card}
                  onClick={() => addCard(card)}
                  className="cursor-pointer transition hover:-translate-y-1"
                />
              ))}
            </div>
          </div>

          <div className="flex flex-col rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-sm">
            <div className="mb-4 border-b border-white/10 pb-4">
              <h3 className="mb-2 text-sm font-semibold uppercase tracking-widest text-white/50">
                Mes decks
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
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mb-3 flex flex-col gap-2.5">
              <h3 className="text-sm font-semibold text-white">
                Mon deck ({totalCount}/{MAX_DECK_SIZE})
              </h3>
              <button
                type="button"
                onClick={handleSaveClick}
                disabled={saving}
                className="w-full appearance-none rounded-lg bg-indigo-500 py-2 text-sm font-semibold text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {selectedDeckId ? "Enregistrer les modifications" : "Enregistrer le deck"}
              </button>
            </div>

            <ul className="flex flex-1 flex-col gap-1.5 overflow-y-auto">
              {Object.values(deckEntries).length === 0 && (
                <li className="py-6 text-center text-sm text-white/40">
                  Cliquez sur une carte pour l'ajouter
                </li>
              )}
              {Object.values(deckEntries).map(({ card, quantity }) => (
                <li
                  key={card.id}
                  className="flex items-center justify-between gap-2 border-b border-white/5 pb-1.5"
                >
                  <span
                    className="relative min-w-0 flex-1 truncate text-sm font-medium text-white/90"
                    title={card.name}
                    onMouseEnter={() => handlePreviewEnter(card.id)}
                    onMouseLeave={handlePreviewLeave}
                  >
                    {card.name}
                    {previewCardId === card.id && (
                      <div className="pointer-events-none absolute right-full top-1/2 z-30 -translate-y-1/2 pr-2.5">
                        <Card card={card} />
                      </div>
                    )}
                  </span>
                  <div className="flex flex-shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => changeQuantity(card.id, -1)}
                      className="flex h-6 w-6 appearance-none items-center justify-center rounded-md border border-white/10 bg-white/5 text-white/70 transition hover:border-indigo-400 hover:text-white"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="w-4 text-center text-sm text-white/80">{quantity}</span>
                    <button
                      type="button"
                      onClick={() => changeQuantity(card.id, 1)}
                      className="flex h-6 w-6 appearance-none items-center justify-center rounded-md border border-white/10 bg-white/5 text-white/70 transition hover:border-indigo-400 hover:text-white"
                    >
                      <Plus className="h-3 w-3" />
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
      </main>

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
