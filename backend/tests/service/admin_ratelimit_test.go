package service_test

import (
	"context"
	"database/sql"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	db "github.com/Micares/web-cardgame/database/generated"
	"github.com/Micares/web-cardgame/internal/middleware"
	"github.com/Micares/web-cardgame/internal/repository"
)

// fakeUserRepo only implements GetUserByID; any other call panics on the
// nil embedded interface, which is what we want in these tests.
type fakeUserRepo struct {
	repository.Repository
	users map[int64]db.User
}

func (f fakeUserRepo) GetUserByID(id int64) (db.User, error) {
	u, ok := f.users[id]
	if !ok {
		return db.User{}, sql.ErrNoRows
	}
	return u, nil
}

func TestRequireAdmin(t *testing.T) {
	repo := fakeUserRepo{users: map[int64]db.User{
		1: {ID: 1, Role: "user"},
		2: {ID: 2, Role: "admin"},
	}}
	adminIDs := map[int64]bool{3: true} // admin via config, not present in DB

	tests := []struct {
		name       string
		userID     any // nil = no user in context
		wantStatus int
	}{
		{"no user in context is 401", nil, http.StatusUnauthorized},
		{"regular user is 403", int64(1), http.StatusForbidden},
		{"unknown user is 403", int64(99), http.StatusForbidden},
		{"admin role in DB passes", int64(2), http.StatusOK},
		{"admin from config list passes", int64(3), http.StatusOK},
		{"wrong context value type is 401", "2", http.StatusUnauthorized},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			var reached bool
			h := middleware.RequireAdmin(repo, adminIDs)(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				reached = true
			}))

			req := httptest.NewRequest(http.MethodGet, "/admin", nil)
			if tt.userID != nil {
				req = req.WithContext(context.WithValue(req.Context(), middleware.UserIDKey, tt.userID))
			}
			rec := httptest.NewRecorder()
			h.ServeHTTP(rec, req)

			if rec.Code != tt.wantStatus {
				t.Errorf("status = %d, want %d", rec.Code, tt.wantStatus)
			}
			if reached != (tt.wantStatus == http.StatusOK) {
				t.Errorf("handler reached = %v, want %v", reached, tt.wantStatus == http.StatusOK)
			}
		})
	}
}

func TestRateLimitMiddleware(t *testing.T) {
	newHandler := func(max int, window time.Duration) http.Handler {
		return middleware.RateLimitMiddleware(max, window)(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.WriteHeader(http.StatusOK)
		}))
	}
	do := func(h http.Handler, addr string) int {
		req := httptest.NewRequest(http.MethodPost, "/forgot-password", nil)
		req.RemoteAddr = addr
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, req)
		return rec.Code
	}

	t.Run("blocks after the limit", func(t *testing.T) {
		h := newHandler(3, time.Minute)
		for i := 0; i < 3; i++ {
			if got := do(h, "1.2.3.4:1000"); got != http.StatusOK {
				t.Fatalf("request %d: status = %d, want 200", i+1, got)
			}
		}
		if got := do(h, "1.2.3.4:1000"); got != http.StatusTooManyRequests {
			t.Errorf("4th request: status = %d, want 429", got)
		}
	})

	t.Run("source port does not bypass the limit", func(t *testing.T) {
		h := newHandler(1, time.Minute)
		do(h, "1.2.3.4:1000")
		if got := do(h, "1.2.3.4:2000"); got != http.StatusTooManyRequests {
			t.Errorf("same IP, new port: status = %d, want 429", got)
		}
	})

	t.Run("limits are per IP", func(t *testing.T) {
		h := newHandler(1, time.Minute)
		do(h, "1.2.3.4:1000")
		if got := do(h, "5.6.7.8:1000"); got != http.StatusOK {
			t.Errorf("other IP: status = %d, want 200", got)
		}
	})

	t.Run("window expiry allows requests again", func(t *testing.T) {
		h := newHandler(1, 30*time.Millisecond)
		do(h, "1.2.3.4:1000")
		time.Sleep(50 * time.Millisecond)
		if got := do(h, "1.2.3.4:1000"); got != http.StatusOK {
			t.Errorf("after window: status = %d, want 200", got)
		}
	})
}
