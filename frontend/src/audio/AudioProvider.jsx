import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { BACKGROUND_MUSIC_URL, resolveCardSound } from "./sounds";

const AudioContext = createContext(null);

// eslint-disable-next-line react-refresh/only-export-components -- context hook lives next to its provider
export function useAudio() {
  return useContext(AudioContext) ?? FALLBACK;
}

// Used if a component calls useAudio() outside the provider (shouldn't happen,
// but keeps things from crashing).
const FALLBACK = {
  musicVolume: 0,
  sfxVolume: 0,
  muted: true,
  setMusicVolume: () => {},
  setSfxVolume: () => {},
  setMuted: () => {},
  playCardSound: () => {},
};

const LS_MUSIC = "audio:musicVolume";
const LS_SFX = "audio:sfxVolume";
const LS_MUTED = "audio:muted";

function readNumber(key, fallback) {
  const raw = Number(localStorage.getItem(key));
  return Number.isFinite(raw) && raw >= 0 && raw <= 1 ? raw : fallback;
}

export default function AudioProvider({ children }) {
  const [musicVolume, setMusicVolumeState] = useState(() => readNumber(LS_MUSIC, 0.35));
  const [sfxVolume, setSfxVolumeState] = useState(() => readNumber(LS_SFX, 0.7));
  const [muted, setMutedState] = useState(() => localStorage.getItem(LS_MUTED) === "1");

  const musicRef = useRef(null);
  const sfxVolumeRef = useRef(sfxVolume);
  const musicVolumeRef = useRef(musicVolume);
  const mutedRef = useRef(muted);

  // Mirror the current settings into refs so the music-element effect and the
  // one-shot SFX player can read them without being re-created on every change.
  useEffect(() => {
    sfxVolumeRef.current = sfxVolume;
    musicVolumeRef.current = musicVolume;
    mutedRef.current = muted;
  }, [sfxVolume, musicVolume, muted]);

  const setMusicVolume = useCallback((v) => {
    setMusicVolumeState(v);
    localStorage.setItem(LS_MUSIC, String(v));
  }, []);
  const setSfxVolume = useCallback((v) => {
    setSfxVolumeState(v);
    localStorage.setItem(LS_SFX, String(v));
  }, []);
  const setMuted = useCallback((v) => {
    setMutedState(v);
    localStorage.setItem(LS_MUTED, v ? "1" : "0");
  }, []);

  // Background music: one looping element, created once. Browsers block
  // autoplay until the first user gesture, so we also (re)try to start it on
  // the first pointer/key event.
  useEffect(() => {
    if (!BACKGROUND_MUSIC_URL) return undefined;
    const audio = new Audio(BACKGROUND_MUSIC_URL);
    audio.loop = true;
    audio.preload = "auto";
    musicRef.current = audio;

    const tryPlay = () => {
      if (mutedRef.current || musicVolumeRef.current === 0) return;
      audio.volume = musicVolumeRef.current;
      audio.play().catch(() => {});
    };
    tryPlay();
    window.addEventListener("pointerdown", tryPlay, { once: true });
    window.addEventListener("keydown", tryPlay, { once: true });

    return () => {
      window.removeEventListener("pointerdown", tryPlay);
      window.removeEventListener("keydown", tryPlay);
      audio.pause();
      audio.src = "";
      musicRef.current = null;
    };
  }, []);

  // Keep the music element in sync with volume / mute, and pause it entirely
  // when it would be silent anyway.
  useEffect(() => {
    const audio = musicRef.current;
    if (!audio) return;
    const effective = muted ? 0 : musicVolume;
    audio.volume = effective;
    if (effective === 0) {
      audio.pause();
    } else if (audio.paused) {
      audio.play().catch(() => {});
    }
  }, [musicVolume, muted]);

  const playCardSound = useCallback((card) => {
    const url = resolveCardSound(card);
    if (!url) return;
    const effective = mutedRef.current ? 0 : sfxVolumeRef.current;
    if (effective === 0) return;
    const audio = new Audio(url);
    audio.volume = effective;
    audio.play().catch(() => {});
  }, []);

  const value = useMemo(
    () => ({
      musicVolume,
      sfxVolume,
      muted,
      setMusicVolume,
      setSfxVolume,
      setMuted,
      playCardSound,
    }),
    [musicVolume, sfxVolume, muted, setMusicVolume, setSfxVolume, setMuted, playCardSound]
  );

  return <AudioContext.Provider value={value}>{children}</AudioContext.Provider>;
}
