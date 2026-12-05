package auth

import (
	"testing"
	"time"
)

func TestPasswordHashing(t *testing.T) {
	hash, err := HashPassword("correct horse battery staple")
	if err != nil {
		t.Fatal(err)
	}
	if VerifyPassword(hash, "incorrect password") {
		t.Fatal("wrong password unexpectedly verified")
	}
	if !VerifyPassword(hash, "correct horse battery staple") {
		t.Fatal("correct password did not verify")
	}
}

func TestTokenVerificationRejectsTamperedExpiredAndWrongSecret(t *testing.T) {
	now := time.Date(2026, 12, 5, 0, 0, 0, 0, time.UTC)
	secret := []byte("a sufficiently long test jwt secret value")
	token, err := SignToken("user-id", secret, time.Hour, now)
	if err != nil {
		t.Fatal(err)
	}
	claims, err := VerifyToken(token, secret, now.Add(time.Minute))
	if err != nil || claims.Subject != "user-id" {
		t.Fatalf("valid token verification = %#v, %v", claims, err)
	}
	if _, err := VerifyToken(token+"x", secret, now); err == nil {
		t.Fatal("tampered token unexpectedly verified")
	}
	if _, err := VerifyToken(token, []byte("another sufficiently long secret"), now); err == nil {
		t.Fatal("token verified with wrong secret")
	}
	if _, err := VerifyToken(token, secret, now.Add(2*time.Hour)); err == nil {
		t.Fatal("expired token unexpectedly verified")
	}
}
