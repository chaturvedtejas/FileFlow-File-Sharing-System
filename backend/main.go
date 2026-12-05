package main

import (
	"log"
	"os"

	"fileflow/config"
	"fileflow/database"
	"fileflow/handlers"
	"fileflow/middleware"
	"fileflow/services"

	"github.com/gin-gonic/gin"
)

func main() {
	cfg, err := config.Load()
	if err != nil {
		log.Fatalf("failed to load config: %v", err)
	}

	gin.SetMode(cfg.GinMode)

	if err := os.MkdirAll(cfg.UploadDir, 0o750); err != nil {
		log.Fatalf("failed to create upload directory: %v", err)
	}

	db, err := database.InitDB(cfg.DBPath)
	if err != nil {
		log.Fatalf("failed to initialize database: %v", err)
	}
	defer db.Close()

	fileRepo := database.NewFileRepository(db)
	fileService := services.NewFileService(fileRepo, cfg)

	healthHandler := handlers.NewHealthHandler(db, fileService, cfg)
	fileHandler := handlers.NewFileHandler(fileService)
	shareHandler := handlers.NewShareHandler(fileService)

	router := gin.New()
	router.Use(gin.Logger(), gin.Recovery())
	router.Use(middleware.SecurityHeaders())
	router.Use(middleware.CORS(cfg.CORSAllowedOrigins))

	// Limit multipart memory buffer to 32 MB; larger uploads stream cleanly via temp files.
	router.MaxMultipartMemory = 32 << 20

	api := router.Group("/api")
	{
		api.GET("/health", healthHandler.Check)

		files := api.Group("/files")
		{
			files.POST("/upload", fileHandler.Upload)
			files.GET("", fileHandler.List)
			files.GET("/:id", fileHandler.GetByID)
			files.GET("/:id/download", fileHandler.Download)
			files.DELETE("/:id", fileHandler.Delete)
		}

		share := api.Group("/share")
		{
			share.GET("/:token", shareHandler.GetInfo)
			share.GET("/:token/download", shareHandler.Download)
		}
	}

	addr := ":" + cfg.Port
	log.Printf("FileFlow backend listening on http://localhost%s (uploads: %s, db: %s)", addr, cfg.UploadDir, cfg.DBPath)
	if err := router.Run(addr); err != nil {
		log.Fatalf("server stopped with error: %v", err)
	}
}
