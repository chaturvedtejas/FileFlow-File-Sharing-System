package database

import (
	"path/filepath"
	"testing"
	"time"

	"fileflow/models"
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
