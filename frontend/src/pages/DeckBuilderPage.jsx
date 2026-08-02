import { useEffect, useRef, useState } from "react";
import { api } from "../api/client";
import Card from "../components/Card";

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

  function handleDrop(e) {
    e.preventDefault();
    const cardId = Number(e.dataTransfer.getData("text/plain"));
    const card = cards.find((c) => c.id === cardId);
    if (card) addCard(card);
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
    <div className="page-shell deckbuilder-page">
      <header className="deckbuilder-header">
        <button type="button" onClick={onBack}>
          ← Retour
        </button>
        <h1>Deck Builder</h1>
      </header>

      {error && <p className="error">{error}</p>}

      <div className="deckbuilder-body">
        <section className="deckbuilder-catalog">
          <h3>Cartes disponibles</h3>
          <div className="catalog-list">
            {cards.map((card) => (
              <Card
                key={card.id}
                card={card}
                draggable
                onDragStart={(e) => e.dataTransfer.setData("text/plain", String(card.id))}
              />
            ))}
          </div>
        </section>

        <section
          className="deckbuilder-mydeck"
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDrop}
        >
          <div className="deck-selector">
            <h3>Mes decks</h3>
            <ul className="deck-select-list">
              <li>
                <button
                  type="button"
                  className={selectedDeckId === null ? "active" : ""}
                  onClick={startNewDeck}
                >
                  + Nouveau deck
                </button>
              </li>
              {decks.map((deck) => (
                <li key={deck.id}>
                  <button
                    type="button"
                    className={selectedDeckId === deck.id ? "active" : ""}
                    onClick={() => loadDeck(deck.id)}
                  >
                    {deck.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="deckbuilder-mydeck-header">
            <h3>
              Mon deck ({totalCount}/{MAX_DECK_SIZE})
            </h3>
            <button type="button" onClick={handleSaveClick} disabled={saving}>
              {selectedDeckId ? "Enregistrer les modifications" : "Enregistrer le deck"}
            </button>
          </div>

          <ul className="deck-card-list">
            {Object.values(deckEntries).length === 0 && (
              <li className="deck-card-empty">Glissez des cartes ici</li>
            )}
            {Object.values(deckEntries).map(({ card, quantity }) => (
              <li key={card.id} className="deck-card-row">
                <span
                  className="deck-card-name"
                  title={card.name}
                  onMouseEnter={() => handlePreviewEnter(card.id)}
                  onMouseLeave={handlePreviewLeave}
                >
                  <span className="deck-card-name-text">{card.name}</span>
                  {previewCardId === card.id && (
                    <div className="deck-card-preview">
                      <Card card={card} />
                    </div>
                  )}
                </span>
                <div className="deck-card-controls">
                  <button type="button" onClick={() => changeQuantity(card.id, -1)}>
                    −
                  </button>
                  <span>{quantity}</span>
                  <button type="button" onClick={() => changeQuantity(card.id, 1)}>
                    +
                  </button>
                  <button
                    type="button"
                    className="deck-card-remove"
                    aria-label="Supprimer"
                    onClick={() => removeCard(card.id)}
                  >
                    ✕
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {showSaveForm && (
        <div className="modal-overlay" onClick={() => !saving && setShowSaveForm(false)}>
          <form
            className="modal-card"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleConfirmSave}
          >
            <h3>Enregistrer le deck</h3>
            <label>
              Nom du deck
              <input
                value={deckName}
                onChange={(e) => setDeckName(e.target.value)}
                required
                autoFocus
              />
            </label>
            <div className="modal-actions">
              <button type="button" onClick={() => setShowSaveForm(false)} disabled={saving}>
                Annuler
              </button>
              <button type="submit" className="submit-button" disabled={saving}>
                Confirmer
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
