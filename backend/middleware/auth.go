package middleware

import (
	"net/http"
	"strings"
	"time"

	"fileflow/auth"

	"github.com/gin-gonic/gin"
)

const AuthUserIDKey = "fileflow_user_id"
const AuthCookieName = "fileflow_auth"

func RequireAuth(secret []byte) gin.HandlerFunc {
	return func(c *gin.Context) {
		token := ""
		if header := c.GetHeader("Authorization"); strings.HasPrefix(header, "Bearer ") {
			token = strings.TrimSpace(strings.TrimPrefix(header, "Bearer "))
		}
		if token == "" {
			if cookie, err := c.Cookie(AuthCookieName); err == nil {
				token = cookie
			}
		}
		claims, err := auth.VerifyToken(token, secret, time.Now())
		if err != nil {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "Authentication required"})
			return
		}
		c.Set(AuthUserIDKey, claims.Subject)
		c.Next()
	}
}

func AuthenticatedUserID(c *gin.Context) string {
	value, _ := c.Get(AuthUserIDKey)
	userID, _ := value.(string)
	return userID
}
