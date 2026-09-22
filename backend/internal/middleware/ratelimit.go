package middleware

import (
	"net"
	"net/http"
	"sync"
	"time"
)

// NewRateLimitMiddleware returns a minimal in-memory per-IP rate limiter:
// at most maxRequests within window, sliding by simply discarding requests
// older than window on every check. Deliberately simple - proportionate for
// a handful of sensitive public endpoints (e.g. forgot-password), not a
// general abuse-prevention system. Not shared across server instances.
func RateLimitMiddleware(maxRequests int, window time.Duration) Middleware {
	var mu sync.Mutex
	hits := make(map[string][]time.Time)

	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			key := clientIP(r)
			now := time.Now()

			mu.Lock()
			recent := hits[key][:0]
			for _, t := range hits[key] {
				if now.Sub(t) < window {
					recent = append(recent, t)
				}
			}
			if len(recent) >= maxRequests {
				hits[key] = recent
				mu.Unlock()
				http.Error(w, "too many requests, try again later", http.StatusTooManyRequests)
				return
			}
			hits[key] = append(recent, now)
			mu.Unlock()

			next.ServeHTTP(w, r)
		})
	}
}

// clientIP strips the ephemeral source port from RemoteAddr - without this,
// every request (even from the same client) gets a different key, since a
// new TCP connection usually means a new source port, and the limiter would
// never actually trigger.
func clientIP(r *http.Request) string {
	if fwd := r.Header.Get("X-Forwarded-For"); fwd != "" {
		return fwd
	}
	if host, _, err := net.SplitHostPort(r.RemoteAddr); err == nil {
		return host
	}
	return r.RemoteAddr
}
