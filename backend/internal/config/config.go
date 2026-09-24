package config

import (
	"log"
	"os"
	"strconv"
	"strings"
)

// holds all application configuration
type Config struct {
	DatabaseURL    string
	Port           string
	Environment    string
	AllowedOrigins []string
	AdminUserIDs   map[int64]bool
	FrontendOrigin string
	ResendAPIKey   string
	EmailFrom      string
}

// loads configuration from environment variables
func LoadConfig() *Config {
	port := os.Getenv("APP_PORT")
	if port == "" {
		port = "8080"
	}

	env := os.Getenv("ENVIRONMENT")
	if env == "" {
		env = "development"
	}

	var origins []string
	if raw := os.Getenv("FRONTEND_ORIGIN"); raw != "" {
		for _, o := range strings.Split(raw, ",") {
			if o = strings.TrimSpace(o); o != "" {
				origins = append(origins, o)
			}
		}
	}

	admins := make(map[int64]bool)
	if raw := os.Getenv("ADMIN_USER_IDS"); raw != "" {
		for _, idStr := range strings.Split(raw, ",") {
			idStr = strings.TrimSpace(idStr)
			if id, err := strconv.ParseInt(idStr, 10, 64); err == nil {
				admins[id] = true
			}
		}
	}

	frontendOrigin := ""
	if len(origins) > 0 {
		frontendOrigin = origins[0]
	}

	emailFrom := os.Getenv("EMAIL_FROM")
	if emailFrom == "" {
		emailFrom = "test@resend.dev"
		log.Println("WARNING: EMAIL_FROM not set, using default:", emailFrom)
	}

	return &Config{
		Port:           port,
		Environment:    env,
		AllowedOrigins: origins,
		AdminUserIDs:   admins,
		FrontendOrigin: frontendOrigin,
		ResendAPIKey:   os.Getenv("RESEND_API_KEY"),
		EmailFrom:      emailFrom,
	}
}
