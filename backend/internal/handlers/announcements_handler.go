package handlers

import (
	"net/http"

	db "github.com/Micares/web-cardgame/database/generated"
	"github.com/Micares/web-cardgame/internal/middleware"
	"github.com/Micares/web-cardgame/internal/models"
	"github.com/Micares/web-cardgame/internal/repository"
)

// How many past announcements the admin history can show.
const announcementHistoryLimit = 20

func toModelAnnouncement(a db.ListAnnouncementsRow) models.Announcement {
	return models.Announcement{
		ID:             a.ID,
		AuthorID:       a.AuthorID,
		AuthorUsername: a.AuthorUsername,
		Content:        a.Content,
		Active:         a.Active,
		CreatedAt:      a.CreatedAt,
	}
}

func toModelAnnouncementFromActive(a db.ListActiveAnnouncementsRow) models.Announcement {
	return models.Announcement{
		ID:             a.ID,
		AuthorID:       a.AuthorID,
		AuthorUsername: a.AuthorUsername,
		Content:        a.Content,
		Active:         a.Active,
		CreatedAt:      a.CreatedAt,
	}
}

type AnnouncementHandler struct {
	repo repository.Repository
}

func NewAnnouncementHandler(repo repository.Repository) *AnnouncementHandler {
	return &AnnouncementHandler{repo: repo}
}

// ListAnnouncements returns the most recent announcements (active or not),
// newest first, for the admin history view.
func (h *AnnouncementHandler) ListAnnouncements(w http.ResponseWriter, r *http.Request) {
	rows, err := h.repo.ListAnnouncements(announcementHistoryLimit)
	if err != nil {
		http.Error(w, "server error", http.StatusInternalServerError)
		return
	}

	announcements := make([]models.Announcement, len(rows))
	for i, row := range rows {
		announcements[i] = toModelAnnouncement(row)
	}

	writeJSON(w, http.StatusOK, announcements)
}

func (h *AnnouncementHandler) ListActiveAnnouncements(w http.ResponseWriter, r *http.Request) {
	rows, err := h.repo.ListActiveAnnouncements()
	if err != nil {
		http.Error(w, "server error", http.StatusInternalServerError)
		return
	}

	announcements := make([]models.Announcement, len(rows))
	for i, row := range rows {
		announcements[i] = toModelAnnouncementFromActive(row)
	}

	writeJSON(w, http.StatusOK, announcements)
}

func (h *AnnouncementHandler) CreateAnnouncement(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(middleware.UserIDKey).(int64)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}

	req, ok := decodeJSON[models.CreateAnnouncementRequest](w, r)
	if !ok {
		return
	}
	if req.Content == "" {
		http.Error(w, "content is required", http.StatusBadRequest)
		return
	}

	if _, err := h.repo.CreateAnnouncement(userID, req.Content); err != nil {
		http.Error(w, "could not create announcement", http.StatusInternalServerError)
		return
	}

	h.writeHistory(w, http.StatusCreated)
}

// DeactivateAnnouncement lets an admin retract an announcement from the
// banner without deleting its history entry.
func (h *AnnouncementHandler) DeactivateAnnouncement(w http.ResponseWriter, r *http.Request) {
	id, ok := parseIDParam(w, r, "id", "announcement id")
	if !ok {
		return
	}

	if _, err := h.repo.DeactivateAnnouncement(id); err != nil {
		http.Error(w, "could not retract announcement", http.StatusInternalServerError)
		return
	}

	h.writeHistory(w, http.StatusOK)
}

func (h *AnnouncementHandler) writeHistory(w http.ResponseWriter, status int) {
	rows, err := h.repo.ListAnnouncements(announcementHistoryLimit)
	if err != nil {
		http.Error(w, "server error", http.StatusInternalServerError)
		return
	}
	announcements := make([]models.Announcement, len(rows))
	for i, row := range rows {
		announcements[i] = toModelAnnouncement(row)
	}

	writeJSON(w, status, announcements)
}
