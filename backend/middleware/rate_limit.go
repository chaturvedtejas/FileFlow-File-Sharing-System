package middleware

import (
	"net"
	"net/http"
	"strconv"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
)

type rateEntry struct {
	count       int
	windowStart time.Time
}

type RateLimiter struct {
	mu      sync.Mutex
	entries map[string]rateEntry
	limit   int
	window  time.Duration
	now     func() time.Time
}

func NewRateLimiter(limit int, window time.Duration) *RateLimiter {
	return &RateLimiter{entries: make(map[string]rateEntry), limit: limit, window: window, now: time.Now}
}

func (l *RateLimiter) Middleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		if l.limit <= 0 {
			c.Next()
			return
		}
		ip := clientIP(c.Request.RemoteAddr)
		key := c.FullPath() + "|" + ip
		now := l.now()
		l.mu.Lock()
		entry := l.entries[key]
		if entry.windowStart.IsZero() || now.Sub(entry.windowStart) >= l.window {
			entry = rateEntry{windowStart: now}
		}
		if entry.count >= l.limit {
			retry := int(l.window.Seconds() - now.Sub(entry.windowStart).Seconds())
			if retry < 1 {
				retry = 1
			}
			l.entries[key] = entry
			l.mu.Unlock()
			c.Header("Retry-After", strconv.Itoa(retry))
			c.AbortWithStatusJSON(http.StatusTooManyRequests, gin.H{"error": "Rate limit exceeded; try again later"})
			return
		}
		entry.count++
		l.entries[key] = entry
		for currentKey, current := range l.entries {
			if now.Sub(current.windowStart) > 2*l.window {
				delete(l.entries, currentKey)
			}
		}
		l.mu.Unlock()
		c.Next()
	}
}

func clientIP(remoteAddr string) string {
	host, _, err := net.SplitHostPort(remoteAddr)
	if err != nil {
		return remoteAddr
	}
	return host
}
