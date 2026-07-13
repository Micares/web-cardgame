import { useEffect, useState } from "react";
import { api } from "../api/client";

const MAX_DECK_SIZE = 40;

export default function DeckBuilderPage({ token, onBack }) {
  const [cards, setCards] = useState([]);
  const [deckEntries, setDeckEntries] = useState({});
  const [error, setError] = useState("");
  const [showSaveForm, setShowSaveForm] = useState(false);
  const [deckName, setDeckName] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .listCards(token)
      .then((data) => setCards(data || []))
      .catch((err) => setError(err.message));
  }, [token]);

  const totalCount = Object.values(deckEntries).reduce((sum, e) => sum + e.quantity, 0);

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

  function handleDrop(e) {
    e.preventDefault();
    const cardId = Number(e.dataTransfer.getData("text/plain"));
    const card = cards.find((c) => c.id === cardId);
    if (card) addCard(card);
  }

  function openSaveForm() {
    if (totalCount === 0) {
      setError("Ajoutez au moins une carte avant d'enregistrer le deck.");
      return;
    }
    setError("");
    setDeckName("");
    setShowSaveForm(true);
  }

  async function handleConfirmSave(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const deck = await api.createDeck(token, deckName.trim());
      for (const entry of Object.values(deckEntries)) {
        await api.setCardQuantity(token, deck.id, entry.card.id, entry.quantity);
      }
      setShowSaveForm(false);
      onBack();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="deckbuilder-page">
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
              <div
                key={card.id}
                className="catalog-card"
                draggable
                onDragStart={(e) => e.dataTransfer.setData("text/plain", String(card.id))}
              >
                <p className="catalog-card-name">{card.name}</p>
                <p className="catalog-card-stats">
                  ATK {card.attack} / DEF {card.defense} · mana {card.mana_cost}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section
          className="deckbuilder-mydeck"
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDrop}
        >
          <div className="deckbuilder-mydeck-header">
            <h3>
              Mon deck ({totalCount}/{MAX_DECK_SIZE})
            </h3>
            <button type="button" onClick={openSaveForm}>
              Enregistrer le deck
            </button>
          </div>

          <ul className="deck-card-list">
            {Object.values(deckEntries).length === 0 && (
              <li className="deck-card-empty">Glissez des cartes ici</li>
            )}
            {Object.values(deckEntries).map(({ card, quantity }) => (
              <li key={card.id} className="deck-card-row">
                <span className="deck-card-name">{card.name}</span>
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
                    onClick={() => removeCard(card.id)}
                  >
                    Supprimer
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
