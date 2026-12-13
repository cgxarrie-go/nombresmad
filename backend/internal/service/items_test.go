package service

import (
	"errors"
	"testing"

	"nombresmad/backend/internal/model"
)

type itemIDValidationStore struct {
	itemStore
}

func (s *itemIDValidationStore) Create(it model.Item) (model.Item, error) { return it, nil }
func (s *itemIDValidationStore) Update(_ int, it model.Item) (model.Item, error) {
	return it, nil
}

func TestItemsRejectInvalidIDsOnCreateAndUpdate(t *testing.T) {
	items := NewItems(&itemIDValidationStore{}, nil)
	for _, test := range []struct {
		name string
		id   int
	}{
		{name: "zero", id: 0},
		{name: "above-database-range", id: model.MaxItemID + 1},
	} {
		t.Run(test.name, func(t *testing.T) {
			_, createErr := items.Create(model.Item{ID: test.id})
			_, updateErr := items.Update(1, model.Item{ID: test.id})
			for _, err := range []error{createErr, updateErr} {
				var invalid *model.InvalidError
				if !errors.As(err, &invalid) {
					t.Fatalf("expected invalid item number error, got %v", err)
				}
			}
		})
	}
}
