package middleware

import (
	"net/http"

	"github.com/Micares/web-cardgame/internal/repository"
)

// RequireAdmin builds a middleware that rejects non-admin callers with 403.
func RequireAdmin(repo repository.Repository, adminIDs map[int64]bool) Middleware {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			userID, ok := r.Context().Value(UserIDKey).(int64)
			if !ok {
				http.Error(w, "unauthorized", http.StatusUnauthorized)
				return
			}
			if !isAdmin(repo, adminIDs, userID) {
				http.Error(w, "forbidden: admin only", http.StatusForbidden)
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}

func isAdmin(repo repository.Repository, adminIDs map[int64]bool, userID int64) bool {
	if adminIDs[userID] {
		return true
	}
	user, err := repo.GetUserByID(userID)
	if err != nil {
		return false
	}
	return user.Role == "admin"
}
