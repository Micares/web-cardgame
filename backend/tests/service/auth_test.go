package service_test

import (
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"

	"github.com/Micares/web-cardgame/internal/services"
)

func TestHashAndCheckPassword(t *testing.T) {
	s := &services.AuthService{}

	hash, err := s.HashPassword("secret_invasion")
	if err != nil {
		t.Fatalf("HashPassword: %v", err)
	}
	if hash == "secret_invasion" {
		t.Fatal("password stored in plaintext")
	}

	if !s.CheckPassword("secret_invasion", hash) {
		t.Error("CheckPassword rejected the correct password")
	}
	if s.CheckPassword("marvel", hash) {
		t.Error("CheckPassword accepted a wrong password")
	}
}

func TestHashPasswordRandom(t *testing.T) {
	s := &services.AuthService{}
	h1, _ := s.HashPassword("same")
	h2, _ := s.HashPassword("same")
	if h1 == h2 {
		t.Error("two hashes of the same password are identical, no random salt was used")
	}
}

func TestGenerateTokenCarriesUserIDAndExpiry(t *testing.T) {
	t.Setenv("JWT_SECRET", "test-secret")
	s := &services.AuthService{}

	tokenString, err := s.GenerateToken(1234)
	if err != nil {
		t.Fatalf("GenerateToken: %v", err)
	}

	parsed, err := jwt.Parse(tokenString, func(*jwt.Token) (interface{}, error) {
		return []byte("test-secret"), nil
	})
	if err != nil || !parsed.Valid {
		t.Fatalf("token did not parse/validate: %v", err)
	}

	claims := parsed.Claims.(jwt.MapClaims)
	if got := int64(claims["userID"].(float64)); got != 1234 {
		t.Errorf("userID claim = %d, should be 1234", got)
	}
	exp, err := claims.GetExpirationTime()
	if err != nil || exp == nil {
		t.Fatalf("no exp claim: %v", err)
	}
	if d := time.Until(exp.Time); d <= 0 || d > 24*time.Hour+time.Minute {
		t.Errorf("exp is %v from now, should be 24h", d)
	}
}

func TestGenerateTokenRejected(t *testing.T) {
	t.Setenv("JWT_SECRET", "real")
	s := &services.AuthService{}
	tokenString, _ := s.GenerateToken(1)

	_, err := jwt.Parse(tokenString, func(*jwt.Token) (interface{}, error) {
		return []byte("attacker"), nil
	})
	if err == nil {
		t.Error("token verified under the wrong secret")
	}
}

func TestGenerateOpaqueTokenIsRandomAndURLSafe(t *testing.T) {
	s := &services.AuthService{}
	seen := make(map[string]bool)

	for i := 0; i < 100; i++ {
		token, err := s.GenerateOpaqueToken()
		if err != nil {
			t.Fatalf("GenerateOpaqueToken: %v", err)
		}
		if token == "" {
			t.Fatal("token is empty")
		}
		if seen[token] {
			t.Fatalf("token collision after %d calls: %q", i, token)
		}
		seen[token] = true
		for _, r := range token {
			if r == '+' || r == '/' || r == '=' {
				t.Fatalf("token %q contains non-URL-safe base64 character %q", token, r)
			}
		}
	}
}

func TestHashTokenIsDeterministicAndDistinct(t *testing.T) {
	s := &services.AuthService{}

	if s.HashToken("same-token") != s.HashToken("same-token") {
		t.Error("HashToken is not deterministic")
	}
	if s.HashToken("token-a") == s.HashToken("token-b") {
		t.Error("different tokens hashed to the same value")
	}
	if s.HashToken("plaintext-token") == "plaintext-token" {
		t.Error("HashToken returned the input unchanged")
	}
}
