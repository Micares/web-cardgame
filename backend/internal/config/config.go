package config

// Config holds all application configuration
type Config struct {
	DatabaseURL string
	Port        string
	Environment string
}

// LoadConfig loads configuration from environment variables
func LoadConfig() *Config {
	return &Config{
		Port:        "8080",
		Environment: "development",
	}
}
