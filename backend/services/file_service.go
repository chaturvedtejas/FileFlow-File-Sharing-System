package services

import (
	"errors"
	"fmt"
	"io"
	"mime/multipart"
	"os"
	"path/filepath"
	"strings"
	"time"

	"fileflow/config"
	"fileflow/database"
	"fileflow/models"
	"fileflow/utils"

	"github.com/google/uuid"
)

var (
	ErrInvalidIdentifier   = errors.New("invalid identifier format")
	ErrPhysicalFileMissing = errors.New("stored file is missing from storage")
)

// FileService orchestrates file validation, disk storage, metadata persistence, and sharing.
type FileService struct {
	repo *database.FileRepository
	cfg  *config.Config
}

// NewFileService creates a new FileService.
func NewFileService(repo *database.FileRepository, cfg *config.Config) *FileService {
	return &FileService{repo: repo, cfg: cfg}
}

// UploadFile validates, stores on disk, and persists metadata for a single uploaded file.
func (s *FileService) UploadFile(fh *multipart.FileHeader, ownerID string) (*models.FileResponse, error) {
	if fh == nil {
		return nil, utils.ErrEmptyFile
	}
	maxFileBytes := s.cfg.MaxUserFileSizeBytes
	maxFileMB := s.cfg.MaxUserFileSizeMB
	if maxFileBytes <= 0 || maxFileBytes > s.cfg.MaxFileSizeBytes {
		maxFileBytes = s.cfg.MaxFileSizeBytes
		maxFileMB = s.cfg.MaxFileSizeMB
	}
	if fh.Size > maxFileBytes {
		return nil, fmt.Errorf("%w (max %d MB)", utils.ErrFileTooLarge, maxFileMB)
	}

	sanitizedName := utils.SanitizeFilename(fh.Filename)
	src, err := fh.Open()
	if err != nil {
		return nil, fmt.Errorf("open uploaded file: %w", err)
	}
	defer src.Close()

	// Read up to 512 bytes for signature & MIME inspection.
	headerBuf := make([]byte, 512)
	n, readErr := io.ReadFull(src, headerBuf)
	if readErr != nil && !errors.Is(readErr, io.EOF) && !errors.Is(readErr, io.ErrUnexpectedEOF) {
		return nil, fmt.Errorf("read file header: %w", readErr)
	}
	headerSample := headerBuf[:n]
	if n == 0 {
		return nil, utils.ErrEmptyFile
	}

	declaredMime := fh.Header.Get("Content-Type")
	ext, safeMime, err := utils.ValidateFile(sanitizedName, declaredMime, headerSample, fh.Size, maxFileBytes)
	if err != nil {
		return nil, err
	}

	if err := os.MkdirAll(s.cfg.UploadDir, 0o750); err != nil {
		return nil, fmt.Errorf("ensure upload directory: %w", err)
	}

	fileID := uuid.NewString()
	shareToken := uuid.NewString()
	storedName := fileID + ext

	destPath, err := utils.ResolveSafeUploadPath(s.cfg.UploadDir, storedName)
	if err != nil {
		return nil, err
	}

	tmpFile, err := os.CreateTemp(s.cfg.UploadDir, "upload-*"+ext)
	if err != nil {
		return nil, fmt.Errorf("create temp upload file: %w", err)
	}
	tmpPath := tmpFile.Name()
	cleanupTemp := true
	defer func() {
		if cleanupTemp {
			_ = tmpFile.Close()
			_ = os.Remove(tmpPath)
		}
	}()

	if _, err := tmpFile.Write(headerSample); err != nil {
		return nil, fmt.Errorf("write header bytes: %w", err)
	}

	// Enforce hard limit on actual stream bytes read (+1 byte sentinel).
	remainingLimit := maxFileBytes - int64(n) + 1
	limitedReader := io.LimitReader(src, remainingLimit)
	copied, err := io.Copy(tmpFile, limitedReader)
	if err != nil {
		return nil, fmt.Errorf("stream upload to disk: %w", err)
	}

	actualSize := int64(n) + copied
	if actualSize > maxFileBytes {
		return nil, fmt.Errorf("%w (max %d MB)", utils.ErrFileTooLarge, maxFileMB)
	}
	if actualSize <= 0 {
		return nil, utils.ErrEmptyFile
	}

	if err := tmpFile.Close(); err != nil {
		return nil, fmt.Errorf("close temp upload file: %w", err)
	}

	if err := utils.ValidateFileContent(tmpPath); err != nil {
		return nil, err
	}

	if err := os.Rename(tmpPath, destPath); err != nil {
		return nil, fmt.Errorf("finalize stored file: %w", err)
	}
	cleanupTemp = false

	record := &models.FileRecord{
		ID:            fileID,
		OwnerID:       ownerID,
		OriginalName:  sanitizedName,
		StoredName:    storedName,
		FileExtension: strings.TrimPrefix(ext, "."),
		MimeType:      safeMime,
		FileSize:      actualSize,
		ShareToken:    shareToken,
		DownloadCount: 0,
		UploadedAt:    time.Now().UTC(),
	}
	if s.cfg.FileExpirationHours > 0 {
		expiresAt := record.UploadedAt.Add(time.Duration(s.cfg.FileExpirationHours) * time.Hour)
		record.ExpiresAt = &expiresAt
	}

	if err := s.repo.CreateWithStorageLimit(record, s.cfg.MaxUserStorageBytes); err != nil {
		_ = os.Remove(destPath)
		return nil, fmt.Errorf("save file metadata: %w", err)
	}

	resp := s.toFileResponse(record)
	return &resp, nil
}

// ListFiles retrieves files matching filters and aggregate stats.
func (s *FileService) ListFiles(q models.ListFilesQuery) ([]models.FileResponse, models.FileStats, error) {
	records, stats, err := s.repo.List(q)
	if err != nil {
		return nil, models.FileStats{}, err
	}
	out := make([]models.FileResponse, len(records))
	for i := range records {
		out[i] = s.toFileResponse(&records[i])
	}
	return out, stats, nil
}

// GetFile returns metadata for a single file by UUID.
func (s *FileService) GetFile(id, ownerID string) (*models.FileResponse, error) {
	if !utils.ValidateUUID(id) {
		return nil, ErrInvalidIdentifier
	}
	record, err := s.repo.GetByIDForOwner(id, ownerID)
	if err != nil {
		return nil, err
	}
	resp := s.toFileResponse(record)
	return &resp, nil
}

// PrepareDownloadByID validates the file and storage path and increments download count.
func (s *FileService) PrepareDownloadByID(id, ownerID string) (*models.FileRecord, string, error) {
	if !utils.ValidateUUID(id) {
		return nil, "", ErrInvalidIdentifier
	}
	record, err := s.repo.GetByIDForOwner(id, ownerID)
	if err != nil {
		return nil, "", err
	}
	return s.prepareDownload(record)
}

// GetSharedFile returns public metadata for a share token if the file still exists.
func (s *FileService) GetSharedFile(token string) (*models.SharedFileInfo, error) {
	if !utils.ValidateUUID(token) {
		return nil, ErrInvalidIdentifier
	}
	record, err := s.repo.GetByShareToken(token)
	if err != nil {
		return nil, err
	}
	safePath, err := utils.ResolveSafeUploadPath(s.cfg.UploadDir, record.StoredName)
	if err != nil {
		return nil, err
	}
	if _, err := os.Stat(safePath); err != nil {
		if errors.Is(err, os.ErrNotExist) {
			return nil, ErrPhysicalFileMissing
		}
		return nil, err
	}

	return &models.SharedFileInfo{
		OriginalName:  record.OriginalName,
		FileExtension: record.FileExtension,
		MimeType:      record.MimeType,
		FileSize:      record.FileSize,
		ShareToken:    record.ShareToken,
		DownloadCount: record.DownloadCount,
		UploadedAt:    record.UploadedAt,
		ExpiresAt:     record.ExpiresAt,
		Category:      utils.ClassifyExtension("." + record.FileExtension),
	}, nil
}

// PrepareDownloadByShareToken validates the share token and storage path and increments download count.
func (s *FileService) PrepareDownloadByShareToken(token string) (*models.FileRecord, string, error) {
	if !utils.ValidateUUID(token) {
		return nil, "", ErrInvalidIdentifier
	}
	record, err := s.repo.GetByShareToken(token)
	if err != nil {
		return nil, "", err
	}
	return s.prepareDownload(record)
}

// DeleteFile deletes the database record and physical file for the given ID.
func (s *FileService) DeleteFile(id, ownerID string) error {
	if !utils.ValidateUUID(id) {
		return ErrInvalidIdentifier
	}
	record, err := s.repo.GetByIDForOwner(id, ownerID)
	if err != nil {
		return err
	}
	safePath, err := utils.ResolveSafeUploadPath(s.cfg.UploadDir, record.StoredName)
	if err != nil {
		return err
	}
	if err := s.repo.DeleteForOwner(id, ownerID); err != nil {
		return err
	}
	if err := os.Remove(safePath); err != nil && !errors.Is(err, os.ErrNotExist) {
		return fmt.Errorf("remove physical file: %w", err)
	}
	return nil
}

func (s *FileService) prepareDownload(record *models.FileRecord) (*models.FileRecord, string, error) {
	safePath, err := utils.ResolveSafeUploadPath(s.cfg.UploadDir, record.StoredName)
	if err != nil {
		return nil, "", err
	}
	info, err := os.Stat(safePath)
	if err != nil {
		if errors.Is(err, os.ErrNotExist) {
			return nil, "", ErrPhysicalFileMissing
		}
		return nil, "", err
	}
	if info.IsDir() {
		return nil, "", utils.ErrInvalidPath
	}
	if err := s.repo.IncrementDownloadCount(record.ID); err != nil {
		return nil, "", err
	}
	record.DownloadCount++
	return record, safePath, nil
}

func (s *FileService) toFileResponse(r *models.FileRecord) models.FileResponse {
	extWithDot := "." + strings.TrimPrefix(strings.ToLower(r.FileExtension), ".")
	return models.FileResponse{
		ID:            r.ID,
		OriginalName:  r.OriginalName,
		FileExtension: r.FileExtension,
		MimeType:      r.MimeType,
		FileSize:      r.FileSize,
		ShareToken:    r.ShareToken,
		ShareURL:      fmt.Sprintf("%s/share/%s", s.cfg.FrontendURL, r.ShareToken),
		DownloadURL:   fmt.Sprintf("/api/files/%s/download", r.ID),
		DownloadCount: r.DownloadCount,
		UploadedAt:    r.UploadedAt,
		Category:      utils.ClassifyExtension(extWithDot),
		ExpiresAt:     r.ExpiresAt,
	}
}

func (s *FileService) CleanupExpiredFiles() error {
	storedNames, err := s.repo.CleanupExpired(time.Now().UTC())
	if err != nil {
		return err
	}
	var cleanupErrors []error
	for _, storedName := range storedNames {
		safePath, err := utils.ResolveSafeUploadPath(s.cfg.UploadDir, storedName)
		if err != nil {
			cleanupErrors = append(cleanupErrors, err)
			continue
		}
		if err := os.Remove(safePath); err != nil && !errors.Is(err, os.ErrNotExist) {
			cleanupErrors = append(cleanupErrors, fmt.Errorf("remove expired file %q: %w", storedName, err))
		}
	}
	return errors.Join(cleanupErrors...)
}

// CheckStorageWritable verifies the uploads directory exists and is writable.
func (s *FileService) CheckStorageWritable() error {
	if err := os.MkdirAll(s.cfg.UploadDir, 0o750); err != nil {
		return err
	}
	probePath := filepath.Join(s.cfg.UploadDir, ".healthcheck")
	f, err := os.OpenFile(probePath, os.O_CREATE|os.O_WRONLY|os.O_TRUNC, 0o600)
	if err != nil {
		return err
	}
	_ = f.Close()
	_ = os.Remove(probePath)
	return nil
}
