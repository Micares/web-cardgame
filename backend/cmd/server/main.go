package main

import (
	"fmt"
	"log"
	"net/http"
	"os"

	database "github.com/Micares/web-cardgame/database"
	handlers "github.com/Micares/web-cardgame/internal/handlers"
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

	/// authentification routes
	http.HandleFunc("POST /auth/register", handler.Register)
	http.HandleFunc("POST /auth/login", handler.Login)

	http.HandleFunc("GET /cards", cardHandler.ListCards)
	http.HandleFunc("GET /cards/{id}", cardHandler.GetCard)
	http.HandleFunc("POST /cards/create", cardHandler.CreateCard)

	http.HandleFunc("POST /games/create", gameHandler.CreateGame)
	http.HandleFunc("GET /games/{id}", gameHandler.GetGame)
	http.HandleFunc("POST /games/{id}/join", gameHandler.JoinGame)
	http.HandleFunc("POST /games/{id}/status", gameHandler.UpdateStatus)
	http.HandleFunc("POST /games/{id}/set_deck/{user_id}", gameHandler.SetPlayerDeck)
	http.HandleFunc("GET /games/{id}/players", gameHandler.GetPlayers)

	http.HandleFunc("POST /decks/create", deckHandler.CreateDeck)
	http.HandleFunc("GET /decks/{id}", deckHandler.GetDeck)
	http.HandleFunc("GET /decks", deckHandler.ListDecks)
	http.HandleFunc("DELETE /decks/{id}", deckHandler.DeleteDeck)
	http.HandleFunc("GET /decks/{id}/cards", deckHandler.ListCards)
	http.HandleFunc("POST /decks/{id}/cards", deckHandler.SetCardQuantity)
	http.HandleFunc("DELETE /decks/{id}/cards/{card_id}", deckHandler.RemoveCard)

	http.HandleFunc("GET /ws/{id_room}", wsHandler.ServeWS)

	if err := http.ListenAndServe(":"+port, nil); err != nil {
		log.Fatal(err)
	}

}
