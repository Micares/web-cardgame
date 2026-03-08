package middleware

import "net/http"

// Middleware is a function type for HTTP middleware
type Middleware func(http.Handler) http.Handler

// Chain applies middleware in order
func Chain(handler http.Handler, middlewares ...Middleware) http.Handler {
	for i := len(middlewares) - 1; i >= 0; i-- {
		handler = middlewares[i](handler)
	}
	return handler
}
