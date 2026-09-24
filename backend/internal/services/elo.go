// Elo rating helpers, following the standard chess Elo system:
// https://mattmazzola.medium.com/implementing-the-elo-rating-system-a085f178e065
// used to rank matchmaking players by skill.
package services

import "math"

const eloK = 32.0

func eloExpected(ratingA, ratingB int32) float64 {
	return 1 / (1 + math.Pow(10, float64(ratingB-ratingA)/400))
}

func eloUpdated(rating, opponentRating int32, score float64) int32 {
	return rating + int32(math.Round(eloK*(score-eloExpected(rating, opponentRating))))
}

// ApplyGameResult returns each player's new rating after a match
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
		updated[id] = eloUpdated(r, winnerRating, 0)
		gain += int(eloUpdated(winnerRating, r, 1)) - int(winnerRating)
		opponents++
	}
	if opponents > 0 {
		updated[winnerID] = winnerRating + int32(gain/opponents)
	}
	return updated
}
