import { createContext, useContext, useState, useCallback, useMemo, useRef, ReactNode } from 'react';
import { Audio } from 'expo-av';
import { RECITERS, getSurahAudioUrl, Reciter } from '@/constants/reciters';

interface AudioContextValue {
  currentReciter: Reciter;
  setCurrentReciter: (reciter: Reciter) => void;
  playingSurah: number | null;
  isPlaying: boolean;
  isLoading: boolean;
  playSurah: (surahNumber: number) => Promise<void>;
  pauseAudio: () => Promise<void>;
  resumeAudio: () => Promise<void>;
  stopAudio: () => Promise<void>;
  progress: number;
  duration: number;
  position: number;
}

const AudioContext = createContext<AudioContextValue | null>(null);

export function AudioProvider({ children }: { children: ReactNode }) {
  const [currentReciter, setCurrentReciter] = useState<Reciter>(RECITERS[0]);
  const [playingSurah, setPlayingSurah] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [position, setPosition] = useState(0);
  const soundRef = useRef<Audio.Sound | null>(null);

  const cleanupSound = useCallback(async () => {
    if (soundRef.current) {
      try {
        await soundRef.current.unloadAsync();
      } catch (e) {}
      soundRef.current = null;
    }
    setIsPlaying(false);
    setProgress(0);
    setDuration(0);
    setPosition(0);
  }, []);

  const playSurah = useCallback(async (surahNumber: number) => {
    await cleanupSound();
    setIsLoading(true);
    setPlayingSurah(surahNumber);

    try {
      await Audio.setAudioModeAsync({
        playsInSilentModeIOS: true,
        staysActiveInBackground: true,
      });

      const url = getSurahAudioUrl(currentReciter, surahNumber);
      const { sound } = await Audio.Sound.createAsync(
        { uri: url },
        { shouldPlay: true },
        (status) => {
          if (status.isLoaded) {
            setIsPlaying(status.isPlaying);
            setDuration(status.durationMillis || 0);
            setPosition(status.positionMillis || 0);
            if (status.durationMillis && status.durationMillis > 0) {
              setProgress(status.positionMillis / status.durationMillis);
            }
            if (status.didJustFinish) {
              setPlayingSurah(null);
              setIsPlaying(false);
              setProgress(0);
            }
          }
        }
      );
      soundRef.current = sound;
    } catch (e) {
      console.error('Failed to play audio:', e);
      setPlayingSurah(null);
    } finally {
      setIsLoading(false);
    }
  }, [currentReciter, cleanupSound]);

  const pauseAudio = useCallback(async () => {
    if (soundRef.current) {
      await soundRef.current.pauseAsync();
    }
  }, []);

  const resumeAudio = useCallback(async () => {
    if (soundRef.current) {
      await soundRef.current.playAsync();
    }
  }, []);

  const stopAudio = useCallback(async () => {
    setPlayingSurah(null);
    await cleanupSound();
  }, [cleanupSound]);

  const value = useMemo(() => ({
    currentReciter,
    setCurrentReciter,
    playingSurah,
    isPlaying,
    isLoading,
    playSurah,
    pauseAudio,
    resumeAudio,
    stopAudio,
    progress,
    duration,
    position,
  }), [currentReciter, playingSurah, isPlaying, isLoading, playSurah, pauseAudio, resumeAudio, stopAudio, progress, duration, position]);

  return (
    <AudioContext.Provider value={value}>
      {children}
    </AudioContext.Provider>
  );
}

export function useAudio() {
  const context = useContext(AudioContext);
  if (!context) throw new Error('useAudio must be used within AudioProvider');
  return context;
}
