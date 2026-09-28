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
	"github.com/Micares/web-cardgame/internal/services"
)

// fakeRepo implements only what the tested handlers call; anything else
// panics on the nil embedded interface. Paths that send email are avoided
// so no test touches the network.
type fakeRepo struct {
	repository.Repository
	usersByEmail    map[string]db.User
	usersByID       map[int64]db.User
	resetByHash     map[string]db.User
	verifyByHash    map[string]db.User
	updatedPassword map[int64]string
}

func (f *fakeRepo) GetUserByEmail(email string) (db.User, error) {
	if u, ok := f.usersByEmail[email]; ok {
		return u, nil
	}
	return db.User{}, sql.ErrNoRows
}

func (f *fakeRepo) GetUserByID(id int64) (db.User, error) {
	if u, ok := f.usersByID[id]; ok {
		return u, nil
	}
	return db.User{}, sql.ErrNoRows
}

func (f *fakeRepo) GetUserByResetTokenHash(h string) (db.User, error) {
	if u, ok := f.resetByHash[h]; ok {
		return u, nil
	}
	return db.User{}, sql.ErrNoRows
}

// Changing the password consumes the reset token, like the real query does.
func (f *fakeRepo) UpdateUserPassword(id int64, hash string) error {
	f.updatedPassword[id] = hash
	for k, u := range f.resetByHash {
		if u.ID == id {
			delete(f.resetByHash, k)
		}
	}
	return nil
}

func (f *fakeRepo) VerifyEmailByTokenHash(h string) (db.User, error) {
	if u, ok := f.verifyByHash[h]; ok {
		return u, nil
	}
	return db.User{}, sql.ErrNoRows
}

func setup(t *testing.T) (*handlers.AuthHandler, *fakeRepo, *services.AuthService) {
	t.Helper()
	t.Setenv("JWT_SECRET", "unit-test-secret")
	auth := &services.AuthService{}
	hash, err := auth.HashPassword("correct-password")
	if err != nil {
		t.Fatal(err)
	}
	alice := db.User{ID: 1, Username: "alice", Email: "alice@example.com", PasswordHash: hash, Role: "user"}
	repo := &fakeRepo{
		usersByEmail:    map[string]db.User{alice.Email: alice},
		usersByID:       map[int64]db.User{1: alice},
		resetByHash:     map[string]db.User{auth.HashToken("valid-reset"): alice},
		verifyByHash:    map[string]db.User{auth.HashToken("valid-verify"): alice},
		updatedPassword: map[int64]string{},
	}
	return handlers.NewAuthHandler(repo, auth, nil), repo, auth
}

func post(h http.HandlerFunc, body string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(http.MethodPost, "/", strings.NewReader(body))
	rec := httptest.NewRecorder()
	h(rec, req)
	return rec
}

func TestLogin(t *testing.T) {
	h, _, _ := setup(t)

	tests := []struct {
		name       string
		body       string
		wantStatus int
	}{
		{"valid credentials", `{"email":"alice@example.com","password":"correct-password"}`, http.StatusOK},
		{"wrong password", `{"email":"alice@example.com","password":"nope"}`, http.StatusUnauthorized},
		{"unknown email", `{"email":"ghost@example.com","password":"correct-password"}`, http.StatusUnauthorized},
		{"missing password", `{"email":"alice@example.com"}`, http.StatusBadRequest},
		{"malformed JSON", `{not json`, http.StatusBadRequest},
		{"SQL injection payload is just a wrong email", `{"email":"' OR '1'='1","password":"x"}`, http.StatusUnauthorized},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			rec := post(h.Login, tt.body)
			if rec.Code != tt.wantStatus {
				t.Fatalf("status = %d, want %d (body: %s)", rec.Code, tt.wantStatus, rec.Body.String())
			}
			if tt.wantStatus == http.StatusOK && strings.Contains(strings.ToLower(rec.Body.String()), "password") {
				t.Errorf("response must not expose the password hash: %s", rec.Body.String())
			}
		})
	}

	// Same message for both failures: no user enumeration through login.
	a := post(h.Login, `{"email":"alice@example.com","password":"nope"}`).Body.String()
	b := post(h.Login, `{"email":"ghost@example.com","password":"nope"}`).Body.String()
	if a != b {
		t.Errorf("login error differs between wrong password (%q) and unknown email (%q)", a, b)
	}
}

func TestForgotPassword(t *testing.T) {
	h, _, _ := setup(t)
	// Only the unknown-email path: the known-email path would send a real email.
	if got := post(h.ForgotPassword, `{"email":"ghost@example.com"}`).Code; got != http.StatusOK {
		t.Errorf("unknown email must still answer 200 (no enumeration), got %d", got)
	}
	if got := post(h.ForgotPassword, `{}`).Code; got != http.StatusBadRequest {
		t.Errorf("empty email: status = %d, want 400", got)
	}
}

func TestResetPassword(t *testing.T) {
	h, repo, auth := setup(t)

	tests := []struct {
		name string
		body string
	}{
		{"password too short", `{"token":"valid-reset","new_password":"123"}`},
		{"missing token", `{"new_password":"brand-new-pass"}`},
		{"unknown or expired token", `{"token":"forged","new_password":"brand-new-pass"}`},
		{"stored hash is not accepted as token", `{"token":"` + auth.HashToken("valid-reset") + `","new_password":"brand-new-pass"}`},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := post(h.ResetPassword, tt.body).Code; got != http.StatusBadRequest {
				t.Errorf("status = %d, want 400", got)
			}
			if len(repo.updatedPassword) != 0 {
				t.Errorf("password must not change on a rejected request")
			}
		})
	}

	t.Run("valid token works once, then is rejected", func(t *testing.T) {
		body := `{"token":"valid-reset","new_password":"brand-new-pass"}`
		if got := post(h.ResetPassword, body).Code; got != http.StatusOK {
			t.Fatalf("first use: status = %d, want 200", got)
		}
		stored := repo.updatedPassword[1]
		if stored == "" || stored == "brand-new-pass" || !auth.CheckPassword("brand-new-pass", stored) {
			t.Errorf("password must be stored as a bcrypt hash of the new password")
		}
		if got := post(h.ResetPassword, body).Code; got != http.StatusBadRequest {
			t.Errorf("token reuse: status = %d, want 400", got)
		}
	})
}

func TestVerifyEmail(t *testing.T) {
	h, _, _ := setup(t)

	if got := post(h.VerifyEmail, `{"token":"forged"}`).Code; got != http.StatusBadRequest {
		t.Errorf("forged token: status = %d, want 400", got)
	}
	if got := post(h.VerifyEmail, `{}`).Code; got != http.StatusBadRequest {
		t.Errorf("missing token: status = %d, want 400", got)
	}
	if got := post(h.VerifyEmail, `{"token":"valid-verify"}`).Code; got != http.StatusOK {
		t.Errorf("valid token: status = %d, want 200", got)
	}
}

func TestResendVerification(t *testing.T) {
	h, repo, _ := setup(t)

	rec := httptest.NewRecorder()
	h.ResendVerification(rec, httptest.NewRequest(http.MethodPost, "/", nil))
	if rec.Code != http.StatusUnauthorized {
		t.Errorf("no user in context: status = %d, want 401", rec.Code)
	}

	// Already-verified user returns early, so no email is sent.
	u := repo.usersByID[1]
	u.EmailVerified = true
	repo.usersByID[1] = u
	req := httptest.NewRequest(http.MethodPost, "/", nil).WithContext(
		context.WithValue(context.Background(), middleware.UserIDKey, int64(1)))
	rec = httptest.NewRecorder()
	h.ResendVerification(rec, req)
	if rec.Code != http.StatusOK {
		t.Errorf("verified user: status = %d, want 200", rec.Code)
	}
}
