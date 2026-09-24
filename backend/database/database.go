package database

import (
	"database/sql"
	"fmt"
	"net/url"
	"os"
	"strings"

	_ "github.com/lib/pq"
)

func buildDeploy() (string, error) {
	if raw := os.Getenv("DATABASE_URL"); raw != "" {
		parsed, err := url.Parse(raw)
		if err != nil {
			return "", fmt.Errorf("Erreur lors de l'analyse de DATABASE_URL: %w", err)
		}
		password, _ := parsed.User.Password()
		return fmt.Sprintf(
			"host=%s port=%s user=%s password=%s dbname=%s sslmode=disable",
			parsed.Hostname(),
			parsed.Port(),
			parsed.User.Username(),
			password,
			strings.TrimPrefix(parsed.Path, "/"),
		), nil
	}

	return fmt.Sprintf(
		"host=%s port=%s user=%s password=%s dbname=%s sslmode=disable",
		os.Getenv("DB_HOST"),
		os.Getenv("DB_PORT"),
		os.Getenv("DB_USER"),
		os.Getenv("DB_PASSWORD"),
		os.Getenv("DB_NAME"),
	), nil
}

func Connect() (*sql.DB, error) {
	dsn, err := buildDeploy()
	if err != nil {
		return nil, err
	}

	db, err := sql.Open("postgres", dsn)
	if err != nil {
		return nil, fmt.Errorf("Ereur à l'ouverture: %w", err)
	}

	err = db.Ping()
	if err != nil {
		return nil, fmt.Errorf("Erreur de ping: %w", err)
	}

	return db, nil
}
