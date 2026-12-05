package middleware

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
)

func TestRequireTrustedOriginProtectsCookieMutations(t *testing.T) {
	gin.SetMode(gin.TestMode)
	router := gin.New()
	router.POST("/mutate", RequireTrustedOrigin([]string{"http://localhost:5173"}), func(c *gin.Context) {
		c.Status(http.StatusNoContent)
	})

	for _, tt := range []struct {
		name       string
		origin     string
		wantStatus int
	}{
		{name: "native client without origin", wantStatus: http.StatusNoContent},
		{name: "configured frontend", origin: "http://localhost:5173", wantStatus: http.StatusNoContent},
		{name: "untrusted site", origin: "https://attacker.example", wantStatus: http.StatusForbidden},
	} {
		t.Run(tt.name, func(t *testing.T) {
			request := httptest.NewRequest(http.MethodPost, "/mutate", nil)
			if tt.origin != "" {
				request.Header.Set("Origin", tt.origin)
			}
			response := httptest.NewRecorder()
			router.ServeHTTP(response, request)
			if response.Code != tt.wantStatus {
				t.Fatalf("status = %d, want %d", response.Code, tt.wantStatus)
			}
		})
	}
}
