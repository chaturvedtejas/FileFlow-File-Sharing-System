package models

import "time"

type User struct {
	ID           string    `json:"id"`
	Email        string    `json:"email"`
	PasswordHash string    `json:"-"`
	CreatedAt    time.Time `json:"created_at"`
}

type UserSession struct {
	ID               string    `json:"id"`
	Email            string    `json:"email"`
	CreatedAt        time.Time `json:"created_at"`
	StorageUsed      int64     `json:"storage_used"`
	MaxStorageBytes  int64     `json:"max_storage_bytes"`
	MaxFileSizeBytes int64     `json:"max_file_size_bytes"`
}
