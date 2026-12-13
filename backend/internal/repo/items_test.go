package repo

import (
	"errors"
	"testing"

	"github.com/lib/pq"

	"nombresmad/backend/internal/model"
)

func TestItemIDWriteErrorMapsDuplicateNumbers(t *testing.T) {
	err := itemIDWriteError(&pq.Error{Code: "23505"})
	if !errors.Is(err, model.ErrItemIDExists) {
		t.Fatalf("expected duplicate item number error, got %v", err)
	}
}
