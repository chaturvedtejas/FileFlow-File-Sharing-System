package handlers

import (
	"errors"
	"net/http"
	"net/mail"
	"strings"
	"time"

	"fileflow/auth"
	"fileflow/config"
	"fileflow/database"
	"fileflow/middleware"
	"fileflow/models"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

type AuthHandler struct {
	users *database.UserRepository
	files *database.FileRepository
	cfg   *config.Config
}

func NewAuthHandler(users *database.UserRepository, files *database.FileRepository, cfg *config.Config) *AuthHandler {
	return &AuthHandler{users: users, files: files, cfg: cfg}
}

type credentials struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

func (h *AuthHandler) Register(c *gin.Context) {
	var input credentials
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Email and password are required"})
		return
	}
	email := strings.ToLower(strings.TrimSpace(input.Email))
	parsedEmail, err := mail.ParseAddress(email)
	if err != nil || parsedEmail.Address != email || len(email) > 254 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Enter a valid email address"})
		return
	}
	if len(input.Password) < 12 || len(input.Password) > 72 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Password must be between 12 and 72 bytes"})
		return
	}
	passwordHash, err := auth.HashPassword(input.Password)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Unable to securely create account"})
		return
	}
	user := &models.User{
		ID:           uuid.NewString(),
		Email:        email,
		PasswordHash: passwordHash,
		CreatedAt:    time.Now().UTC(),
	}
	if err := h.users.Create(user); err != nil {
		if errors.Is(err, database.ErrEmailExists) {
			c.JSON(http.StatusConflict, gin.H{"error": "An account with this email already exists"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Unable to create account"})
		return
	}
	h.createSession(c, user)
}

func (h *AuthHandler) Login(c *gin.Context) {
	var input credentials
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Email and password are required"})
		return
	}
	user, err := h.users.GetByEmail(input.Email)
	if err != nil || !auth.VerifyPassword(userHash(user), input.Password) {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid email or password"})
		return
	}
	h.createSession(c, user)
}

func (h *AuthHandler) Me(c *gin.Context) {
	user, err := h.users.GetByID(middleware.AuthenticatedUserID(c))
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Authentication required"})
		return
	}
	h.respondSession(c, user)
}

func (h *AuthHandler) Logout(c *gin.Context) {
	c.SetSameSite(http.SameSiteLaxMode)
	c.SetCookie(middleware.AuthCookieName, "", -1, "/api", "", h.cfg.CookieSecure, true)
	c.JSON(http.StatusOK, gin.H{"message": "Signed out"})
}

func (h *AuthHandler) createSession(c *gin.Context, user *models.User) {
	token, err := auth.SignToken(user.ID, h.cfg.JWTSecret, time.Duration(h.cfg.TokenLifetimeHours)*time.Hour, time.Now())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Unable to create session"})
		return
	}
	maxAge := int(time.Duration(h.cfg.TokenLifetimeHours) * time.Hour / time.Second)
	c.SetSameSite(http.SameSiteLaxMode)
	c.SetCookie(middleware.AuthCookieName, token, maxAge, "/api", "", h.cfg.CookieSecure, true)
	h.respondSession(c, user)
}

func (h *AuthHandler) respondSession(c *gin.Context, user *models.User) {
	used, err := h.files.StorageUsage(user.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Unable to load account storage"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"user": models.UserSession{
		ID:               user.ID,
		Email:            user.Email,
		CreatedAt:        user.CreatedAt,
		StorageUsed:      used,
		MaxStorageBytes:  h.cfg.MaxUserStorageBytes,
		MaxFileSizeBytes: h.cfg.MaxUserFileSizeBytes,
	}})
}

func userHash(user *models.User) string {
	if user == nil {
		return ""
	}
	return user.PasswordHash
}
