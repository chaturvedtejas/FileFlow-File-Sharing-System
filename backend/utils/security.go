package utils

import (
	"archive/zip"
	"bytes"
	"encoding/json"
	"encoding/xml"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"strings"
	"unicode"
	"unicode/utf8"

	"github.com/gabriel-vasile/mimetype"
	"github.com/google/uuid"
)

var (
	ErrEmptyFile          = errors.New("file is empty")
	ErrFileTooLarge       = errors.New("file exceeds maximum allowed size")
	ErrBlockedExtension   = errors.New("file type is not permitted for security reasons")
	ErrUnsupportedType    = errors.New("unsupported file extension or MIME type")
	ErrExecutableDetected = errors.New("executable binary content is not permitted")
	ErrMimeMismatch       = errors.New("file content does not match its extension")
	ErrInvalidPath        = errors.New("invalid storage file path")
)

// blockedExtensions lists executable and active script formats rejected on upload.
var blockedExtensions = map[string]bool{
	".exe": true, ".bat": true, ".cmd": true, ".com": true, ".msi": true,
	".scr": true, ".pif": true, ".vbs": true, ".vbe": true, ".vba": true,
	".js": true, ".jse": true, ".wsf": true, ".wsh": true, ".ps1": true,
	".psm1": true, ".psd1": true, ".sh": true, ".bash": true, ".zsh": true,
	".dll": true, ".so": true, ".dylib": true, ".sys": true, ".drv": true,
	".app": true, ".apk": true, ".ipa": true, ".deb": true, ".rpm": true,
	".hta": true, ".cpl": true, ".reg": true, ".inf": true, ".jar": true,
	".php": true, ".phtml": true, ".asp": true, ".aspx": true, ".jsp": true,
	".cgi": true, ".pl": true, ".py": true, ".rb": true,
}

// allowedExtensions maps safe extensions to their category and canonical fallback MIME.
var allowedExtensions = map[string]string{
	// Images
	".png":  "image/png",
	".jpg":  "image/jpeg",
	".jpeg": "image/jpeg",
	".gif":  "image/gif",
	".webp": "image/webp",
	".svg":  "image/svg+xml",
	".bmp":  "image/bmp",
	".ico":  "image/x-icon",
	".tiff": "image/tiff",
	".avif": "image/avif",

	// Documents
	".pdf":  "application/pdf",
	".doc":  "application/msword",
	".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
	".xls":  "application/vnd.ms-excel",
	".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
	".ppt":  "application/vnd.ms-powerpoint",
	".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
	".odt":  "application/vnd.oasis.opendocument.text",
	".ods":  "application/vnd.oasis.opendocument.spreadsheet",
	".rtf":  "application/rtf",
	".txt":  "text/plain",
	".md":   "text/markdown",
	".csv":  "text/csv",
	".epub": "application/epub+zip",

	// Videos
	".mp4":  "video/mp4",
	".mov":  "video/quicktime",
	".webm": "video/webm",
	".avi":  "video/x-msvideo",
	".mkv":  "video/x-matroska",
	".m4v":  "video/x-m4v",

	// Audio
	".mp3":  "audio/mpeg",
	".wav":  "audio/wav",
	".ogg":  "audio/ogg",
	".flac": "audio/flac",
	".m4a":  "audio/mp4",
	".aac":  "audio/aac",

	// Archives
	".zip": "application/zip",
	".tar": "application/x-tar",
	".gz":  "application/gzip",
	".tgz": "application/gzip",
	".7z":  "application/x-7z-compressed",
	".rar": "application/vnd.rar",

	// Structured Data / Design / Config (non-executable)
	".json":   "application/json",
	".xml":    "application/xml",
	".yaml":   "application/yaml",
	".yml":    "application/yaml",
	".toml":   "application/toml",
	".sql":    "application/sql",
	".log":    "text/plain",
	".fig":    "application/octet-stream",
	".psd":    "image/vnd.adobe.photoshop",
	".ai":     "application/postscript",
	".sketch": "application/zip",
}

var categoryExtensions = map[string][]string{
	"images":    {".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg", ".bmp", ".ico", ".tiff", ".avif", ".psd"},
	"documents": {".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".odt", ".ods", ".rtf", ".txt", ".md", ".csv", ".epub"},
	"videos":    {".mp4", ".mov", ".webm", ".avi", ".mkv", ".m4v"},
	"audio":     {".mp3", ".wav", ".ogg", ".flac", ".m4a", ".aac"},
	"archives":  {".zip", ".tar", ".gz", ".tgz", ".7z", ".rar"},
	"code":      {".json", ".xml", ".yaml", ".yml", ".toml", ".sql", ".log"},
}

// SanitizeFilename strips directory components, traversal tokens, and control characters.
func SanitizeFilename(raw string) string {
	normalized := strings.ReplaceAll(raw, `\`, `/`)
	base := path.Base(normalized)
	base = strings.TrimSpace(base)
	base = strings.ReplaceAll(base, "\x00", "")

	var b strings.Builder
	for _, r := range base {
		if unicode.IsControl(r) || r == '/' || r == '\\' {
			continue
		}
		if r == '<' || r == '>' || r == ':' || r == '"' || r == '|' || r == '?' || r == '*' {
			b.WriteRune('_')
			continue
		}
		b.WriteRune(r)
	}

	cleaned := strings.Trim(b.String(), ". ")
	if cleaned == "" || cleaned == "." || cleaned == ".." {
		return "unnamed_file"
	}

	if len(cleaned) > 180 {
		ext := filepath.Ext(cleaned)
		stem := strings.TrimSuffix(cleaned, ext)
		maxStem := 180 - len(ext)
		if maxStem < 1 {
			maxStem = 1
		}
		if len(stem) > maxStem {
			stem = stem[:maxStem]
		}
		cleaned = stem + ext
	}

	return cleaned
}

// ValidateFile verifies file size, extension allowlist/blocklist, executable signatures, and MIME type.
func ValidateFile(sanitizedName string, declaredMime string, sample []byte, size int64, maxBytes int64) (string, string, error) {
	if size <= 0 {
		return "", "", ErrEmptyFile
	}
	if size > maxBytes {
		return "", "", fmt.Errorf("%w (max %d MB)", ErrFileTooLarge, maxBytes/(1024*1024))
	}

	ext := strings.ToLower(filepath.Ext(sanitizedName))
	if ext == "" {
		return "", "", ErrUnsupportedType
	}
	if blockedExtensions[ext] {
		return "", "", fmt.Errorf("%w: %s", ErrBlockedExtension, ext)
	}

	canonicalMime, ok := allowedExtensions[ext]
	if !ok {
		return "", "", fmt.Errorf("%w: %s", ErrUnsupportedType, ext)
	}

	if hasExecutableMagic(sample) {
		return "", "", ErrExecutableDetected
	}

	detectedMime := http.DetectContentType(sample)
	if isDangerousMime(declaredMime) || isDangerousMime(detectedMime) {
		return "", "", ErrExecutableDetected
	}
	if err := validateDetectedMime(ext, sample); err != nil {
		return "", "", err
	}

	// Prefer canonical MIME for structured/modern types where detection has no exact mapping.
	safeMime := canonicalMime
	if safeMime == "" && declaredMime != "" {
		safeMime = strings.Split(declaredMime, ";")[0]
	}
	if safeMime == "" {
		safeMime = "application/octet-stream"
	}

	return ext, safeMime, nil
}

func validateDetectedMime(ext string, sample []byte) error {
	detected := mimetype.Detect(sample)
	expected := allowedExtensions[ext]
	if detected.Is(expected) {
		return nil
	}
	actual := strings.ToLower(strings.Split(detected.String(), ";")[0])
	if isTextExtension(ext) {
		if !utf8.Valid(sample) || bytes.ContainsRune(sample, 0) || (actual != "text/plain" && actual != "application/octet-stream") {
			return ErrMimeMismatch
		}
		return nil
	}
	if isZipExtension(ext) && actual == "application/zip" {
		return nil
	}
	if ext == ".tar" && actual == "application/x-tar" {
		return nil
	}
	if (ext == ".tgz" || ext == ".gz") && actual == "application/gzip" {
		return nil
	}
	return ErrMimeMismatch
}

func isTextExtension(ext string) bool {
	switch ext {
	case ".txt", ".md", ".csv", ".log", ".sql", ".json", ".yaml", ".yml", ".toml", ".xml", ".svg", ".rtf":
		return true
	default:
		return false
	}
}

func isZipExtension(ext string) bool {
	switch ext {
	case ".zip", ".docx", ".xlsx", ".pptx", ".odt", ".ods", ".epub", ".sketch":
		return true
	default:
		return false
	}
}

func ValidateFileContent(filename string) error {
	ext := strings.ToLower(filepath.Ext(filename))
	if ext == ".json" {
		file, err := os.Open(filename)
		if err != nil {
			return err
		}
		defer file.Close()
		decoder := json.NewDecoder(file)
		var value any
		if err := decoder.Decode(&value); err != nil {
			return ErrMimeMismatch
		}
		if err := decoder.Decode(&struct{}{}); !errors.Is(err, io.EOF) {
			return ErrMimeMismatch
		}
	}
	if ext == ".xml" || ext == ".svg" {
		file, err := os.Open(filename)
		if err != nil {
			return err
		}
		defer file.Close()
		decoder := xml.NewDecoder(file)
		rootSeen := false
		for {
			token, err := decoder.Token()
			if errors.Is(err, io.EOF) {
				break
			}
			if err != nil {
				return ErrMimeMismatch
			}
			start, ok := token.(xml.StartElement)
			if !ok {
				continue
			}
			if !rootSeen {
				rootSeen = true
				if ext == ".svg" && !strings.EqualFold(start.Name.Local, "svg") {
					return ErrMimeMismatch
				}
			}
			if ext != ".svg" {
				continue
			}
			if strings.EqualFold(start.Name.Local, "script") {
				return ErrExecutableDetected
			}
			for _, attr := range start.Attr {
				value := strings.ToLower(strings.TrimSpace(attr.Value))
				if strings.HasPrefix(strings.ToLower(attr.Name.Local), "on") ||
					strings.Contains(value, "javascript:") {
					return ErrExecutableDetected
				}
			}
		}
		if !rootSeen {
			return ErrMimeMismatch
		}
	}
	if ext == ".rtf" {
		file, err := os.Open(filename)
		if err != nil {
			return err
		}
		defer file.Close()
		prefix := make([]byte, 5)
		n, err := io.ReadFull(file, prefix)
		if err != nil && !errors.Is(err, io.ErrUnexpectedEOF) && !errors.Is(err, io.EOF) {
			return err
		}
		if n < len(prefix) || string(prefix) != `{\rtf` {
			return ErrMimeMismatch
		}
	}
	if isZipExtension(ext) {
		archive, err := zip.OpenReader(filename)
		if err != nil {
			return ErrMimeMismatch
		}
		defer archive.Close()
		for _, requiredEntry := range requiredZipEntries(ext) {
			found := false
			for _, entry := range archive.File {
				if entry.Name == requiredEntry {
					found = true
					break
				}
			}
			if !found {
				return ErrMimeMismatch
			}
		}
	}
	return nil
}

func requiredZipEntries(ext string) []string {
	switch ext {
	case ".docx":
		return []string{"[Content_Types].xml", "word/document.xml"}
	case ".xlsx":
		return []string{"[Content_Types].xml", "xl/workbook.xml"}
	case ".pptx":
		return []string{"[Content_Types].xml", "ppt/presentation.xml"}
	case ".odt", ".ods":
		return []string{"mimetype", "content.xml"}
	case ".epub":
		return []string{"mimetype", "META-INF/container.xml"}
	case ".sketch":
		return []string{"document.json"}
	default:
		return nil
	}
}

func hasExecutableMagic(sample []byte) bool {
	if bytes.HasPrefix(sample, []byte("#!")) {
		return true
	}
	if len(sample) < 4 {
		return false
	}
	// Windows PE / DOS MZ header
	if sample[0] == 'M' && sample[1] == 'Z' {
		return true
	}
	// Linux ELF binary
	if bytes.HasPrefix(sample, []byte{0x7f, 'E', 'L', 'F'}) {
		return true
	}
	// Mach-O 32/64/universal binaries
	if bytes.HasPrefix(sample, []byte{0xFE, 0xED, 0xFA, 0xCE}) ||
		bytes.HasPrefix(sample, []byte{0xFE, 0xED, 0xFA, 0xCF}) ||
		bytes.HasPrefix(sample, []byte{0xCE, 0xFA, 0xED, 0xFE}) ||
		bytes.HasPrefix(sample, []byte{0xCF, 0xFA, 0xED, 0xFE}) ||
		bytes.HasPrefix(sample, []byte{0xCA, 0xFE, 0xBA, 0xBE}) {
		return true
	}
	return false
}

func isDangerousMime(mime string) bool {
	m := strings.ToLower(strings.TrimSpace(strings.Split(mime, ";")[0]))
	switch m {
	case "application/x-msdownload",
		"application/x-dosexec",
		"application/x-executable",
		"application/x-sh",
		"application/x-shellscript",
		"application/javascript",
		"text/javascript",
		"application/x-httpd-php":
		return true
	default:
		return false
	}
}

// ResolveSafeUploadPath ensures storedName stays strictly inside uploadDir with no path traversal.
func ResolveSafeUploadPath(uploadDir string, storedName string) (string, error) {
	if storedName == "" || strings.ContainsAny(storedName, `/\`) || strings.Contains(storedName, "..") {
		return "", ErrInvalidPath
	}
	baseDir, err := filepath.Abs(uploadDir)
	if err != nil {
		return "", ErrInvalidPath
	}
	targetPath, err := filepath.Abs(filepath.Join(baseDir, storedName))
	if err != nil {
		return "", ErrInvalidPath
	}
	rel, err := filepath.Rel(baseDir, targetPath)
	if err != nil || rel == "." || rel == ".." || strings.HasPrefix(rel, ".."+string(filepath.Separator)) {
		return "", ErrInvalidPath
	}
	return targetPath, nil
}

// ValidateUUID validates standard UUID strings.
func ValidateUUID(id string) bool {
	_, err := uuid.Parse(strings.TrimSpace(id))
	return err == nil
}

// ClassifyExtension maps a file extension to a UI/filtering category.
func ClassifyExtension(ext string) string {
	lower := strings.ToLower(strings.TrimSpace(ext))
	lower = "." + strings.TrimPrefix(lower, ".")
	for cat, exts := range categoryExtensions {
		for _, candidate := range exts {
			if lower == candidate {
				return cat
			}
		}
	}
	return "other"
}

// ExtensionsForCategory returns the extensions belonging to a filter category.
func ExtensionsForCategory(cat string) []string {
	return categoryExtensions[strings.ToLower(strings.TrimSpace(cat))]
}

// AllKnownCategoryExtensions returns all extensions belonging to named categories.
func AllKnownCategoryExtensions() []string {
	var all []string
	for _, exts := range categoryExtensions {
		all = append(all, exts...)
	}
	return all
}
