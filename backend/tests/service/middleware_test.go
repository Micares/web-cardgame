package service_test

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"

	"github.com/Micares/web-cardgame/internal/middleware"
)

const testSecret = "unit-test-secret"

func signHS256(t *testing.T, claims jwt.MapClaims) string {
	t.Helper()
	tok := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	s, err := tok.SignedString([]byte(testSecret))
	if err != nil {
		t.Fatalf("sign: %v", err)
	}
	return s
}

func TestParseJWT(t *testing.T) {
	t.Setenv("JWT_SECRET", testSecret)

	future := time.Now().Add(time.Hour).Unix()
	past := time.Now().Add(-time.Hour).Unix()

	noneAlg := jwt.NewWithClaims(jwt.SigningMethodNone, jwt.MapClaims{"userID": 1})
	noneToken, _ := noneAlg.SignedString(jwt.UnsafeAllowNoneSignatureType)

	otherSecret := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{"userID": 1})
	wrongSecretToken, _ := otherSecret.SignedString([]byte("not-the-secret"))

	tests := []struct {
		name    string
		token   string
		wantID  int64
		wantErr bool
	}{
		{"valid token returns userID", signHS256(t, jwt.MapClaims{"userID": 77, "exp": future}), 77, false},
		{"expired token is rejected", signHS256(t, jwt.MapClaims{"userID": 1, "exp": past}), 0, true},
		{"wrong secret is rejected", wrongSecretToken, 0, true},
		{"non-HMAC algorithm is rejected", noneToken, 0, true},
		{"missing userID claim is rejected", signHS256(t, jwt.MapClaims{"exp": future}), 0, true},
		{"garbage string is rejected", "not.a.jwt", 0, true},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := middleware.ParseJWT(tt.token)
			if tt.wantErr != (err != nil) {
				t.Fatalf("err = %v, wantErr %v", err, tt.wantErr)
			}
			if !tt.wantErr && got != tt.wantID {
				t.Errorf("userID = %d, want %d", got, tt.wantID)
			}
		})
	}
}

func TestAuthMiddleware(t *testing.T) {
	t.Setenv("JWT_SECRET", testSecret)

	var seenUserID int64
	var reached bool
	protected := middleware.AuthMiddleware(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		reached = true
		if v, ok := r.Context().Value(middleware.UserIDKey).(int64); ok {
			seenUserID = v
		}
		w.WriteHeader(http.StatusOK)
	}))

	validToken := signHS256(t, jwt.MapClaims{"userID": 42, "exp": time.Now().Add(time.Hour).Unix()})

	tests := []struct {
		name        string
		header      string
		wantStatus  int
		wantReached bool
	}{
		{"valid bearer token passes through", "Bearer " + validToken, http.StatusOK, true},
		{"missing header is 401", "", http.StatusUnauthorized, false},
		{"malformed header is 401", "Token abc", http.StatusUnauthorized, false},
		{"bearer prefix is case-insensitive", "bearer " + validToken, http.StatusOK, true},
		{"invalid token is 401", "Bearer garbage", http.StatusUnauthorized, false},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			reached, seenUserID = false, 0
			req := httptest.NewRequest(http.MethodGet, "/me", nil)
			if tt.header != "" {
				req.Header.Set("Authorization", tt.header)
			}
			rec := httptest.NewRecorder()
			protected.ServeHTTP(rec, req)

			if rec.Code != tt.wantStatus || reached != tt.wantReached {
				t.Fatalf("status = %d, reached = %v, want %d/%v", rec.Code, reached, tt.wantStatus, tt.wantReached)
			}
			if tt.wantReached && seenUserID != 42 {
				t.Errorf("context userID = %d, want 42", seenUserID)
			}
		})
	}
}

func TestCORSMiddleware(t *testing.T) {
	next := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(http.StatusOK) })

	tests := []struct {
		name           string
		allowedOrigins []string
		origin         string
		wantEchoed     bool
	}{
		{"allowed origin is echoed back", []string{"https://app.example"}, "https://app.example", true},
		{"disallowed origin gets no CORS headers", []string{"https://app.example"}, "https://evil.example", false},
		{"permissive mode echoes any origin", nil, "https://whoever.example", true},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			h := middleware.NewCORSMiddleware(tt.allowedOrigins)(next)
			req := httptest.NewRequest(http.MethodGet, "/", nil)
			req.Header.Set("Origin", tt.origin)
			rec := httptest.NewRecorder()
			h.ServeHTTP(rec, req)

			got := rec.Header().Get("Access-Control-Allow-Origin")
			if tt.wantEchoed && got != tt.origin {
				t.Errorf("Allow-Origin = %q, want %q", got, tt.origin)
			}
			if !tt.wantEchoed && got != "" {
				t.Errorf("Allow-Origin = %q, want empty", got)
			}
		})
	}

	t.Run("preflight OPTIONS short-circuits with 204", func(t *testing.T) {
		reached := false
		h := middleware.NewCORSMiddleware(nil)(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { reached = true }))
		req := httptest.NewRequest(http.MethodOptions, "/", nil)
		req.Header.Set("Origin", "https://anything.example")
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, req)

		if rec.Code != http.StatusNoContent {
			t.Errorf("status = %d, want 204", rec.Code)
		}
		if reached {
			t.Error("preflight should not reach the next handler")
		}
	})
}

func TestChainAppliesInOrder(t *testing.T) {
	var order []string
	mk := func(tag string) middleware.Middleware {
		return func(next http.Handler) http.Handler {
			return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				order = append(order, tag)
				next.ServeHTTP(w, r)
			})
		}
	}
	final := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { order = append(order, "handler") })

	middleware.Chain(final, mk("first"), mk("second")).ServeHTTP(
		httptest.NewRecorder(), httptest.NewRequest(http.MethodGet, "/", nil))

	want := []string{"first", "second", "handler"}
	if len(order) != len(want) {
		t.Fatalf("order = %v, want %v", order, want)
	}
	for i := range want {
		if order[i] != want[i] {
			t.Errorf("order[%d] = %q, want %q", i, order[i], want[i])
		}
	}
}
