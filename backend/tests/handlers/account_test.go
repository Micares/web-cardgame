package handlers_test

import (
	"database/sql"
	"net/http"
	"strings"
	"testing"
	"time"

	db "github.com/Micares/web-cardgame/database/generated"
	"github.com/Micares/web-cardgame/internal/handlers"
	"github.com/Micares/web-cardgame/internal/repository"
	"github.com/Micares/web-cardgame/internal/services"
)

// Test data
type accountRepo struct {
	repository.Repository
	users   map[int64]db.User
	deleted []int64
}

func (r *accountRepo) GetUserByID(id int64) (db.User, error) {
	if u, ok := r.users[id]; ok {
		return u, nil
	}
	return db.User{}, sql.ErrNoRows
}
func (r *accountRepo) DeleteUser(id int64) error { r.deleted = append(r.deleted, id); return nil }
func (r *accountRepo) ListDecksByUser(userID int64) ([]db.Deck, error) {
	return []db.Deck{{ID: 10, UserID: userID, Name: "mon deck", Type: "duel", CreatedAt: time.Now()}}, nil
}
func (r *accountRepo) ListCardsByDeck(deckID int64) ([]db.ListCardsByDeckRow, error) {
	return []db.ListCardsByDeckRow{{ID: 5, Name: "Dragon", Quantity: 3}}, nil
}
func (r *accountRepo) ListFriendshipsWithUsers(userID int64) ([]db.ListFriendshipsWithUsersRow, error) {
	return []db.ListFriendshipsWithUsersRow{{UserID1: 1, UserID2: 2, Status: "accepted", Username1: "alice", Username2: "bob"}}, nil
}
func (r *accountRepo) ListMessagesByUser(userID int64) ([]db.Message, error) {
	return []db.Message{
		{ID: 1, SenderID: 1, RecipientID: 2, Content: "salut bob"},
		{ID: 2, SenderID: 2, RecipientID: 1, Content: "salut alice"},
	}, nil
}

func newAccountHandler(t *testing.T) (*handlers.UserHandler, *accountRepo) {
	t.Helper()
	auth := &services.AuthService{}
	hash, err := auth.HashPassword("correct-password")
	if err != nil {
		t.Fatal(err)
	}
	repo := &accountRepo{users: map[int64]db.User{
		1: {ID: 1, Username: "alice", Email: "alice@example.com", PasswordHash: hash, Role: "user"},
	}}
	return handlers.NewUserHandler(repo, nil, auth), repo
}

func TestDeleteAccount(t *testing.T) {
	tests := []struct {
		name        string
		user        int64
		body        string
		wantStatus  int
		wantDeleted bool
	}{
		{"anonymous", 0, `{"password":"correct-password"}`, http.StatusUnauthorized, false},
		{"wrong password", 1, `{"password":"nope"}`, http.StatusUnauthorized, false},
		{"missing password", 1, `{}`, http.StatusUnauthorized, false},
		{"malformed body", 1, `{oops`, http.StatusBadRequest, false},
		{"correct password", 1, `{"password":"correct-password"}`, http.StatusNoContent, true},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			h, repo := newAccountHandler(t)
			rec := call(h.DeleteAccount, tt.user, tt.body, nil)
			if rec.Code != tt.wantStatus {
				t.Errorf("status = %d, want %d", rec.Code, tt.wantStatus)
			}
			if got := len(repo.deleted) == 1 && repo.deleted[0] == 1; got != tt.wantDeleted {
				t.Errorf("account deleted = %v, want %v", got, tt.wantDeleted)
			}
		})
	}
}

func TestExportData(t *testing.T) {
	h, _ := newAccountHandler(t)

	if got := call(h.ExportData, 0, "", nil).Code; got != http.StatusUnauthorized {
		t.Errorf("anonymous: status = %d, want 401", got)
	}

	rec := call(h.ExportData, 1, "", nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200", rec.Code)
	}
	if !strings.Contains(rec.Header().Get("Content-Disposition"), "attachment") {
		t.Errorf("export should be served as a download")
	}
	body := rec.Body.String()
	for _, want := range []string{"alice@example.com", "mon deck", "Dragon", "bob", "salut bob", "salut alice"} {
		if !strings.Contains(body, want) {
			t.Errorf("export is missing %q", want)
		}
	}
	// Credentials must never be part of the export.
	for _, forbidden := range []string{"$2a$", "password", "token"} {
		if strings.Contains(strings.ToLower(body), forbidden) {
			t.Errorf("export must not contain %q: %s", forbidden, body)
		}
	}
}
