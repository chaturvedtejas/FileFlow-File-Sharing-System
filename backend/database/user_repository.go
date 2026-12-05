package database

import (
	"database/sql"
	"errors"
	"strings"
	"time"

	"fileflow/models"
)

var ErrEmailExists = errors.New("email already registered")
var ErrUserNotFound = errors.New("user not found")

type UserRepository struct {
	db *sql.DB
}

func NewUserRepository(db *sql.DB) *UserRepository {
	return &UserRepository{db: db}
}

func (r *UserRepository) Create(user *models.User) error {
	tx, err := r.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	_, err = tx.Exec(
		`INSERT INTO users (id, email, password_hash, created_at) VALUES (?, ?, ?, ?)`,
		user.ID, strings.ToLower(strings.TrimSpace(user.Email)), user.PasswordHash, user.CreatedAt.UTC(),
	)
	if err != nil {
		if strings.Contains(strings.ToLower(err.Error()), "unique") {
			return ErrEmailExists
		}
		return err
	}
	if _, err := tx.Exec(`UPDATE files SET owner_id = ? WHERE owner_id IS NULL`, user.ID); err != nil {
		return err
	}
	return tx.Commit()
}

func (r *UserRepository) GetByEmail(email string) (*models.User, error) {
	return r.scan(r.db.QueryRow(
		`SELECT id, email, password_hash, created_at FROM users WHERE email = ?`,
		strings.ToLower(strings.TrimSpace(email)),
	))
}

func (r *UserRepository) GetByID(id string) (*models.User, error) {
	return r.scan(r.db.QueryRow(
		`SELECT id, email, password_hash, created_at FROM users WHERE id = ?`,
		id,
	))
}

func (r *UserRepository) scan(row *sql.Row) (*models.User, error) {
	user := &models.User{}
	var createdAt time.Time
	if err := row.Scan(&user.ID, &user.Email, &user.PasswordHash, &createdAt); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, ErrUserNotFound
		}
		return nil, err
	}
	user.CreatedAt = createdAt.UTC()
	return user, nil
}
