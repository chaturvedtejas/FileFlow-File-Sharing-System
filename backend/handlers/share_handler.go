package handlers

import (
	"net/http"

	"fileflow/services"

	"github.com/gin-gonic/gin"
)

// ShareHandler handles public share-link inspection and downloads.
type ShareHandler struct {
	svc *services.FileService
}

// NewShareHandler creates a new ShareHandler.
func NewShareHandler(svc *services.FileService) *ShareHandler {
	return &ShareHandler{svc: svc}
}

// GetInfo handles GET /api/share/:token.
func (h *ShareHandler) GetInfo(c *gin.Context) {
	info, err := h.svc.GetSharedFile(c.Param("token"))
	if err != nil {
		respondServiceError(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"file": info,
	})
}

// Download handles GET /api/share/:token/download.
func (h *ShareHandler) Download(c *gin.Context) {
	record, safePath, err := h.svc.PrepareDownloadByShareToken(c.Param("token"))
	if err != nil {
		respondServiceError(c, err)
		return
	}
	serveSafeDownload(c, record, safePath)
}
