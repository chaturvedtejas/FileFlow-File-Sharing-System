package handlers

import (
	"database/sql"
	"net/http"
	"time"

	"fileflow/config"
	"fileflow/services"

	"github.com/gin-gonic/gin"
)

// HealthHandler reports backend, database, and storage readiness.
type HealthHandler struct {
	db  *sql.DB
	svc *services.FileService
	cfg *config.Config
}

// NewHealthHandler creates a new HealthHandler.
func NewHealthHandler(db *sql.DB, svc *services.FileService, cfg *config.Config) *HealthHandler {
	return &HealthHandler{db: db, svc: svc, cfg: cfg}
}

// Check handles GET /api/health.
func (h *HealthHandler) Check(c *gin.Context) {
	dbStatus := "ok"
	if err := h.db.Ping(); err != nil {
		dbStatus = "error"
	}

	storageStatus := "ok"
	if err := h.svc.CheckStorageWritable(); err != nil {
		storageStatus = "error"
	}

	overall := "healthy"
	code := http.StatusOK
	if dbStatus != "ok" || storageStatus != "ok" {
		overall = "degraded"
		code = http.StatusServiceUnavailable
	}

	c.JSON(code, gin.H{
		"status":                         overall,
		"service":                        "FileFlow API",
		"database":                       dbStatus,
		"storage":                        storageStatus,
		"max_file_size_mb":               h.cfg.MaxFileSizeMB,
		"max_file_size_bytes":            h.cfg.MaxFileSizeBytes,
		"max_user_storage_mb":            h.cfg.MaxUserStorageMB,
		"max_user_file_size_mb":          h.cfg.MaxUserFileSizeMB,
		"file_expiration_hours":          h.cfg.FileExpirationHours,
		"cleanup_interval_minutes":       h.cfg.CleanupIntervalMinutes,
		"auth_rate_limit_per_minute":     h.cfg.AuthRateLimitPerMinute,
		"upload_rate_limit_per_minute":   h.cfg.UploadRateLimitPerMinute,
		"download_rate_limit_per_minute": h.cfg.DownloadRateLimitPerMinute,
		"timestamp":                      time.Now().UTC().Format(time.RFC3339),
	})
}
