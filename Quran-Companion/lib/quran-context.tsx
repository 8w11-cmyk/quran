import { createContext, useContext, useState, useEffect, useMemo, useCallback, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SURAHS, TOTAL_AYAHS } from '@/constants/quran-data';

interface LastRead {
  surahNumber: number;
  ayahNumber: number;
  timestamp: number;
}

interface Bookmark {
  surahNumber: number;
  ayahNumber: number;
  timestamp: number;
}

interface QuranContextValue {
  lastRead: LastRead | null;
  setLastRead: (surah: number, ayah: number) => void;
  completedSurahs: number[];
  markSurahComplete: (surahNumber: number) => void;
  bookmarks: Bookmark[];
  addBookmark: (surah: number, ayah: number) => void;
  removeBookmark: (surah: number, ayah: number) => void;
  isBookmarked: (surah: number, ayah: number) => boolean;
  progress: number;
  readAyahs: number;
  isLoading: boolean;
}

const QuranContext = createContext<QuranContextValue | null>(null);

const KEYS = {
  LAST_READ: 'quran_last_read',
  COMPLETED: 'quran_completed_surahs',
  BOOKMARKS: 'quran_bookmarks',
};

export function QuranProvider({ children }: { children: ReactNode }) {
  const [lastRead, setLastReadState] = useState<LastRead | null>(null);
  const [completedSurahs, setCompletedSurahs] = useState<number[]>([]);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [lastReadData, completedData, bookmarkData] = await Promise.all([
        AsyncStorage.getItem(KEYS.LAST_READ),
        AsyncStorage.getItem(KEYS.COMPLETED),
        AsyncStorage.getItem(KEYS.BOOKMARKS),
      ]);
      if (lastReadData) setLastReadState(JSON.parse(lastReadData));
      if (completedData) setCompletedSurahs(JSON.parse(completedData));
      if (bookmarkData) setBookmarks(JSON.parse(bookmarkData));
    } catch (e) {
      console.error('Failed to load quran data:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const setLastRead = useCallback((surah: number, ayah: number) => {
    const data: LastRead = { surahNumber: surah, ayahNumber: ayah, timestamp: Date.now() };
    setLastReadState(data);
    AsyncStorage.setItem(KEYS.LAST_READ, JSON.stringify(data));
  }, []);

  const markSurahComplete = useCallback((surahNumber: number) => {
    setCompletedSurahs(prev => {
      if (prev.includes(surahNumber)) return prev;
      const next = [...prev, surahNumber];
      AsyncStorage.setItem(KEYS.COMPLETED, JSON.stringify(next));
      return next;
    });
  }, []);

  const addBookmark = useCallback((surah: number, ayah: number) => {
    setBookmarks(prev => {
      const exists = prev.some(b => b.surahNumber === surah && b.ayahNumber === ayah);
      if (exists) return prev;
      const next = [...prev, { surahNumber: surah, ayahNumber: ayah, timestamp: Date.now() }];
      AsyncStorage.setItem(KEYS.BOOKMARKS, JSON.stringify(next));
      return next;
    });
  }, []);

  const removeBookmark = useCallback((surah: number, ayah: number) => {
    setBookmarks(prev => {
      const next = prev.filter(b => !(b.surahNumber === surah && b.ayahNumber === ayah));
      AsyncStorage.setItem(KEYS.BOOKMARKS, JSON.stringify(next));
      return next;
    });
  }, []);

  const isBookmarked = useCallback((surah: number, ayah: number) => {
    return bookmarks.some(b => b.surahNumber === surah && b.ayahNumber === ayah);
  }, [bookmarks]);

  const readAyahs = useMemo(() => {
    return completedSurahs.reduce((total, surahNum) => {
      const surah = SURAHS.find(s => s.number === surahNum);
      return total + (surah?.versesCount || 0);
    }, 0);
  }, [completedSurahs]);

  const progress = useMemo(() => {
    return Math.round((readAyahs / TOTAL_AYAHS) * 100);
  }, [readAyahs]);

  const value = useMemo(() => ({
    lastRead,
    setLastRead,
    completedSurahs,
    markSurahComplete,
    bookmarks,
    addBookmark,
    removeBookmark,
    isBookmarked,
    progress,
    readAyahs,
    isLoading,
  }), [lastRead, setLastRead, completedSurahs, markSurahComplete, bookmarks, addBookmark, removeBookmark, isBookmarked, progress, readAyahs, isLoading]);

  return (
    <QuranContext.Provider value={value}>
      {children}
    </QuranContext.Provider>
  );
}

export function useQuran() {
  const context = useContext(QuranContext);
  if (!context) throw new Error('useQuran must be used within QuranProvider');
  return context;
}
