package config

import (
	"os"
	"path/filepath"
	"strconv"
	"strings"

	"github.com/joho/godotenv"
)

// Config holds application configuration loaded from environment variables.
type Config struct {
	Port               string
	UploadDir          string
	DBPath             string
	MaxFileSizeBytes   int64
	MaxFileSizeMB      int64
	CORSAllowedOrigins []string
	FrontendURL        string
	GinMode            string
}

// Load reads optional .env configuration and environment variables with safe defaults.
func Load() (*Config, error) {
	_ = godotenv.Load()

	port := getEnv("PORT", "8080")
	uploadDir := getEnv("UPLOAD_DIR", "./uploads")
	dbPath := getEnv("DB_PATH", "./fileflow.db")
	maxMB := getEnvInt64("MAX_FILE_SIZE_MB", 100)
	if maxMB <= 0 {
		maxMB = 100
	}

	absUploadDir, err := filepath.Abs(uploadDir)
	if err != nil {
		return nil, err
	}

	absDBPath, err := filepath.Abs(dbPath)
	if err != nil {
		return nil, err
	}

	originsRaw := getEnv("CORS_ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
	var origins []string
	for _, o := range strings.Split(originsRaw, ",") {
		trimmed := strings.TrimSpace(o)
		if trimmed != "" {
			origins = append(origins, strings.TrimRight(trimmed, "/"))
		}
	}

	frontendURL := strings.TrimRight(getEnv("FRONTEND_URL", "http://localhost:5173"), "/")
	ginMode := getEnv("GIN_MODE", "debug")

	return &Config{
		Port:               port,
		UploadDir:          absUploadDir,
		DBPath:             absDBPath,
		MaxFileSizeMB:      maxMB,
		MaxFileSizeBytes:   maxMB * 1024 * 1024,
		CORSAllowedOrigins: origins,
		FrontendURL:        frontendURL,
		GinMode:            ginMode,
	}, nil
}

func getEnv(key, fallback string) string {
	if val := strings.TrimSpace(os.Getenv(key)); val != "" {
		return val
	}
	return fallback
}

func getEnvInt64(key string, fallback int64) int64 {
	raw := strings.TrimSpace(os.Getenv(key))
	if raw == "" {
		return fallback
	}
	parsed, err := strconv.ParseInt(raw, 10, 64)
	if err != nil {
		return fallback
	}
	return parsed
}
