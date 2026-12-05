package handlers

import (
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"strings"

	"fileflow/database"
	"fileflow/middleware"
	"fileflow/models"
	"fileflow/services"
	"fileflow/utils"

	"github.com/gin-gonic/gin"
)

// FileHandler handles authenticated/dashboard file operations.
type FileHandler struct {
	svc *services.FileService
}

// NewFileHandler creates a new FileHandler.
func NewFileHandler(svc *services.FileService) *FileHandler {
	return &FileHandler{svc: svc}
}

// Upload handles POST /api/files/upload for one or multiple files.
func (h *FileHandler) Upload(c *gin.Context) {
	form, err := c.MultipartForm()
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Invalid multipart upload request",
		})
		return
	}
	defer func() {
		_ = form.RemoveAll()
	}()

	headers := form.File["files"]
	if len(headers) == 0 {
		headers = form.File["file"]
	}
	if len(headers) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "No files were provided in the upload request",
		})
		return
	}

	results := make([]models.UploadResultItem, 0, len(headers))
	uploaded := make([]*models.FileResponse, 0, len(headers))
	failedCount := 0

	for _, fh := range headers {
		safeName := utils.SanitizeFilename(fh.Filename)
		fileResp, uploadErr := h.svc.UploadFile(fh, middleware.AuthenticatedUserID(c))
		if uploadErr != nil {
			failedCount++
			results = append(results, models.UploadResultItem{
				FileName: safeName,
				Success:  false,
				Error:    uploadErr.Error(),
			})
			continue
		}

		uploaded = append(uploaded, fileResp)
		results = append(results, models.UploadResultItem{
			FileName: fileResp.OriginalName,
			Success:  true,
			File:     fileResp,
		})
	}

	if len(uploaded) == 0 {
		status := http.StatusBadRequest
		if len(results) == 1 {
			if strings.Contains(results[0].Error, "maximum allowed size") || strings.Contains(results[0].Error, database.ErrStorageQuotaExceeded.Error()) {
				status = http.StatusRequestEntityTooLarge
			}
		}
		c.JSON(status, gin.H{
			"error":   results[0].Error,
			"results": results,
			"files":   uploaded,
		})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"message":  fmt.Sprintf("Uploaded %d of %d file(s)", len(uploaded), len(headers)),
		"uploaded": len(uploaded),
		"failed":   failedCount,
		"files":    uploaded,
		"results":  results,
	})
}

// List handles GET /api/files with search, category filter, and sorting.
func (h *FileHandler) List(c *gin.Context) {
	query := models.ListFilesQuery{
		Search:   c.Query("search"),
		Category: c.Query("type"),
		SortBy:   c.Query("sort"),
		Order:    c.Query("order"),
		OwnerID:  middleware.AuthenticatedUserID(c),
	}

	files, stats, err := h.svc.ListFiles(query)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Failed to retrieve files",
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"files": files,
		"stats": stats,
	})
}

// GetByID handles GET /api/files/:id.
func (h *FileHandler) GetByID(c *gin.Context) {
	file, err := h.svc.GetFile(c.Param("id"), middleware.AuthenticatedUserID(c))
	if err != nil {
		respondServiceError(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"file": file,
	})
}

// Download handles GET /api/files/:id/download.
func (h *FileHandler) Download(c *gin.Context) {
	record, safePath, err := h.svc.PrepareDownloadByID(c.Param("id"), middleware.AuthenticatedUserID(c))
	if err != nil {
		respondServiceError(c, err)
		return
	}
	serveSafeDownload(c, record, safePath)
}

// Delete handles DELETE /api/files/:id.
func (h *FileHandler) Delete(c *gin.Context) {
	id := c.Param("id")
	if err := h.svc.DeleteFile(id, middleware.AuthenticatedUserID(c)); err != nil {
		respondServiceError(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"message": "File permanently deleted",
		"id":      id,
	})
}

func serveSafeDownload(c *gin.Context, record *models.FileRecord, safePath string) {
	asciiFallback := toASCIISafeFilename(record.OriginalName)
	utf8Encoded := url.PathEscape(record.OriginalName)

	// Force download disposition and strict sandbox CSP so active file formats (e.g. SVG/XML) cannot execute.
	c.Header("Content-Disposition", fmt.Sprintf(`attachment; filename="%s"; filename*=UTF-8''%s`, asciiFallback, utf8Encoded))
	c.Header("Content-Type", record.MimeType)
	c.Header("X-Content-Type-Options", "nosniff")
	c.Header("Content-Security-Policy", "default-src 'none'; sandbox")
	c.Header("Cache-Control", "no-store")

	c.File(safePath)
}

func toASCIISafeFilename(name string) string {
	var b strings.Builder
	for _, r := range name {
		if r >= 32 && r <= 126 && r != '"' && r != '\\' {
			b.WriteRune(r)
		} else {
			b.WriteRune('_')
		}
	}
	res := strings.TrimSpace(b.String())
	if res == "" {
		return "download"
	}
	return res
}

func respondServiceError(c *gin.Context, err error) {
	switch {
	case errors.Is(err, services.ErrInvalidIdentifier):
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid file or share identifier"})
	case errors.Is(err, database.ErrFileNotFound):
		c.JSON(http.StatusNotFound, gin.H{"error": "File not found or link has been deleted"})
	case errors.Is(err, services.ErrPhysicalFileMissing):
		c.JSON(http.StatusNotFound, gin.H{"error": "File is no longer available on storage"})
	case errors.Is(err, utils.ErrInvalidPath):
		c.JSON(http.StatusForbidden, gin.H{"error": "Access denied"})
	default:
		c.JSON(http.StatusInternalServerError, gin.H{"error": "An unexpected server error occurred"})
	}
}
