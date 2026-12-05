# FileFlow

FileFlow is a self-hosted file-sharing system built with Go, Gin, SQLite, React, and Vite. Users get a private file workspace, authenticated management APIs, and public expiring share links.

![Illustrative FileFlow dashboard preview](docs/screenshots/dashboard-preview.svg)

> The image above is an illustrative UI preview. Real data and account limits are loaded from your FileFlow instance.

## Features

- **Accounts and sessions:** Registration and login with bcrypt password hashes, signed HS256 JWTs, and HTTP-only, SameSite cookies.
- **Private file management:** File list, search, filters, details, downloads, and deletion are scoped to the signed-in user. Public share routes remain accessible without an account.
- **Safe uploads:** Extension allowlist, actual MIME/signature checks, executable signature checks, JSON/XML/SVG validation, Office archive structure checks, sanitized names, and storage paths isolated from user filenames.
- **Quotas:** Configurable per-file and total per-user storage limits. Limits are enforced by the backend, including concurrent uploads.
- **Expiration:** New files receive a configured expiration time. Expired shares are unavailable immediately; a cleanup worker removes expired records and stored files at startup and on a schedule.
- **Rate limits:** Per-client-IP limits for authentication, uploads, and downloads. Forwarded IP headers are not trusted.
- **Existing dashboard:** Search, categories, sorting, storage analytics, transfer queue, share links, deletion confirmation, and health/settings remain available.
- **CI:** GitHub Actions runs all Go tests and builds the frontend on pushes to `main` and pull requests.

## Screenshot

The committed SVG is a design preview, not a capture of a running deployment. To see the live UI, follow the setup below, register an account, and open the dashboard.

## Requirements

- Go 1.24+
- Node.js 20+ and npm

## Local setup (Windows PowerShell)

### 1. Configure the backend

```powershell
cd backend
Copy-Item .env.example .env
```

Set a unique JWT signing secret of at least 32 characters in `backend/.env`. Generate a cryptographically random value in PowerShell:

```powershell
$bytes = New-Object byte[] 32
[Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
[Convert]::ToBase64String($bytes)
```

Paste the printed value after `JWT_SECRET=` in `.env`. Do not commit `.env` or reuse the sample secret. The backend refuses to start without a sufficiently long secret.

Run the API:

```powershell
go mod download
go run .
```

The API listens on `http://localhost:8080`. SQLite and the upload directory are created automatically. The first account created after upgrading claims any pre-authentication files, preserving the existing local vault.

### 2. Configure and run the frontend

In another PowerShell window:

```powershell
cd frontend
Copy-Item .env.example .env
npm ci
npm run dev
```

Open `http://localhost:5173`, create an account, and manage files from the dashboard. For production, serve the frontend and API over HTTPS and set `COOKIE_SECURE=true`.

### Configuration

Backend settings live in `backend/.env`:

| Variable | Default | Description |
|---|---:|---|
| `PORT` | `8080` | HTTP listen port |
| `UPLOAD_DIR` | `./uploads` | File storage directory |
| `DB_PATH` | `./fileflow.db` | SQLite database file |
| `MAX_FILE_SIZE_MB` | `100` | Absolute server upload ceiling |
| `USER_MAX_FILE_SIZE_MB` | `100` | Per-account maximum file size; capped by the server ceiling |
| `USER_MAX_STORAGE_MB` | `1024` | Per-account active storage quota |
| `FILE_EXPIRATION_HOURS` | `720` | Lifetime of new files and public share links; `0` disables expiration |
| `CLEANUP_INTERVAL_MINUTES` | `15` | Expired-file cleanup cadence |
| `JWT_SECRET` | required | Private signing secret, at least 32 characters |
| `JWT_TOKEN_LIFETIME_HOURS` | `24` | Session lifetime |
| `COOKIE_SECURE` | `false` | Set `true` when the API is served over HTTPS |
| `AUTH_RATE_LIMIT_PER_MINUTE` | `10` | Registration/login/logout requests per client IP and route |
| `UPLOAD_RATE_LIMIT_PER_MINUTE` | `30` | Upload requests per client IP |
| `DOWNLOAD_RATE_LIMIT_PER_MINUTE` | `120` | Direct and public-share download/info requests per client IP |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Explicit origins; wildcard is rejected because auth uses cookies |
| `FRONTEND_URL` | `http://localhost:5173` | Base URL used when constructing share URLs |
| `GIN_MODE` | `debug` | Gin mode (`debug`, `release`, or `test`) |

Frontend API URL is configured with `VITE_API_BASE_URL` in `frontend/.env` (defaults to `http://localhost:8080`).

## API

Base URL: `http://localhost:8080/api`. Auth endpoints set/clear an HTTP-only `fileflow_auth` cookie, which browser clients send automatically. Registration requires a valid email and a 12–72 byte password.

| Method | Path | Auth | Description |
|---|---|:---:|---|
| `GET` | `/health` | No | API, SQLite, storage, and configured limits |
| `POST` | `/auth/register` | No | Create an account and start a session (`{"email":"…","password":"…"}`) |
| `POST` | `/auth/login` | No | Authenticate and start a session |
| `GET` | `/auth/me` | Yes | Current account and storage quota |
| `POST` | `/auth/logout` | No | Clear the session cookie |
| `POST` | `/files/upload` | Yes | Multipart upload; use `files` (or legacy `file`) field |
| `GET` | `/files` | Yes | List own files; supports `search`, `type`, `sort`, `order` |
| `GET` | `/files/:id` | Yes | Own file metadata |
| `GET` | `/files/:id/download` | Yes | Download own file |
| `DELETE` | `/files/:id` | Yes | Delete own file and invalidate its share link |
| `GET` | `/share/:token` | No | Public share metadata until expiration/deletion |
| `GET` | `/share/:token/download` | No | Public share download until expiration/deletion |

Supported `type` filters: `all`, `images`, `documents`, `videos`, `audio`, `archives`, `code`, `other`. Sort values: `date`, `size`, `name`, `downloads`; order values: `asc`, `desc`. Upload results include an `expires_at` timestamp when expiration is enabled. Expired files are immediately excluded from APIs, then physically deleted by the cleanup worker.

Example:

```powershell
$body = @{ email = "you@example.com"; password = "choose-a-long-password" } | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri http://localhost:8080/api/auth/register `
  -ContentType application/json -Body $body -SessionVariable fileflowSession
Invoke-RestMethod -Uri http://localhost:8080/api/files -WebSession $fileflowSession
```

## Tests and builds

Run the same checks as CI:

```powershell
cd backend
go test ./...
```

```powershell
cd frontend
npm ci
npm run build
```

The backend tests cover password hashing/JWT verification, migration-backed SQLite repositories, category and owner scoping, quotas, expiry cleanup, rate limiting, MIME/content validation, and authenticated/public API flows including uploads, downloads, and deletion.

## License

FileFlow is distributed under the [MIT License](LICENSE).
