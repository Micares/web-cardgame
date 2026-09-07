package service_test

import (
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
