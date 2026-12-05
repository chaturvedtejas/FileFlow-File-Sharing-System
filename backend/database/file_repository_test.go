package database

import (
	"path/filepath"
	"testing"
	"time"

	"fileflow/models"
	"github.com/google/uuid"
)

func TestFileRepositoryCategoryFiltersAndStats(t *testing.T) {
	db, err := InitDB(filepath.Join(t.TempDir(), "fileflow.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()

	repo := NewFileRepository(db)
	files := []models.FileRecord{
		{ID: "11111111-1111-4111-8111-111111111111", OriginalName: "photo.png", StoredName: "photo.png", FileExtension: "png", MimeType: "image/png", FileSize: 10, ShareToken: "21111111-1111-4111-8111-111111111111", UploadedAt: time.Now().UTC()},
		{ID: "22222222-2222-4222-8222-222222222222", OriginalName: "report.txt", StoredName: "report.txt", FileExtension: "txt", MimeType: "text/plain", FileSize: 20, ShareToken: "32222222-2222-4222-8222-222222222222", UploadedAt: time.Now().UTC()},
	}
	for i := range files {
		if err := repo.Create(&files[i]); err != nil {
			t.Fatal(err)
		}
	}

	imageFiles, stats, err := repo.List(models.ListFilesQuery{Category: "images"})
	if err != nil {
		t.Fatal(err)
	}
	if len(imageFiles) != 1 || imageFiles[0].FileExtension != "png" {
		t.Fatalf("images filter returned %#v", imageFiles)
	}
	if stats.ByCategory["images"] != 10 || stats.ByCategory["documents"] != 20 {
		t.Fatalf("category stats = %#v", stats.ByCategory)
	}

	documentFiles, _, err := repo.List(models.ListFilesQuery{Category: "documents"})
	if err != nil {
		t.Fatal(err)
	}
	if len(documentFiles) != 1 || documentFiles[0].FileExtension != "txt" {
		t.Fatalf("documents filter returned %#v", documentFiles)
	}
}

func TestOwnerStorageQuotaAndExpiredCleanup(t *testing.T) {
	db, err := InitDB(filepath.Join(t.TempDir(), "fileflow.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()

	users := NewUserRepository(db)
	ownerID := uuid.NewString()
	user := &models.User{ID: ownerID, Email: "owner@example.test", PasswordHash: "bcrypt-hash", CreatedAt: time.Now().UTC()}
	if err := users.Create(user); err != nil {
		t.Fatal(err)
	}
	repo := NewFileRepository(db)
	expiresAt := time.Now().UTC().Add(-time.Hour)
	file := &models.FileRecord{
		ID: uuid.NewString(), OwnerID: ownerID, OriginalName: "expired.txt", StoredName: "expired.txt",
		FileExtension: "txt", MimeType: "text/plain", FileSize: 10, ShareToken: uuid.NewString(),
		UploadedAt: time.Now().UTC().Add(-2 * time.Hour), ExpiresAt: &expiresAt,
	}
	if err := repo.CreateWithStorageLimit(file, 10); err != nil {
		t.Fatalf("expired file should not count toward quota: %v", err)
	}
	activeFile := *file
	activeFile.ID = uuid.NewString()
	activeFile.StoredName = "active.txt"
	activeFile.OriginalName = "active.txt"
	activeFile.ShareToken = uuid.NewString()
	activeFile.ExpiresAt = nil
	if err := repo.CreateWithStorageLimit(&activeFile, 10); err != nil {
		t.Fatal(err)
	}
	overflow := activeFile
	overflow.ID = uuid.NewString()
	overflow.StoredName = "overflow.txt"
	overflow.OriginalName = "overflow.txt"
	overflow.ShareToken = uuid.NewString()
	if err := repo.CreateWithStorageLimit(&overflow, 10); err != ErrStorageQuotaExceeded {
		t.Fatalf("quota error = %v, want %v", err, ErrStorageQuotaExceeded)
	}

	owned, _, err := repo.List(models.ListFilesQuery{OwnerID: ownerID})
	if err != nil {
		t.Fatal(err)
	}
	if len(owned) != 1 || owned[0].ID != activeFile.ID {
		t.Fatalf("active owned files = %#v", owned)
	}
	expired, err := repo.CleanupExpired(time.Now().UTC())
	if err != nil {
		t.Fatal(err)
	}
	if len(expired) != 1 || expired[0] != file.StoredName {
		t.Fatalf("expired file cleanup = %#v", expired)
	}
}
