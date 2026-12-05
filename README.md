# FileFlow — Modern File Sharing System

FileFlow is a modern, full-stack file-sharing application inspired by WeTransfer and Linear. Built with a **Go (Gin)** REST backend, **SQLite** persistence, local filesystem storage, and a **React + Vite + Tailwind CSS** dark-themed dashboard, FileFlow lets users upload files, generate unique UUID-based sharing links, track downloads, search and filter assets, and manage storage securely.

---

## Tech Stack

### Backend
- **Language:** Go
- **Web Framework:** Gin (`github.com/gin-gonic/gin`)
- **Database:** SQLite (`modernc.org/sqlite`, pure Go driver — no C compiler required)
- **Identifiers:** UUID v4 (`github.com/google/uuid`)
- **Configuration:** Environment variables + `.env` (`github.com/joho/godotenv`)

### Frontend
- **Library:** React 19 (JavaScript)
- **Build Tool:** Vite 6
- **Styling:** Tailwind CSS v4 (`@tailwindcss/vite`)
- **Routing:** React Router DOM v7
- **Icons:** Lucide React
- **HTTP Client:** Axios (with real-time upload progress tracking)

### Storage
- **File Content:** Local filesystem inside `backend/uploads/` using randomized UUID filenames
- **Metadata:** SQLite database (`backend/fileflow.db`) with automatic schema initialization

---

## Core Features

- **Drag & Drop + Multi-File Uploads:** Queue multiple files up to **100 MB per file** with live per-file progress bars, size/extension previews, and instant Copy Link actions.
- **Unique UUID Sharing Links:** Every uploaded file automatically receives a unique UUID `share_token` and shareable `/share/:token` download page.
- **Safe File Downloads:** Downloads preserve original filenames (`Content-Disposition: attachment`), serve safe MIME types, increment download counters atomically, and handle missing/deleted files gracefully.
- **Management Dashboard:** Dark-themed Linear-inspired interface with live stats (Total Files, Storage Used, Total Downloads, Shared Files), grid/list views, file details modal, share modal, delete confirmation modal, and toast notifications.
- **Search, Filtering & Sorting:** Search by filename/extension, filter by category (`Images`, `Documents`, `Videos`, `Audio`, `Archives`, `Data & Config`, `Other`), and sort by date, size, alphabetical name, or download count.
- **Security Controls:** Filename sanitization, path/directory traversal prevention, extension allowlist & executable blocklist, magic-byte inspection (PE/ELF/Mach-O/shebang detection), backend-enforced 100 MB stream limit, and `X-Content-Type-Options: nosniff` + sandboxed `Content-Security-Policy` headers on downloads.

---

## Project Structure

```text
FileFlow/
├── backend/
│   ├── config/
│   │   └── config.go            # Environment configuration loader
│   ├── database/
│   │   ├── db.go                # SQLite connection & auto-migration
│   │   └── file_repository.go   # SQL queries for CRUD, search, filter, stats
│   ├── handlers/
│   │   ├── file_handler.go      # Upload, list, details, download, delete endpoints
│   │   ├── health_handler.go    # /api/health readiness endpoint
│   │   └── share_handler.go     # Public /api/share/:token endpoints
│   ├── middleware/
│   │   ├── cors.go              # Configurable CORS middleware
│   │   └── security.go          # Baseline HTTP security headers
│   ├── models/
│   │   └── file.go              # Request/response & DB record structs
│   ├── services/
│   │   └── file_service.go      # Business logic & atomic disk/DB coordination
│   ├── utils/
│   │   └── security.go          # Filename sanitization, MIME/magic validation, path safety
│   ├── uploads/                 # Dedicated local file storage directory
│   ├── .env.example             # Sample backend environment configuration
│   ├── go.mod
│   └── main.go                  # Gin server entrypoint
├── frontend/
│   ├── public/
│   │   └── favicon.svg
│   ├── src/
│   │   ├── components/
│   │   │   ├── FileList.jsx
│   │   │   ├── FileTypeIcon.jsx
│   │   │   ├── Header.jsx
│   │   │   ├── Modals.jsx
│   │   │   ├── Sidebar.jsx
│   │   │   ├── StatsCards.jsx
│   │   │   ├── ToastContainer.jsx
│   │   │   └── UploadZone.jsx
│   │   ├── hooks/
│   │   │   ├── useFiles.js
│   │   │   └── useToast.jsx
│   │   ├── pages/
│   │   │   ├── AllFilesPage.jsx
│   │   │   ├── OverviewPage.jsx
│   │   │   ├── SettingsPage.jsx
│   │   │   ├── ShareDownloadPage.jsx
│   │   │   ├── SharedFilesPage.jsx
│   │   │   └── StoragePage.jsx
│   │   ├── services/
│   │   │   └── api.js           # Axios API client
│   │   ├── utils/
│   │   │   └── formatters.js    # Size/date formatting & client validation
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── .gitignore
└── README.md
```

---

## Prerequisites

- **Go** 1.24 or later (`go version`)
- **Node.js** 18+ and **npm** (`node -v`, `npm -v`)

---

## Environment Configuration

### Backend (`backend/.env`)
Copy `backend/.env.example` to `backend/.env` if you want to customize defaults:

```env
PORT=8080
UPLOAD_DIR=./uploads
DB_PATH=./fileflow.db
MAX_FILE_SIZE_MB=100
CORS_ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
FRONTEND_URL=http://localhost:5173
GIN_MODE=debug
```

### Frontend (`frontend/.env`)
Copy `frontend/.env.example` to `frontend/.env` if your backend runs on a non-default URL:

```env
VITE_API_BASE_URL=http://localhost:8080
```

---

## Installation & Running (Windows CMD)

Open **two separate Windows Command Prompt (CMD)** terminals.

### Terminal 1 — Backend (Go + SQLite)

```cmd
cd FileFlow\backend
copy .env.example .env
go mod tidy
go run .
```

The backend API will start at `http://localhost:8080`, automatically create `fileflow.db`, and ensure the `uploads` directory exists.

### Terminal 2 — Frontend (React + Vite)

```cmd
cd FileFlow\frontend
copy .env.example .env
npm install
npm run dev
```

The frontend dashboard will open at `http://localhost:5173`.

---

## REST API Documentation

Base URL: `http://localhost:8080/api`

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Returns API, SQLite database, and storage readiness plus max upload limit |
| `POST` | `/api/files/upload` | Multipart upload (`files` field); validates type/size (max 100 MB), stores file, returns metadata & share URL |
| `GET` | `/api/files` | Lists files with query params: `search`, `type` (`all`, `images`, `documents`, `videos`, `audio`, `archives`, `code`, `other`), `sort` (`date`, `size`, `name`, `downloads`), `order` (`asc`, `desc`) |
| `GET` | `/api/files/:id` | Retrieves full metadata for a specific file UUID |
| `GET` | `/api/files/:id/download` | Streams file safely with `Content-Disposition: attachment` and increments `download_count` |
| `DELETE` | `/api/files/:id` | Permanently deletes DB record and physical file, invalidating its sharing link |
| `GET` | `/api/share/:token` | Retrieves public shared file metadata (without internal paths) |
| `GET` | `/api/share/:token/download` | Downloads a shared file via its unique UUID token and increments `download_count` |

### Example Responses

**`GET /api/health`**
```json
{
  "status": "healthy",
  "service": "FileFlow API",
  "database": "ok",
  "storage": "ok",
  "max_file_size_mb": 100,
  "max_file_size_bytes": 104857600,
  "timestamp": "2026-12-04T06:00:00Z"
}
```

**`POST /api/files/upload` (`201 Created`)**
```json
{
  "message": "Uploaded 1 of 1 file(s)",
  "uploaded": 1,
  "failed": 0,
  "files": [
    {
      "id": "b6d9f1b4-8a1c-4a67-9a4a-8c34c543e211",
      "original_name": "design-spec.pdf",
      "file_extension": "pdf",
      "mime_type": "application/pdf",
      "file_size": 2481920,
      "share_token": "3a9f0c2e-7b21-4d8a-81be-74d8f440a912",
      "share_url": "http://localhost:5173/share/3a9f0c2e-7b21-4d8a-81be-74d8f440a912",
      "download_url": "/api/files/b6d9f1b4-8a1c-4a67-9a4a-8c34c543e211/download",
      "download_count": 0,
      "uploaded_at": "2026-12-04T06:01:00Z",
      "category": "documents"
    }
  ]
}
```
