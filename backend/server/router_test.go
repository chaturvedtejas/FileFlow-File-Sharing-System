package server

import (
	"bytes"
	"encoding/json"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
	"time"

	"fileflow/config"
	"fileflow/database"

	"github.com/gin-gonic/gin"
)

func TestAuthenticationAndFileAPIIntegration(t *testing.T) {
	gin.SetMode(gin.TestMode)
	root := t.TempDir()
	db, err := database.InitDB(filepath.Join(root, "fileflow.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()

	cfg := &config.Config{
		UploadDir: filepath.Join(root, "uploads"), FrontendURL: "http://localhost:5173",
		GinMode: gin.TestMode, JWTSecret: []byte("integration test signing secret greater than 32 bytes"),
		TokenLifetimeHours: 1, MaxFileSizeBytes: 1024 * 1024, MaxFileSizeMB: 1,
		MaxUserFileSizeBytes: 1024 * 1024, MaxUserFileSizeMB: 1,
		MaxUserStorageBytes: 25, MaxUserStorageMB: 1,
		FileExpirationHours: 1, CleanupIntervalMinutes: 15,
		AuthRateLimitPerMinute: 100, UploadRateLimitPerMinute: 100, DownloadRateLimitPerMinute: 100,
	}
	router, fileService := NewRouter(cfg, db)

	unauthorized := perform(router, http.MethodGet, "/api/files", nil, nil)
	if unauthorized.Code != http.StatusUnauthorized {
		t.Fatalf("unauthenticated file list status = %d, want 401", unauthorized.Code)
	}

	shortPassword := performJSON(router, "/api/auth/register", map[string]string{
		"email": "new@example.test", "password": "short",
	}, "")
	if shortPassword.Code != http.StatusBadRequest {
		t.Fatalf("short password status = %d, want 400", shortPassword.Code)
	}

	register := performJSON(router, "/api/auth/register", map[string]string{
		"email": "First@Example.test", "password": "correct horse battery staple",
	}, "")
	if register.Code != http.StatusOK {
		t.Fatalf("register status = %d, response %s", register.Code, register.Body.String())
	}
	firstCookie := register.Result().Cookies()[0]
	if firstCookie.Name != "fileflow_auth" || !firstCookie.HttpOnly {
		t.Fatalf("auth cookie = %#v", firstCookie)
	}
	currentSession := perform(router, http.MethodGet, "/api/auth/me", nil, firstCookie)
	if currentSession.Code != http.StatusOK {
		t.Fatalf("current user status = %d, response %s", currentSession.Code, currentSession.Body.String())
	}

	duplicate := performJSON(router, "/api/auth/register", map[string]string{
		"email": "first@example.test", "password": "correct horse battery staple",
	}, "")
	if duplicate.Code != http.StatusConflict {
		t.Fatalf("duplicate registration status = %d, want 409", duplicate.Code)
	}
	badLogin := performJSON(router, "/api/auth/login", map[string]string{
		"email": "first@example.test", "password": "wrong password value",
	}, "")
	if badLogin.Code != http.StatusUnauthorized {
		t.Fatalf("invalid login status = %d, want 401", badLogin.Code)
	}

	upload := uploadText(router, "hello.txt", "hello", firstCookie)
	if upload.Code != http.StatusCreated {
		t.Fatalf("upload status = %d, response %s", upload.Code, upload.Body.String())
	}
	var uploadResponse struct {
		Files []struct {
			ID         string     `json:"id"`
			ShareToken string     `json:"share_token"`
			ExpiresAt  *time.Time `json:"expires_at"`
		} `json:"files"`
	}
	if err := json.Unmarshal(upload.Body.Bytes(), &uploadResponse); err != nil {
		t.Fatal(err)
	}
	if len(uploadResponse.Files) != 1 || uploadResponse.Files[0].ExpiresAt == nil {
		t.Fatalf("upload response should contain expiry: %s", upload.Body.String())
	}
	fileID := uploadResponse.Files[0].ID
	shareToken := uploadResponse.Files[0].ShareToken

	validJSON := uploadText(router, "valid.json", `{"ok":true}`, firstCookie)
	if validJSON.Code != http.StatusCreated {
		t.Fatalf("valid JSON upload status = %d, response %s", validJSON.Code, validJSON.Body.String())
	}
	maliciousSVG := uploadText(router, "active.svg", `<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>`, firstCookie)
	if maliciousSVG.Code != http.StatusBadRequest {
		t.Fatalf("active SVG upload status = %d, want 400: %s", maliciousSVG.Code, maliciousSVG.Body.String())
	}

	ownerGet := perform(router, http.MethodGet, "/api/files/"+fileID, nil, firstCookie)
	if ownerGet.Code != http.StatusOK {
		t.Fatalf("owner file metadata status = %d, want 200", ownerGet.Code)
	}
	directDownload := perform(router, http.MethodGet, "/api/files/"+fileID+"/download", nil, firstCookie)
	if directDownload.Code != http.StatusOK || directDownload.Body.String() != "hello" {
		t.Fatalf("direct download = %d, %q", directDownload.Code, directDownload.Body.String())
	}
	if directDownload.Header().Get("X-Content-Type-Options") != "nosniff" {
		t.Fatal("download response missing nosniff header")
	}

	mismatch := uploadText(router, "fake.png", "this is plain text", firstCookie)
	if mismatch.Code != http.StatusBadRequest {
		t.Fatalf("mismatched content upload status = %d, want 400: %s", mismatch.Code, mismatch.Body.String())
	}

	publicShare := perform(router, http.MethodGet, "/api/share/"+shareToken, nil, nil)
	if publicShare.Code != http.StatusOK {
		t.Fatalf("public share info status = %d, want 200", publicShare.Code)
	}
	sharedDownload := perform(router, http.MethodGet, "/api/share/"+shareToken+"/download", nil, nil)
	if sharedDownload.Code != http.StatusOK || sharedDownload.Body.String() != "hello" {
		t.Fatalf("shared download = %d, %q", sharedDownload.Code, sharedDownload.Body.String())
	}

	secondUpload := uploadText(router, "second.txt", "world", firstCookie)
	if secondUpload.Code != http.StatusCreated {
		t.Fatalf("second upload status = %d, response %s", secondUpload.Code, secondUpload.Body.String())
	}
	var secondResponse struct {
		Files []struct {
			ID string `json:"id"`
		} `json:"files"`
	}
	if err := json.Unmarshal(secondUpload.Body.Bytes(), &secondResponse); err != nil {
		t.Fatal(err)
	}
	quotaExceeded := uploadText(router, "third.txt", "0123456789", firstCookie)
	if quotaExceeded.Code != http.StatusRequestEntityTooLarge {
		t.Fatalf("quota exceeded upload status = %d, want 413: %s", quotaExceeded.Code, quotaExceeded.Body.String())
	}

	secondRegister := performJSON(router, "/api/auth/register", map[string]string{
		"email": "second@example.test", "password": "another long password 123",
	}, "")
	if secondRegister.Code != http.StatusOK {
		t.Fatalf("second registration status = %d, response %s", secondRegister.Code, secondRegister.Body.String())
	}
	secondCookie := secondRegister.Result().Cookies()[0]

	notOwned := perform(router, http.MethodGet, "/api/files/"+fileID, nil, secondCookie)
	if notOwned.Code != http.StatusNotFound {
		t.Fatalf("cross-account file access status = %d, want 404", notOwned.Code)
	}
	notOwnerDelete := perform(router, http.MethodDelete, "/api/files/"+fileID, nil, secondCookie)
	if notOwnerDelete.Code != http.StatusNotFound {
		t.Fatalf("cross-account delete status = %d, want 404", notOwnerDelete.Code)
	}
	secondList := perform(router, http.MethodGet, "/api/files", nil, secondCookie)
	var secondListResponse struct {
		Files []any `json:"files"`
	}
	if err := json.Unmarshal(secondList.Body.Bytes(), &secondListResponse); err != nil {
		t.Fatal(err)
	}
	if secondList.Code != http.StatusOK || len(secondListResponse.Files) != 0 {
		t.Fatalf("second account file list = %d, %s", secondList.Code, secondList.Body.String())
	}

	var storedName string
	if err := db.QueryRow(`SELECT stored_name FROM files WHERE id = ?`, fileID).Scan(&storedName); err != nil {
		t.Fatal(err)
	}
	storedPath := filepath.Join(cfg.UploadDir, storedName)
	if _, err := os.Stat(storedPath); err != nil {
		t.Fatal(err)
	}
	if _, err := db.Exec(`UPDATE files SET expires_at = ? WHERE id = ?`, time.Now().UTC().Add(-time.Minute), fileID); err != nil {
		t.Fatal(err)
	}
	if err := fileService.CleanupExpiredFiles(); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(storedPath); !os.IsNotExist(err) {
		t.Fatalf("expired file still exists; stat error = %v", err)
	}
	expiredShare := perform(router, http.MethodGet, "/api/share/"+shareToken, nil, nil)
	if expiredShare.Code != http.StatusNotFound {
		t.Fatalf("expired share status = %d, want 404", expiredShare.Code)
	}

	if len(secondResponse.Files) != 1 {
		t.Fatalf("second upload response = %s", secondUpload.Body.String())
	}
	var secondStoredName string
	if err := db.QueryRow(`SELECT stored_name FROM files WHERE id = ?`, secondResponse.Files[0].ID).Scan(&secondStoredName); err != nil {
		t.Fatal(err)
	}
	secondStoredPath := filepath.Join(cfg.UploadDir, secondStoredName)
	ownerDelete := perform(router, http.MethodDelete, "/api/files/"+secondResponse.Files[0].ID, nil, firstCookie)
	if ownerDelete.Code != http.StatusOK {
		t.Fatalf("owner delete status = %d, response %s", ownerDelete.Code, ownerDelete.Body.String())
	}
	if _, err := os.Stat(secondStoredPath); !os.IsNotExist(err) {
		t.Fatalf("deleted file remains on disk; stat error = %v", err)
	}
	logout := perform(router, http.MethodPost, "/api/auth/logout", nil, firstCookie)
	if logout.Code != http.StatusOK {
		t.Fatalf("logout status = %d", logout.Code)
	}
	login := performJSON(router, "/api/auth/login", map[string]string{
		"email": "first@example.test", "password": "correct horse battery staple",
	}, "")
	if login.Code != http.StatusOK || len(login.Result().Cookies()) == 0 {
		t.Fatalf("valid login = %d, response %s", login.Code, login.Body.String())
	}
}

func uploadText(router http.Handler, filename, content string, cookie *http.Cookie) *httptest.ResponseRecorder {
	var body bytes.Buffer
	writer := multipart.NewWriter(&body)
	part, err := writer.CreateFormFile("files", filename)
	if err != nil {
		panic(err)
	}
	if _, err := part.Write([]byte(content)); err != nil {
		panic(err)
	}
	if err := writer.Close(); err != nil {
		panic(err)
	}
	request := httptest.NewRequest(http.MethodPost, "/api/files/upload", &body)
	request.Header.Set("Content-Type", writer.FormDataContentType())
	request.AddCookie(cookie)
	response := httptest.NewRecorder()
	router.ServeHTTP(response, request)
	return response
}

func performJSON(router http.Handler, path string, value any, authorization string) *httptest.ResponseRecorder {
	body, err := json.Marshal(value)
	if err != nil {
		panic(err)
	}
	request := httptest.NewRequest(http.MethodPost, path, bytes.NewReader(body))
	request.Header.Set("Content-Type", "application/json")
	if authorization != "" {
		request.Header.Set("Authorization", authorization)
	}
	response := httptest.NewRecorder()
	router.ServeHTTP(response, request)
	return response
}

func perform(router http.Handler, method, path string, body *bytes.Reader, cookie *http.Cookie) *httptest.ResponseRecorder {
	var requestBody *bytes.Reader
	if body == nil {
		requestBody = bytes.NewReader(nil)
	} else {
		requestBody = body
	}
	request := httptest.NewRequest(method, path, requestBody)
	if cookie != nil {
		request.AddCookie(cookie)
	}
	response := httptest.NewRecorder()
	router.ServeHTTP(response, request)
	return response
}
