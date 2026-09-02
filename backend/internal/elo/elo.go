// Package elo implements the standard chess Elo rating system, following
// https://mattmazzola.medium.com/implementing-the-elo-rating-system-a085f178e065 -
// used here to rank matchmaking players by skill (see the handlers package's
// matchmaking queue, which sorts by rating to pair close opponents).
package elo

import "math"

const K = 32.0

func Expected(ratingA, ratingB int32) float64 {
	return 1 / (1 + math.Pow(10, float64(ratingB-ratingA)/400))
}

func Updated(rating, opponentRating int32, score float64) int32 {
	return rating + int32(math.Round(K*(score-Expected(rating, opponentRating))))
}

func ApplyGameResult(ratings map[int64]int32, winnerID int64) map[int64]int32 {
	updated := make(map[int64]int32, len(ratings))
	for id, r := range ratings {
		updated[id] = r
	}

	winnerRating := ratings[winnerID]
	opponents := 0
	gain := 0
	for id, r := range ratings {
		if id == winnerID {
			continue
		}
		updated[id] = Updated(r, winnerRating, 0)
		gain += int(Updated(winnerRating, r, 1)) - int(winnerRating)
		opponents++
	}
	if opponents > 0 {
		updated[winnerID] = winnerRating + int32(gain/opponents)
	}
	return updated
}
