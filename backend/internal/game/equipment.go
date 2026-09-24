package game

func (s *State) detachEquipmentOf(creatureInstanceID int64) {
	for pid, owner := range s.Players {
		var attached []int64
		for _, c := range owner.Board {
			if c.CardType == "equipment" && c.EquippedTo == creatureInstanceID {
				attached = append(attached, c.InstanceID)
			}
		}
		for _, id := range attached {
			s.destroyBoardCard(pid, id)
		}
	}
}
