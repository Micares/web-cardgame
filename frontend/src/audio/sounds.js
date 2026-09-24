const uiFiles = import.meta.glob("../assets/audio/*.{mp3,ogg,wav,m4a}", {
  eager: true,
  query: "?url",
  import: "default",
});

function fileKey(path) {
  return path.split("/").pop().replace(/\.[^.]+$/, "").toLowerCase();
}

const uiSoundMap = {};
for (const [path, url] of Object.entries(uiFiles)) uiSoundMap[fileKey(path)] = url;

export const BACKGROUND_MUSIC_URL = uiSoundMap.music ?? null;
export const DEFAULT_PLAY_SOUND_URL = uiSoundMap.invoke ?? uiSoundMap.summon ?? null;

export function resolveCardSound(card) {
  return card?.sound_url || DEFAULT_PLAY_SOUND_URL;
}
