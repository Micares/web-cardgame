package main

import (
	"database/sql"
	"fmt"
	"log"
	"net/http"
	"time"

	database "github.com/Micares/web-cardgame/database"
	"github.com/Micares/web-cardgame/internal/config"
	handlers "github.com/Micares/web-cardgame/internal/handlers"
	middleware "github.com/Micares/web-cardgame/internal/middleware"
	"github.com/Micares/web-cardgame/internal/repository"
	"github.com/Micares/web-cardgame/internal/services"
	game "github.com/Micares/web-cardgame/internal/websocket"
	"github.com/joho/godotenv"
)

// TODO: add a better way to handle stale ongoing games on server restart.
func terminateOngoingGames(conn *sql.DB) {
	res, err := conn.Exec(`UPDATE games SET status = 'finished', ended_at = NOW() WHERE status = 'ongoing'`)
	if err != nil {
		log.Println("startup: could not terminate stale ongoing games:", err)
		return
	}
	if n, err := res.RowsAffected(); err == nil && n > 0 {
		log.Printf("startup: force-finished %d game(s) left ongoing from before restart", n)
	}
}

func main() {
	// Charge le .env
	if err := godotenv.Load(".env"); err != nil {
		log.Println("Pas de fichier .env trouvé")
	}

	cfg := config.LoadConfig()
	port := cfg.Port

	db, err := database.Connect()
	if err != nil {
		log.Fatal("Erreur de connexion à la base de données:", err)
	} else {
		log.Println("Connexion à la base de données réussie")
	}
	defer db.Close()

	terminateOngoingGames(db)

	fmt.Printf("Serveur démarré sur le port %s\n", port)

	/// Initialization of repository, services and handlers
	repo := repository.NewPostgresRepository(db)
	authService := &services.AuthService{}
	emailService := services.NewEmailService(cfg.ResendAPIKey, cfg.EmailFrom, cfg.FrontendOrigin)
	handler := handlers.NewAuthHandler(repo, authService, emailService)
	imageStore, err := services.NewImageStore()
	if err != nil {
		log.Println("storage: could not initialize image storage:", err)
	}
	cardHandler := handlers.NewCardHandler(repo, imageStore)
	userHandler := handlers.NewUserHandler(repo, imageStore, authService)
	deckHandler := handlers.NewDeckHandler(repo)
	keywordHandler := handlers.NewKeywordHandler(repo)
	effectHandler := handlers.NewEffectHandler(repo)
	friendHandler := handlers.NewFriendHandler(repo)
	messageHandler := handlers.NewMessageHandler(repo)
	announcementHandler := handlers.NewAnnouncementHandler(repo)

	hub := game.NewHub(repo)
	go hub.Run()
	gameHandler := handlers.NewGameHandler(repo, hub)
	if botUserID, err := handlers.EnsureBotUser(repo); err != nil {
		log.Println("bot: disabled, could not set up the bot account:", err)
	} else {
		gameHandler.SetBotUserID(botUserID)
		deckHandler.SetBotUserID(botUserID)
	}
	wsHandler := handlers.NewWebSocketHandler(hub, cfg.AllowedOrigins)

	cors := middleware.NewCORSMiddleware(cfg.AllowedOrigins)
	forgotPasswordRateLimit := middleware.RateLimitMiddleware(5, 15*time.Minute)
	requireAdmin := middleware.RequireAdmin(repo, cfg.AdminUserIDs)

	http.Handle("OPTIONS /", cors(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {})))

	// Routes publiques (toujours passées par CORS pour que le préflight du navigateur fonctionne)
	http.Handle("POST /auth/register", middleware.Chain(http.HandlerFunc(handler.Register), cors))
	http.Handle("POST /auth/login", middleware.Chain(http.HandlerFunc(handler.Login), cors))
	http.Handle("POST /auth/forgot-password", middleware.Chain(
		http.HandlerFunc(handler.ForgotPassword), cors, forgotPasswordRateLimit,
	))
	http.Handle("POST /auth/reset-password", middleware.Chain(http.HandlerFunc(handler.ResetPassword), cors))
	http.Handle("POST /auth/verify-email", middleware.Chain(http.HandlerFunc(handler.VerifyEmail), cors))

	http.Handle("GET /cards", middleware.Chain(http.HandlerFunc(cardHandler.ListCards), cors))
	http.Handle("GET /cards/{id}", middleware.Chain(http.HandlerFunc(cardHandler.GetCard), cors))

	http.Handle("GET /games/{id}", middleware.Chain(http.HandlerFunc(gameHandler.GetGame), cors))
	http.Handle("GET /games/{id}/players", middleware.Chain(http.HandlerFunc(gameHandler.GetPlayers), cors))

	http.Handle("GET /keywords", middleware.Chain(http.HandlerFunc(keywordHandler.ListKeywords), cors))
	http.Handle("GET /effects", middleware.Chain(http.HandlerFunc(effectHandler.ListEffects), cors))
	http.Handle("GET /announcements", middleware.Chain(http.HandlerFunc(announcementHandler.ListAnnouncements), cors))
	http.Handle("GET /announcements/active", middleware.Chain(http.HandlerFunc(announcementHandler.ListActiveAnnouncements), cors))

	http.Handle("GET /ws/{id_room}", middleware.Chain(http.HandlerFunc(wsHandler.ServeWS), cors))
	http.Handle("GET /ws/me", middleware.Chain(http.HandlerFunc(wsHandler.ServeChatWS), cors))

	// Routes protégées (CORS puis JWT)
	http.Handle("POST /cards/create", middleware.Chain(
		http.HandlerFunc(cardHandler.CreateCard), cors, middleware.AuthMiddleware, requireAdmin,
	))
	http.Handle("PUT /cards/{id}", middleware.Chain(
		http.HandlerFunc(cardHandler.UpdateCard), cors, middleware.AuthMiddleware, requireAdmin,
	))
	http.Handle("POST /cards/{id}/illustration", middleware.Chain(
		http.HandlerFunc(cardHandler.UploadCardIllustration), cors, middleware.AuthMiddleware, requireAdmin,
	))
	http.Handle("POST /cards/{id}/sound", middleware.Chain(
		http.HandlerFunc(cardHandler.UploadCardSound), cors, middleware.AuthMiddleware, requireAdmin,
	))
	http.Handle("POST /cards/{id}/keywords", middleware.Chain(
		http.HandlerFunc(cardHandler.AddCardKeyword), cors, middleware.AuthMiddleware, requireAdmin,
	))
	http.Handle("DELETE /cards/{id}/keywords/{keyword_id}", middleware.Chain(
		http.HandlerFunc(cardHandler.RemoveCardKeyword), cors, middleware.AuthMiddleware, requireAdmin,
	))
	http.Handle("POST /cards/{id}/effects", middleware.Chain(
		http.HandlerFunc(cardHandler.AddCardEffect), cors, middleware.AuthMiddleware, requireAdmin,
	))
	http.Handle("PUT /cards/{id}/effects/{card_effect_id}", middleware.Chain(
		http.HandlerFunc(cardHandler.UpdateCardEffect), cors, middleware.AuthMiddleware, requireAdmin,
	))
	http.Handle("DELETE /cards/{id}/effects/{card_effect_id}", middleware.Chain(
		http.HandlerFunc(cardHandler.RemoveCardEffect), cors, middleware.AuthMiddleware, requireAdmin,
	))

	http.Handle("POST /games/create", middleware.Chain(
		http.HandlerFunc(gameHandler.CreateGame), cors, middleware.AuthMiddleware,
	))
	http.Handle("POST /games/join", middleware.Chain(
		http.HandlerFunc(gameHandler.JoinGame), cors, middleware.AuthMiddleware,
	))
	http.Handle("POST /games/{id}/status", middleware.Chain(
		http.HandlerFunc(gameHandler.UpdateStatus), cors, middleware.AuthMiddleware,
	))
	http.Handle("POST /games/{id}/set_deck/{user_id}", middleware.Chain(
		http.HandlerFunc(gameHandler.SetPlayerDeck), cors, middleware.AuthMiddleware,
	))
	http.Handle("PUT /games/{id}/settings", middleware.Chain(
		http.HandlerFunc(gameHandler.UpdateSettings), cors, middleware.AuthMiddleware,
	))
	http.Handle("GET /games/active", middleware.Chain(
		http.HandlerFunc(gameHandler.GetActiveGame), cors, middleware.AuthMiddleware,
	))
	http.Handle("POST /matchmaking/join", middleware.Chain(
		http.HandlerFunc(gameHandler.JoinMatchmaking), cors, middleware.AuthMiddleware,
	))
	http.Handle("POST /matchmaking/leave", middleware.Chain(
		http.HandlerFunc(gameHandler.LeaveMatchmaking), cors, middleware.AuthMiddleware,
	))
	http.Handle("GET /matchmaking/status", middleware.Chain(
		http.HandlerFunc(gameHandler.MatchmakingStatus), cors, middleware.AuthMiddleware,
	))
	http.Handle("POST /matchmaking/bot", middleware.Chain(
		http.HandlerFunc(gameHandler.PlayBot), cors, middleware.AuthMiddleware,
	))
	http.Handle("GET /matchmaking/history", middleware.Chain(
		http.HandlerFunc(gameHandler.MatchHistory), cors, middleware.AuthMiddleware,
	))

	http.Handle("POST /decks/create", middleware.Chain(
		http.HandlerFunc(deckHandler.CreateDeck), cors, middleware.AuthMiddleware,
	))
	http.Handle("GET /decks", middleware.Chain(
		http.HandlerFunc(deckHandler.ListDecks), cors, middleware.AuthMiddleware,
	))
	http.Handle("GET /decks/{id}", middleware.Chain(
		http.HandlerFunc(deckHandler.GetDeck), cors, middleware.AuthMiddleware,
	))
	http.Handle("DELETE /decks/{id}", middleware.Chain(
		http.HandlerFunc(deckHandler.DeleteDeck), cors, middleware.AuthMiddleware,
	))
	http.Handle("GET /decks/{id}/cards", middleware.Chain(
		http.HandlerFunc(deckHandler.ListCards), cors, middleware.AuthMiddleware,
	))
	http.Handle("POST /decks/{id}/cards", middleware.Chain(
		http.HandlerFunc(deckHandler.SetCardQuantity), cors, middleware.AuthMiddleware,
	))
	http.Handle("PUT /decks/{id}/cards", middleware.Chain(
		http.HandlerFunc(deckHandler.SetDeckCards), cors, middleware.AuthMiddleware,
	))
	http.Handle("DELETE /decks/{id}/cards/{card_id}", middleware.Chain(
		http.HandlerFunc(deckHandler.RemoveCard), cors, middleware.AuthMiddleware,
	))

	http.Handle("GET /friends", middleware.Chain(
		http.HandlerFunc(friendHandler.ListFriends), cors, middleware.AuthMiddleware,
	))
	http.Handle("GET /friends/requests", middleware.Chain(
		http.HandlerFunc(friendHandler.ListFriendRequests), cors, middleware.AuthMiddleware,
	))
	http.Handle("POST /friends/requests", middleware.Chain(
		http.HandlerFunc(friendHandler.SendFriendRequest), cors, middleware.AuthMiddleware,
	))
	http.Handle("POST /friends/requests/{user_id}/accept", middleware.Chain(
		http.HandlerFunc(friendHandler.AcceptFriendRequest), cors, middleware.AuthMiddleware,
	))
	http.Handle("DELETE /friends/{user_id}", middleware.Chain(
		http.HandlerFunc(friendHandler.RemoveFriend), cors, middleware.AuthMiddleware,
	))
	http.Handle("GET /users/search", middleware.Chain(
		http.HandlerFunc(friendHandler.SearchUsers), cors, middleware.AuthMiddleware,
	))
	http.Handle("GET /users/{id}", middleware.Chain(
		http.HandlerFunc(userHandler.GetUserProfile), cors, middleware.AuthMiddleware,
	))
	http.Handle("POST /users/me/avatar", middleware.Chain(
		http.HandlerFunc(userHandler.UploadAvatar), cors, middleware.AuthMiddleware,
	))
	http.Handle("PATCH /users/me", middleware.Chain(
		http.HandlerFunc(userHandler.UpdateProfile), cors, middleware.AuthMiddleware,
	))
	http.Handle("DELETE /users/me", middleware.Chain(
		http.HandlerFunc(userHandler.DeleteAccount), cors, middleware.AuthMiddleware,
	))
	http.Handle("GET /users/me/export", middleware.Chain(
		http.HandlerFunc(userHandler.ExportData), cors, middleware.AuthMiddleware,
	))
	http.Handle("POST /users/me/password", middleware.Chain(
		http.HandlerFunc(userHandler.ChangePassword), cors, middleware.AuthMiddleware,
	))
	http.Handle("POST /auth/resend-verification", middleware.Chain(
		http.HandlerFunc(handler.ResendVerification), cors, middleware.AuthMiddleware,
	))

	http.Handle("GET /messages/{user_id}", middleware.Chain(
		http.HandlerFunc(messageHandler.ListConversation), cors, middleware.AuthMiddleware,
	))

	http.Handle("POST /announcements", middleware.Chain(
		http.HandlerFunc(announcementHandler.CreateAnnouncement), cors, middleware.AuthMiddleware, requireAdmin,
	))
	http.Handle("POST /announcements/{id}/deactivate", middleware.Chain(
		http.HandlerFunc(announcementHandler.DeactivateAnnouncement), cors, middleware.AuthMiddleware, requireAdmin,
	))

	// Decks played by the bot, managed by admins.
	http.Handle("GET /admin/bot/decks", middleware.Chain(
		http.HandlerFunc(deckHandler.ListBotDecks), cors, middleware.AuthMiddleware, requireAdmin,
	))
	http.Handle("POST /admin/bot/decks", middleware.Chain(
		http.HandlerFunc(deckHandler.CreateBotDeck), cors, middleware.AuthMiddleware, requireAdmin,
	))
	http.Handle("GET /admin/bot/decks/{id}", middleware.Chain(
		http.HandlerFunc(deckHandler.GetBotDeck), cors, middleware.AuthMiddleware, requireAdmin,
	))
	http.Handle("PUT /admin/bot/decks/{id}/cards", middleware.Chain(
		http.HandlerFunc(deckHandler.SetBotDeckCards), cors, middleware.AuthMiddleware, requireAdmin,
	))
	http.Handle("DELETE /admin/bot/decks/{id}", middleware.Chain(
		http.HandlerFunc(deckHandler.DeleteBotDeck), cors, middleware.AuthMiddleware, requireAdmin,
	))

	if err := http.ListenAndServe(":"+port, nil); err != nil {
		log.Fatal(err)
	}

}
