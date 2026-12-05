package main

import (
	"log"
	"os"
	"time"

	"fileflow/config"
	"fileflow/database"
	"fileflow/server"
)

func main() {
	cfg, err := config.Load()
	if err != nil {
		log.Fatalf("failed to load config: %v", err)
	}

	if err := os.MkdirAll(cfg.UploadDir, 0o750); err != nil {
		log.Fatalf("failed to create upload directory: %v", err)
	}

	db, err := database.InitDB(cfg.DBPath)
	if err != nil {
		log.Fatalf("failed to initialize database: %v", err)
	}
	defer db.Close()

	router, fileService := server.NewRouter(cfg, db)
	if err := fileService.CleanupExpiredFiles(); err != nil {
		log.Printf("initial expired-file cleanup failed: %v", err)
	}
	go func() {
		ticker := time.NewTicker(time.Duration(cfg.CleanupIntervalMinutes) * time.Minute)
		defer ticker.Stop()
		for range ticker.C {
			if err := fileService.CleanupExpiredFiles(); err != nil {
				log.Printf("expired-file cleanup failed: %v", err)
			}
		}
	}()

	addr := ":" + cfg.Port
	log.Printf("FileFlow backend listening on http://localhost%s (uploads: %s, db: %s)", addr, cfg.UploadDir, cfg.DBPath)
	if err := router.Run(addr); err != nil {
		log.Fatalf("server stopped with error: %v", err)
	}
}
