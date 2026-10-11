import creatureFrame from "../../assets/cards/CardFront.webp";
import spellFrame from "../../assets/cards/CardFrontSort.webp";
import equipmentFrame from "../../assets/cards/CardFrontEquip.webp";
import buildingFrame from "../../assets/cards/CardFrontBat.webp";

// Card front artwork per card_type, in a fixed order so callers can load them
// together (Promise.all / useTexture) and rebuild the map with framesFromList.
export const FRAME_TYPES = ["creature", "spell", "equipment", "building"];
export const FRAME_URLS = [creatureFrame, spellFrame, equipmentFrame, buildingFrame];

export function framesFromList(list) {
  return Object.fromEntries(FRAME_TYPES.map((type, i) => [type, list[i]]));
}

export function frameFor(images, cardType) {
  return images.frames[cardType] ?? images.frames.creature;
}
