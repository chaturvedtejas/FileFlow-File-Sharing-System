package utils

import (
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
	}{
		{filename: "photo.png", category: "images"},
		{filename: "report.txt", category: "documents"},
		{filename: "data.json", category: "code"},
		{filename: "archive.zip", category: "archives"},
	}

	for _, tt := range tests {
		t.Run(tt.filename, func(t *testing.T) {
			ext, mime, err := ValidateFile(tt.filename, "", []byte("test"), 4, 100)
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
