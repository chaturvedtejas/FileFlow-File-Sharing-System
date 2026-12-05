package database

import (
	"database/sql"
	"path/filepath"
	"testing"
	"time"

	"fileflow/models"

	"github.com/google/uuid"
)

func TestInitDBMigratesLegacyFilesAndFirstUserClaimsThem(t *testing.T) {
	dbPath := filepath.Join(t.TempDir(), "legacy.db")
	legacyDB, err := sql.Open("sqlite", dbPath)
	if err != nil {
		t.Fatal(err)
	}
	_, err = legacyDB.Exec(`
		CREATE TABLE files (
			id TEXT PRIMARY KEY,
			original_name TEXT NOT NULL,
			stored_name TEXT NOT NULL UNIQUE,
			file_extension TEXT NOT NULL,
			mime_type TEXT NOT NULL,
			file_size INTEGER NOT NULL,
			share_token TEXT NOT NULL UNIQUE,
			download_count INTEGER NOT NULL DEFAULT 0,
			uploaded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
		);
		INSERT INTO files (
			id, original_name, stored_name, file_extension, mime_type,
			file_size, share_token, download_count, uploaded_at
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		uuid.NewString(), "legacy.txt", "legacy.txt", "txt", "text/plain", 5,
		uuid.NewString(), 0, time.Now().UTC(),
	)
	if err != nil {
		t.Fatal(err)
	}
	if err := legacyDB.Close(); err != nil {
		t.Fatal(err)
	}

	db, err := InitDB(dbPath)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()

	userID := uuid.NewString()
	user := &models.User{ID: userID, Email: "first@example.test", PasswordHash: "bcrypt-hash", CreatedAt: time.Now().UTC()}
	if err := NewUserRepository(db).Create(user); err != nil {
		t.Fatal(err)
	}
	var ownerID string
	if err := db.QueryRow(`SELECT owner_id FROM files WHERE original_name = ?`, "legacy.txt").Scan(&ownerID); err != nil {
		t.Fatal(err)
	}
	if ownerID != userID {
		t.Fatalf("legacy file owner = %q, want first account %q", ownerID, userID)
	}
	if _, err := NewFileRepository(db).GetByShareToken("missing-token"); err == nil {
		t.Fatal("expected missing legacy share token to be unavailable")
	}
}
