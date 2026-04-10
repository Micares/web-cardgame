package main

import (
	"fmt"
	"log"
	"net/http"
	"os"

	database "github.com/Micares/web-cardgame/database"
	handlers "github.com/Micares/web-cardgame/internal/handlers"
	middleware "github.com/Micares/web-cardgame/internal/middleware"
	"github.com/Micares/web-cardgame/internal/repository"
	"github.com/Micares/web-cardgame/internal/services"
	game "github.com/Micares/web-cardgame/internal/websocket"
	"github.com/joho/godotenv"
)

func main() {
	// Charge le .env
	if err := godotenv.Load("../.env"); err != nil {
		log.Println("Pas de fichier .env trouvé")
	}

	port := os.Getenv("APP_PORT")
	if port == "" {
		port = "8080"
	}

	db, err := database.Connect()
	if err != nil {
		log.Fatal("Erreur de connexion à la base de données:", err)
	} else {
		log.Println("Connexion à la base de données réussie")
	}
	defer db.Close()

	fmt.Printf("Serveur démarré sur le port %s\n", port)

	/// Initialization of repository, services and handlers
	repo := repository.NewPostgresRepository(db)
	authService := &services.AuthService{}
	handler := handlers.NewAuthHandler(repo, authService)
	cardHandler := handlers.NewCardHandler(repo)
	gameHandler := handlers.NewGameHandler(repo)
	deckHandler := handlers.NewDeckHandler(repo)

	hub := game.NewHub()
	go hub.Run()
	wsHandler := handlers.NewWebSocketHandler(hub)

//Routes publiques
http.HandleFunc("POST /auth/register", handler.Register)
http.HandleFunc("POST /auth/login", handler.Login)

http.HandleFunc("GET /cards", cardHandler.ListCards)
http.HandleFunc("GET /cards/{id}", cardHandler.GetCard)

http.HandleFunc("GET /games/{id}", gameHandler.GetGame)
http.HandleFunc("GET /games/{id}/players", gameHandler.GetPlayers)

http.HandleFunc("GET /decks/{id}", deckHandler.GetDeck)
http.HandleFunc("GET /decks/{id}/cards", deckHandler.ListCards)

http.HandleFunc("GET /ws/{id_room}", wsHandler.ServeWS)


// Routes protégées
http.Handle("POST /cards/create",middleware.Chain(
		http.HandlerFunc(cardHandler.CreateCard),middleware.AuthMiddleware,
	),
)

http.Handle("POST /games/create",middleware.Chain(
		http.HandlerFunc(gameHandler.CreateGame),middleware.AuthMiddleware,
	),
)
http.Handle("POST /games/{id}/join",middleware.Chain(
		http.HandlerFunc(gameHandler.JoinGame),middleware.AuthMiddleware,
	),
)
http.Handle("POST /games/{id}/status",middleware.Chain(
		http.HandlerFunc(gameHandler.UpdateStatus),middleware.AuthMiddleware,
	),
)
http.Handle("POST /games/{id}/set_deck/{user_id}",middleware.Chain(
		http.HandlerFunc(gameHandler.SetPlayerDeck),middleware.AuthMiddleware,
	),
)

http.Handle("POST /decks/create",middleware.Chain(
		http.HandlerFunc(deckHandler.CreateDeck),middleware.AuthMiddleware,
	),
)
http.Handle("GET /decks",middleware.Chain(
		http.HandlerFunc(deckHandler.ListDecks),middleware.AuthMiddleware,
	),
)
http.Handle("DELETE /decks/{id}",middleware.Chain(
		http.HandlerFunc(deckHandler.DeleteDeck),middleware.AuthMiddleware,
	),
)
http.Handle("POST /decks/{id}/cards",middleware.Chain(
		http.HandlerFunc(deckHandler.SetCardQuantity),middleware.AuthMiddleware,
	),
)
http.Handle("DELETE /decks/{id}/cards/{card_id}",middleware.Chain(
		http.HandlerFunc(deckHandler.RemoveCard),middleware.AuthMiddleware,
	),
)

	if err := http.ListenAndServe(":"+port, nil); err != nil {
		log.Fatal(err)
	}

}
