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

	/// authentification routes
	http.HandleFunc("POST /auth/register", handler.Register)
	http.HandleFunc("POST /auth/login", handler.Login)
	http.HandleFunc("GET /cards", cardHandler.ListCards)
	http.HandleFunc("GET /cards/{id}", cardHandler.GetCard)
	http.HandleFunc("POST /cards", cardHandler.CreateCard)

	if err := http.ListenAndServe(":"+port, nil); err != nil {
		log.Fatal(err)
	}

}
