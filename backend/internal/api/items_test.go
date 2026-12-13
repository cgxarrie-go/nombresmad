package api

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"nombresmad/backend/internal/model"
)

func TestWriteErrReturnsConflictForDuplicateItemNumber(t *testing.T) {
	rec := httptest.NewRecorder()
	writeErr(rec, model.ErrItemIDExists)

	if rec.Code != http.StatusConflict {
		t.Fatalf("expected status %d, got %d", http.StatusConflict, rec.Code)
	}
	if got := rec.Body.String(); got != model.ErrItemIDExists.Error()+"\n" {
		t.Fatalf("unexpected error message: %q", got)
	}
}
