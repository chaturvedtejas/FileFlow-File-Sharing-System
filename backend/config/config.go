package config

import (
	"fmt"
	"os"
	"path/filepath"
	"strconv"
	"strings"

	"github.com/joho/godotenv"
)

// Config holds application configuration loaded from environment variables.
type Config struct {
	Port                       string
	UploadDir                  string
	DBPath                     string
	MaxFileSizeBytes           int64
	MaxFileSizeMB              int64
	CORSAllowedOrigins         []string
	FrontendURL                string
	GinMode                    string
	JWTSecret                  []byte
	TokenLifetimeHours         int64
	MaxUserStorageMB           int64
	MaxUserFileSizeMB          int64
	MaxUserStorageBytes        int64
	MaxUserFileSizeBytes       int64
	FileExpirationHours        int64
	CleanupIntervalMinutes     int64
	AuthRateLimitPerMinute     int
	UploadRateLimitPerMinute   int
	DownloadRateLimitPerMinute int
	CookieSecure               bool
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
	jwtSecret := getEnv("JWT_SECRET", "")
	if len(jwtSecret) < 32 {
		return nil, fmt.Errorf("JWT_SECRET must be set to at least 32 characters")
	}
	if strings.Contains(originsRaw, "*") {
		return nil, fmt.Errorf("CORS_ALLOWED_ORIGINS must list explicit origins when cookie authentication is enabled")
	}

	userStorageMB := getEnvInt64("USER_MAX_STORAGE_MB", 1024)
	userFileSizeMB := getEnvInt64("USER_MAX_FILE_SIZE_MB", maxMB)
	if userStorageMB <= 0 || userFileSizeMB <= 0 {
		return nil, fmt.Errorf("USER_MAX_STORAGE_MB and USER_MAX_FILE_SIZE_MB must be positive")
	}
	if userFileSizeMB > maxMB {
		userFileSizeMB = maxMB
	}
	expirationHours := getEnvInt64("FILE_EXPIRATION_HOURS", 720)
	if expirationHours < 0 {
		return nil, fmt.Errorf("FILE_EXPIRATION_HOURS cannot be negative")
	}
	cleanupMinutes := getEnvInt64("CLEANUP_INTERVAL_MINUTES", 15)
	if cleanupMinutes <= 0 {
		return nil, fmt.Errorf("CLEANUP_INTERVAL_MINUTES must be positive")
	}
	tokenLifetimeHours := getEnvInt64("JWT_TOKEN_LIFETIME_HOURS", 24)
	if tokenLifetimeHours <= 0 {
		return nil, fmt.Errorf("JWT_TOKEN_LIFETIME_HOURS must be positive")
	}
	cookieSecure := getEnv("COOKIE_SECURE", strconv.FormatBool(ginMode == "release")) == "true"

	authRateLimit := getEnvInt64("AUTH_RATE_LIMIT_PER_MINUTE", 10)
	uploadRateLimit := getEnvInt64("UPLOAD_RATE_LIMIT_PER_MINUTE", 30)
	downloadRateLimit := getEnvInt64("DOWNLOAD_RATE_LIMIT_PER_MINUTE", 120)
	if authRateLimit <= 0 || uploadRateLimit <= 0 || downloadRateLimit <= 0 {
		return nil, fmt.Errorf("rate limits must be positive requests per minute")
	}

	return &Config{
		Port:                       port,
		UploadDir:                  absUploadDir,
		DBPath:                     absDBPath,
		MaxFileSizeMB:              maxMB,
		MaxFileSizeBytes:           maxMB * 1024 * 1024,
		CORSAllowedOrigins:         origins,
		FrontendURL:                frontendURL,
		GinMode:                    ginMode,
		JWTSecret:                  []byte(jwtSecret),
		TokenLifetimeHours:         tokenLifetimeHours,
		MaxUserStorageMB:           userStorageMB,
		MaxUserFileSizeMB:          userFileSizeMB,
		MaxUserStorageBytes:        userStorageMB * 1024 * 1024,
		MaxUserFileSizeBytes:       userFileSizeMB * 1024 * 1024,
		FileExpirationHours:        expirationHours,
		CleanupIntervalMinutes:     cleanupMinutes,
		AuthRateLimitPerMinute:     int(authRateLimit),
		UploadRateLimitPerMinute:   int(uploadRateLimit),
		DownloadRateLimitPerMinute: int(downloadRateLimit),
		CookieSecure:               cookieSecure,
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
