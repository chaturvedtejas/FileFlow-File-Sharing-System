package utils

import (
	"archive/zip"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestSanitizeFilename(t *testing.T) {
	tests := []struct {
		name string
		raw  string
		want string
	}{
		{name: "basename", raw: `../../folder/report.txt`, want: "report.txt"},
		{name: "backslash basename", raw: `folder\report.txt`, want: "report.txt"},
		{name: "unsafe characters", raw: `bad:?.txt`, want: "bad__.txt"},
		{name: "empty", raw: `...`, want: "unnamed_file"},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := SanitizeFilename(tt.raw); got != tt.want {
				t.Fatalf("SanitizeFilename(%q) = %q, want %q", tt.raw, got, tt.want)
			}
		})
	}
}

func TestValidateFileRejectsUnsafeInputs(t *testing.T) {
	tests := []struct {
		name     string
		filename string
		mime     string
		sample   []byte
		size     int64
		wantErr  error
	}{
		{name: "empty", filename: "empty.txt", size: 0, wantErr: ErrEmptyFile},
		{name: "blocked extension", filename: "payload.exe", sample: []byte("data"), size: 4, wantErr: ErrBlockedExtension},
		{name: "unsupported extension", filename: "payload.bin", sample: []byte("data"), size: 4, wantErr: ErrUnsupportedType},
		{name: "oversized", filename: "large.txt", sample: []byte("data"), size: 101, wantErr: ErrFileTooLarge},
		{name: "PE executable", filename: "fake.txt", sample: []byte{'M', 'Z', 1, 2}, size: 4, wantErr: ErrExecutableDetected},
		{name: "ELF executable", filename: "fake.txt", sample: []byte{0x7f, 'E', 'L', 'F'}, size: 4, wantErr: ErrExecutableDetected},
		{name: "shebang", filename: "fake.txt", sample: []byte("#!/bin/sh"), size: 9, wantErr: ErrExecutableDetected},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			_, _, err := ValidateFile(tt.filename, tt.mime, tt.sample, tt.size, 100)
			if err == nil || !strings.Contains(err.Error(), tt.wantErr.Error()) {
				t.Fatalf("ValidateFile() error = %v, want %v", err, tt.wantErr)
			}
		})
	}
}

func TestValidateFileAcceptsAndClassifies(t *testing.T) {
	tests := []struct {
		filename string
		category string
		sample   []byte
	}{
		{filename: "photo.png", category: "images", sample: []byte{0x89, 'P', 'N', 'G', 0x0d, 0x0a, 0x1a, 0x0a}},
		{filename: "report.txt", category: "documents", sample: []byte("valid text")},
		{filename: "data.json", category: "code", sample: []byte(`{"ok":true}`)},
		{filename: "archive.zip", category: "archives", sample: []byte{'P', 'K', 3, 4}},
	}

	for _, tt := range tests {
		t.Run(tt.filename, func(t *testing.T) {
			ext, mime, err := ValidateFile(tt.filename, "", tt.sample, int64(len(tt.sample)), 100)
			if err != nil {
				t.Fatalf("ValidateFile() error = %v", err)
			}
			if ext == "" || mime == "" {
				t.Fatalf("ValidateFile() returned empty ext or MIME")
			}
			if got := ClassifyExtension(strings.TrimPrefix(ext, ".")); got != tt.category {
				t.Fatalf("ClassifyExtension(%q) = %q, want %q", ext, got, tt.category)
			}
		})
	}
}

func TestValidateFileRejectsExtensionMismatch(t *testing.T) {
	if _, _, err := ValidateFile("photo.png", "image/png", []byte("plain text, not an image"), 24, 100); err != ErrMimeMismatch {
		t.Fatalf("ValidateFile() error = %v, want %v", err, ErrMimeMismatch)
	}
}

func TestValidateFileContentRejectsMalformedStructuredAndActiveFiles(t *testing.T) {
	tests := []struct {
		name    string
		content string
		wantErr error
	}{
		{name: "malformed JSON", content: `{"broken":`, wantErr: ErrMimeMismatch},
		{name: "malformed XML", content: "<root>", wantErr: ErrMimeMismatch},
		{name: "SVG script", content: `<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>`, wantErr: ErrExecutableDetected},
		{name: "SVG event handler", content: `<svg xmlns="http://www.w3.org/2000/svg"><path onload="alert(1)"/></svg>`, wantErr: ErrExecutableDetected},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			ext := ".json"
			if strings.Contains(tt.name, "XML") {
				ext = ".xml"
			}
			if strings.Contains(tt.name, "SVG") {
				ext = ".svg"
			}
			filename := filepath.Join(t.TempDir(), "payload"+ext)
			if err := os.WriteFile(filename, []byte(tt.content), 0o600); err != nil {
				t.Fatal(err)
			}
			if err := ValidateFileContent(filename); err != tt.wantErr {
				t.Fatalf("ValidateFileContent() error = %v, want %v", err, tt.wantErr)
			}
		})
	}
}

func TestValidateFileContentRejectsMalformedOfficeArchive(t *testing.T) {
	filename := filepath.Join(t.TempDir(), "document.docx")
	file, err := os.Create(filename)
	if err != nil {
		t.Fatal(err)
	}
	archive := zip.NewWriter(file)
	entry, err := archive.Create("arbitrary.txt")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := entry.Write([]byte("not an Office document")); err != nil {
		t.Fatal(err)
	}
	if err := archive.Close(); err != nil {
		t.Fatal(err)
	}
	if err := file.Close(); err != nil {
		t.Fatal(err)
	}
	if err := ValidateFileContent(filename); err != ErrMimeMismatch {
		t.Fatalf("ValidateFileContent() error = %v, want %v", err, ErrMimeMismatch)
	}
}

func TestValidateFileContentAcceptsValidJSON(t *testing.T) {
	filename := filepath.Join(t.TempDir(), "data.json")
	if err := os.WriteFile(filename, []byte(`{"ok":true}`), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := ValidateFileContent(filename); err != nil {
		t.Fatalf("ValidateFileContent() error = %v", err)
	}
}
