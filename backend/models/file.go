package models

import "time"

// FileRecord represents a persisted uploaded file in SQLite.
type FileRecord struct {
	ID            string     `json:"id"`
	OwnerID       string     `json:"-"`
	OriginalName  string     `json:"original_name"`
	StoredName    string     `json:"-"`
	FileExtension string     `json:"file_extension"`
	MimeType      string     `json:"mime_type"`
	FileSize      int64      `json:"file_size"`
	ShareToken    string     `json:"share_token"`
	DownloadCount int64      `json:"download_count"`
	UploadedAt    time.Time  `json:"uploaded_at"`
	ExpiresAt     *time.Time `json:"expires_at,omitempty"`
}

// FileResponse is the public API representation of a file, including computed links.
type FileResponse struct {
	ID            string     `json:"id"`
	OriginalName  string     `json:"original_name"`
	FileExtension string     `json:"file_extension"`
	MimeType      string     `json:"mime_type"`
	FileSize      int64      `json:"file_size"`
	ShareToken    string     `json:"share_token"`
	ShareURL      string     `json:"share_url"`
	DownloadURL   string     `json:"download_url"`
	DownloadCount int64      `json:"download_count"`
	UploadedAt    time.Time  `json:"uploaded_at"`
	Category      string     `json:"category"`
	ExpiresAt     *time.Time `json:"expires_at,omitempty"`
}

// SharedFileInfo represents public metadata exposed on a share link.
type SharedFileInfo struct {
	OriginalName  string     `json:"original_name"`
	FileExtension string     `json:"file_extension"`
	MimeType      string     `json:"mime_type"`
	FileSize      int64      `json:"file_size"`
	ShareToken    string     `json:"share_token"`
	DownloadCount int64      `json:"download_count"`
	UploadedAt    time.Time  `json:"uploaded_at"`
	Category      string     `json:"category"`
	ExpiresAt     *time.Time `json:"expires_at,omitempty"`
}

// FileStats holds aggregate metrics across all stored files.
type FileStats struct {
	TotalFiles     int64            `json:"total_files"`
	TotalSize      int64            `json:"total_size"`
	TotalDownloads int64            `json:"total_downloads"`
	SharedFiles    int64            `json:"shared_files"`
	ByCategory     map[string]int64 `json:"by_category"`
}

// ListFilesQuery holds filter, search, and sorting options.
type ListFilesQuery struct {
	Search   string
	Category string
	SortBy   string
	Order    string
	OwnerID  string
}

// UploadResultItem represents the outcome for a single file in a multi-file upload.
type UploadResultItem struct {
	FileName string        `json:"file_name"`
	Success  bool          `json:"success"`
	File     *FileResponse `json:"file,omitempty"`
	Error    string        `json:"error,omitempty"`
}
