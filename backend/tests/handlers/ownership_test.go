package handlers_test

import (
	"context"
	"database/sql"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	db "github.com/Micares/web-cardgame/database/generated"
	"github.com/Micares/web-cardgame/internal/handlers"
	"github.com/Micares/web-cardgame/internal/middleware"
	"github.com/Micares/web-cardgame/internal/repository"
)

// deckRepo: deck 10 belongs to user 1 (the owner); users 2 and 3 are outsiders.
type deckRepo struct {
	repository.Repository
	decks       map[int64]db.Deck
	deleted     []int64
	removed     int
	quantitySet int
	createdBy   int64
}

func (r *deckRepo) GetDeck(id int64) (db.Deck, error) {
	if d, ok := r.decks[id]; ok {
		return d, nil
	}
	return db.Deck{}, sql.ErrNoRows
}
func (r *deckRepo) DeleteDeck(id int64) error { r.deleted = append(r.deleted, id); return nil }
func (r *deckRepo) RemoveCardFromDeck(deckID, cardID int64) error {
	r.removed++
	return nil
}
func (r *deckRepo) ListCardsByDeck(deckID int64) ([]db.ListCardsByDeckRow, error) {
	return nil, nil
}
func (r *deckRepo) UpdateCardQuantity(deckID, cardID int64, q int32) (db.DeckCard, error) {
	r.quantitySet++
	return db.DeckCard{DeckID: deckID, CardID: cardID, Quantity: q}, nil
}
func (r *deckRepo) CreateDeck(userID int64, name, typ string) (db.Deck, error) {
	r.createdBy = userID
	return db.Deck{ID: 11, UserID: userID, Name: name, Type: typ}, nil
}

func newDeckRepo() *deckRepo {
	return &deckRepo{decks: map[int64]db.Deck{10: {ID: 10, UserID: 1, Name: "mine", Type: "duel"}}}
}

// call runs handler as the given user (0 = anonymous) with path params set.
func call(h http.HandlerFunc, userID int64, body string, params map[string]string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(http.MethodPost, "/", strings.NewReader(body))
	for k, v := range params {
		req.SetPathValue(k, v)
	}
	if userID != 0 {
		req = req.WithContext(context.WithValue(req.Context(), middleware.UserIDKey, userID))
	}
	rec := httptest.NewRecorder()
	h(rec, req)
	return rec
}

func TestDeckOwnership(t *testing.T) {
	deckParams := map[string]string{"id": "10", "card_id": "5"}

	tests := []struct {
		name string
		run  func(h *handlers.DeckHandler, user int64) *httptest.ResponseRecorder
	}{
		{"GetDeck", func(h *handlers.DeckHandler, u int64) *httptest.ResponseRecorder {
			return call(h.GetDeck, u, "", deckParams)
		}},
		{"DeleteDeck", func(h *handlers.DeckHandler, u int64) *httptest.ResponseRecorder {
			return call(h.DeleteDeck, u, "", deckParams)
		}},
		{"SetCardQuantity", func(h *handlers.DeckHandler, u int64) *httptest.ResponseRecorder {
			return call(h.SetCardQuantity, u, `{"card_id":5,"quantity":2}`, deckParams)
		}},
		{"ListCards", func(h *handlers.DeckHandler, u int64) *httptest.ResponseRecorder {
			return call(h.ListCards, u, "", deckParams)
		}},
		{"RemoveCard", func(h *handlers.DeckHandler, u int64) *httptest.ResponseRecorder {
			return call(h.RemoveCard, u, "", deckParams)
		}},
	}

	for _, tt := range tests {
		t.Run(tt.name+" rejects anonymous", func(t *testing.T) {
			h := handlers.NewDeckHandler(newDeckRepo())
			if got := tt.run(h, 0).Code; got != http.StatusUnauthorized {
				t.Errorf("status = %d, want 401", got)
			}
		})
		t.Run(tt.name+" rejects another user's deck", func(t *testing.T) {
			repo := newDeckRepo()
			h := handlers.NewDeckHandler(repo)
			if got := tt.run(h, 2).Code; got != http.StatusForbidden {
				t.Errorf("status = %d, want 403", got)
			}
			if len(repo.deleted) != 0 || repo.removed != 0 || repo.quantitySet != 0 {
				t.Errorf("a forbidden request must not modify the deck")
			}
		})
		t.Run(tt.name+" allows the owner", func(t *testing.T) {
			h := handlers.NewDeckHandler(newDeckRepo())
			if got := tt.run(h, 1).Code; got >= 300 {
				t.Errorf("owner got status %d, want 2xx", got)
			}
		})
	}

	t.Run("unknown deck is 404", func(t *testing.T) {
		h := handlers.NewDeckHandler(newDeckRepo())
		rec := call(h.DeleteDeck, 1, "", map[string]string{"id": "999"})
		if rec.Code != http.StatusNotFound {
			t.Errorf("status = %d, want 404", rec.Code)
		}
	})
	t.Run("non-numeric id is 400", func(t *testing.T) {
		h := handlers.NewDeckHandler(newDeckRepo())
		rec := call(h.GetDeck, 1, "", map[string]string{"id": "1 OR 1=1"})
		if rec.Code != http.StatusBadRequest {
			t.Errorf("status = %d, want 400", rec.Code)
		}
	})
}

func TestDeckValidation(t *testing.T) {
	params := map[string]string{"id": "10"}
	tests := []struct {
		name string
		body string
	}{
		{"more than 4 copies of a card", `{"card_id":5,"quantity":5}`},
		{"missing card id", `{"quantity":2}`},
		{"malformed body", `{oops`},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			repo := newDeckRepo()
			h := handlers.NewDeckHandler(repo)
			if got := call(h.SetCardQuantity, 1, tt.body, params).Code; got != http.StatusBadRequest {
				t.Errorf("status = %d, want 400", got)
			}
			if repo.quantitySet != 0 {
				t.Errorf("invalid request must not reach the repository")
			}
		})
	}

	t.Run("CreateDeck rejects an unknown type", func(t *testing.T) {
		h := handlers.NewDeckHandler(newDeckRepo())
		if got := call(h.CreateDeck, 1, `{"name":"x","type":"hacker"}`, nil).Code; got != http.StatusBadRequest {
			t.Errorf("status = %d, want 400", got)
		}
	})
	t.Run("CreateDeck ignores a spoofed user_id in the body", func(t *testing.T) {
		repo := newDeckRepo()
		h := handlers.NewDeckHandler(repo)
		call(h.CreateDeck, 1, `{"name":"x","type":"duel","user_id":2}`, nil)
		if repo.createdBy != 1 {
			t.Errorf("deck created for user %d, want the authenticated user 1", repo.createdBy)
		}
	})
}

// messageRepo: users 1 and 2 are friends, 1 and 3 have a pending request.
type messageRepo struct {
	repository.Repository
	listed bool
}

func (r *messageRepo) GetFriendship(a, b int64) (db.Friendship, error) {
	pair := map[[2]int64]string{{1, 2}: "accepted", {2, 1}: "accepted", {1, 3}: "pending", {3, 1}: "pending"}
	if status, ok := pair[[2]int64{a, b}]; ok {
		return db.Friendship{UserID1: a, UserID2: b, Status: status}, nil
	}
	return db.Friendship{}, sql.ErrNoRows
}
func (r *messageRepo) ListConversation(a, b int64, limit int32) ([]db.Message, error) {
	r.listed = true
	return nil, nil
}

func TestConversationRequiresAcceptedFriendship(t *testing.T) {
	tests := []struct {
		name       string
		user       int64
		other      string
		wantStatus int
		wantListed bool
	}{
		{"anonymous", 0, "2", http.StatusUnauthorized, false},
		{"stranger cannot read a conversation", 1, "4", http.StatusForbidden, false},
		{"pending request is not enough", 1, "3", http.StatusForbidden, false},
		{"accepted friend can read", 1, "2", http.StatusOK, true},
		{"bad user id", 1, "abc", http.StatusBadRequest, false},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			repo := &messageRepo{}
			h := handlers.NewMessageHandler(repo)
			rec := call(h.ListConversation, tt.user, "", map[string]string{"user_id": tt.other})
			if rec.Code != tt.wantStatus {
				t.Errorf("status = %d, want %d", rec.Code, tt.wantStatus)
			}
			if repo.listed != tt.wantListed {
				t.Errorf("messages fetched = %v, want %v", repo.listed, tt.wantListed)
			}
		})
	}
}
