package database

import (
	"database/sql"
	"errors"
	"fmt"
	"strings"
	"time"

	"fileflow/models"
	"fileflow/utils"
)

var ErrFileNotFound = errors.New("file not found")

// FileRepository handles persistence operations for files in SQLite.
type FileRepository struct {
	db *sql.DB
}

// NewFileRepository creates a new FileRepository.
func NewFileRepository(db *sql.DB) *FileRepository {
	return &FileRepository{db: db}
}

// Create inserts a new file metadata record.
func (r *FileRepository) Create(file *models.FileRecord) error {
	const query = `
		INSERT INTO files (
			id, original_name, stored_name, file_extension,
			mime_type, file_size, share_token, download_count, uploaded_at
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
	`
	_, err := r.db.Exec(
		query,
		file.ID,
		file.OriginalName,
		file.StoredName,
		file.FileExtension,
		file.MimeType,
		file.FileSize,
		file.ShareToken,
		file.DownloadCount,
		file.UploadedAt.UTC(),
	)
	return err
}

// GetByID fetches a file record by its primary UUID.
func (r *FileRepository) GetByID(id string) (*models.FileRecord, error) {
	const query = `
		SELECT id, original_name, stored_name, file_extension,
		       mime_type, file_size, share_token, download_count, uploaded_at
		FROM files
		WHERE id = ?
	`
	return r.scanOne(r.db.QueryRow(query, id))
}

// GetByShareToken fetches a file record by its unique share token.
func (r *FileRepository) GetByShareToken(token string) (*models.FileRecord, error) {
	const query = `
		SELECT id, original_name, stored_name, file_extension,
		       mime_type, file_size, share_token, download_count, uploaded_at
		FROM files
		WHERE share_token = ?
	`
	return r.scanOne(r.db.QueryRow(query, token))
}

// List returns filtered/sorted files along with aggregate dashboard statistics.
func (r *FileRepository) List(q models.ListFilesQuery) ([]models.FileRecord, models.FileStats, error) {
	stats, err := r.GetStats()
	if err != nil {
		return nil, models.FileStats{}, err
	}

	var conditions []string
	var args []any

	if search := strings.TrimSpace(q.Search); search != "" {
		escaped := escapeLike(strings.ToLower(search))
		conditions = append(conditions, "(LOWER(original_name) LIKE ? ESCAPE '\\' OR LOWER(file_extension) LIKE ? ESCAPE '\\')")
		pattern := "%" + escaped + "%"
		args = append(args, pattern, pattern)
	}

	if cat := strings.ToLower(strings.TrimSpace(q.Category)); cat != "" && cat != "all" {
		exts := utils.ExtensionsForCategory(cat)
		if len(exts) > 0 {
			placeholders := make([]string, len(exts))
			for i, ext := range exts {
				placeholders[i] = "?"
				args = append(args, strings.TrimPrefix(strings.ToLower(ext), "."))
			}
			conditions = append(conditions, fmt.Sprintf("LOWER(file_extension) IN (%s)", strings.Join(placeholders, ",")))
		} else if cat == "other" {
			known := utils.AllKnownCategoryExtensions()
			if len(known) > 0 {
				placeholders := make([]string, len(known))
				for i, ext := range known {
					placeholders[i] = "?"
					args = append(args, strings.TrimPrefix(strings.ToLower(ext), "."))
				}
				conditions = append(conditions, fmt.Sprintf("LOWER(file_extension) NOT IN (%s)", strings.Join(placeholders, ",")))
			}
		}
	}

	whereClause := ""
	if len(conditions) > 0 {
		whereClause = "WHERE " + strings.Join(conditions, " AND ")
	}

	sortColumn := "uploaded_at"
	switch strings.ToLower(strings.TrimSpace(q.SortBy)) {
	case "size", "file_size":
		sortColumn = "file_size"
	case "name", "original_name":
		sortColumn = "LOWER(original_name)"
	case "downloads", "download_count":
		sortColumn = "download_count"
	case "date", "uploaded_at", "":
		sortColumn = "uploaded_at"
	}

	sortOrder := "DESC"
	if strings.EqualFold(strings.TrimSpace(q.Order), "asc") {
		sortOrder = "ASC"
	}

	query := fmt.Sprintf(`
		SELECT id, original_name, stored_name, file_extension,
		       mime_type, file_size, share_token, download_count, uploaded_at
		FROM files
		%s
		ORDER BY %s %s, uploaded_at DESC
	`, whereClause, sortColumn, sortOrder)

	rows, err := r.db.Query(query, args...)
	if err != nil {
		return nil, models.FileStats{}, err
	}
	defer rows.Close()

	files := make([]models.FileRecord, 0)
	for rows.Next() {
		var f models.FileRecord
		var uploadedAt time.Time
		if err := rows.Scan(
			&f.ID,
			&f.OriginalName,
			&f.StoredName,
			&f.FileExtension,
			&f.MimeType,
			&f.FileSize,
			&f.ShareToken,
			&f.DownloadCount,
			&uploadedAt,
		); err != nil {
			return nil, models.FileStats{}, err
		}
		f.UploadedAt = uploadedAt.UTC()
		files = append(files, f)
	}

	if err := rows.Err(); err != nil {
		return nil, models.FileStats{}, err
	}

	return files, stats, nil
}

// GetStats computes global storage and download metrics across all uploaded files.
func (r *FileRepository) GetStats() (models.FileStats, error) {
	stats := models.FileStats{
		ByCategory: map[string]int64{
			"images":    0,
			"documents": 0,
			"videos":    0,
			"audio":     0,
			"archives":  0,
			"code":      0,
			"other":     0,
		},
	}

	const summaryQuery = `
		SELECT COUNT(*), COALESCE(SUM(file_size), 0), COALESCE(SUM(download_count), 0)
		FROM files
	`
	if err := r.db.QueryRow(summaryQuery).Scan(&stats.TotalFiles, &stats.TotalSize, &stats.TotalDownloads); err != nil {
		return stats, err
	}
	// Every uploaded file receives a unique share token automatically.
	stats.SharedFiles = stats.TotalFiles

	const catQuery = `SELECT file_extension, file_size FROM files`
	rows, err := r.db.Query(catQuery)
	if err != nil {
		return stats, err
	}
	defer rows.Close()

	for rows.Next() {
		var ext string
		var size int64
		if err := rows.Scan(&ext, &size); err != nil {
			return stats, err
		}
		cat := utils.ClassifyExtension(ext)
		stats.ByCategory[cat] += size
	}

	return stats, rows.Err()
}

// IncrementDownloadCount atomically increments a file's download counter.
func (r *FileRepository) IncrementDownloadCount(id string) error {
	res, err := r.db.Exec(`UPDATE files SET download_count = download_count + 1 WHERE id = ?`, id)
	if err != nil {
		return err
	}
	affected, err := res.RowsAffected()
	if err != nil {
		return err
	}
	if affected == 0 {
		return ErrFileNotFound
	}
	return nil
}

// Delete removes a file record from SQLite.
func (r *FileRepository) Delete(id string) error {
	res, err := r.db.Exec(`DELETE FROM files WHERE id = ?`, id)
	if err != nil {
		return err
	}
	affected, err := res.RowsAffected()
	if err != nil {
		return err
	}
	if affected == 0 {
		return ErrFileNotFound
	}
	return nil
}

func (r *FileRepository) scanOne(row *sql.Row) (*models.FileRecord, error) {
	var f models.FileRecord
	var uploadedAt time.Time
	err := row.Scan(
		&f.ID,
		&f.OriginalName,
		&f.StoredName,
		&f.FileExtension,
		&f.MimeType,
		&f.FileSize,
		&f.ShareToken,
		&f.DownloadCount,
		&uploadedAt,
	)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, ErrFileNotFound
	}
	if err != nil {
		return nil, err
	}
	f.UploadedAt = uploadedAt.UTC()
	return &f, nil
}

func escapeLike(s string) string {
	s = strings.ReplaceAll(s, `\`, `\\`)
	s = strings.ReplaceAll(s, `%`, `\%`)
	s = strings.ReplaceAll(s, `_`, `\_`)
	return s
}
