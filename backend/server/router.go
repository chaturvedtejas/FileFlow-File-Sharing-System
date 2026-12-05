package server

import (
	"database/sql"
	"time"

	"fileflow/config"
	"fileflow/database"
	"fileflow/handlers"
	"fileflow/middleware"
	"fileflow/services"

	"github.com/gin-gonic/gin"
)

func NewRouter(cfg *config.Config, sqlDB *sql.DB) (*gin.Engine, *services.FileService) {
	gin.SetMode(cfg.GinMode)
	fileRepo := database.NewFileRepository(sqlDB)
	userRepo := database.NewUserRepository(sqlDB)
	fileService := services.NewFileService(fileRepo, cfg)

	router := gin.New()
	router.Use(gin.Logger(), gin.Recovery())
	router.Use(middleware.SecurityHeaders())
	router.Use(middleware.CORS(cfg.CORSAllowedOrigins))
	router.SetTrustedProxies(nil)
	router.MaxMultipartMemory = 32 << 20

	api := router.Group("/api")
	api.GET("/health", handlers.NewHealthHandler(sqlDB, fileService, cfg).Check)

	authHandler := handlers.NewAuthHandler(userRepo, fileRepo, cfg)
	authRateLimit := middleware.NewRateLimiter(cfg.AuthRateLimitPerMinute, time.Minute).Middleware()
	authRoutes := api.Group("/auth", authRateLimit)
	authRoutes.Use(middleware.RequireTrustedOrigin(cfg.CORSAllowedOrigins))
	authRoutes.POST("/register", authHandler.Register)
	authRoutes.POST("/login", authHandler.Login)
	authRoutes.POST("/logout", authHandler.Logout)
	authRoutes.GET("/me", middleware.RequireAuth(cfg.JWTSecret), authHandler.Me)

	protected := api.Group("", middleware.RequireAuth(cfg.JWTSecret), middleware.RequireTrustedOrigin(cfg.CORSAllowedOrigins))
	files := protected.Group("/files")
	fileHandler := handlers.NewFileHandler(fileService)
	files.POST("/upload", middleware.NewRateLimiter(cfg.UploadRateLimitPerMinute, time.Minute).Middleware(), fileHandler.Upload)
	files.GET("", fileHandler.List)
	files.GET("/:id", fileHandler.GetByID)
	files.GET("/:id/download", middleware.NewRateLimiter(cfg.DownloadRateLimitPerMinute, time.Minute).Middleware(), fileHandler.Download)
	files.DELETE("/:id", fileHandler.Delete)

	shareRateLimit := middleware.NewRateLimiter(cfg.DownloadRateLimitPerMinute, time.Minute).Middleware()
	shareHandler := handlers.NewShareHandler(fileService)
	share := api.Group("/share", shareRateLimit)
	share.GET("/:token", shareHandler.GetInfo)
	share.GET("/:token/download", shareHandler.Download)
	return router, fileService
}
