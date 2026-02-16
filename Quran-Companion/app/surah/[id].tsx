import { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { StyleSheet, Text, View, FlatList, Pressable, ActivityIndicator, Platform, Dimensions } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Audio } from 'expo-av';
import { SURAHS, toArabicNumber } from '@/constants/quran-data';
import { useQuran } from '@/lib/quran-context';
import { useAudio } from '@/lib/audio-context';
import Colors from '@/constants/colors';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const AYAHS_PER_PAGE = 7;

interface Ayah {
  number: number;
  text: string;
  numberInSurah: number;
}

const BISMILLAH = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ';
const BISMILLAH_VARIANTS = [
  'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ',
  'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ',
];

function AyahRow({ ayah, isPlaying, isLoadingAudio, onPlay }: {
  ayah: Ayah;
  isPlaying: boolean;
  isLoadingAudio: boolean;
  onPlay: () => void;
}) {
  return (
    <View style={[rowStyles.container, isPlaying && rowStyles.containerPlaying]}>
      <View style={rowStyles.textRow}>
        <Text style={rowStyles.ayahText}>{ayah.text}</Text>
      </View>
      <View style={rowStyles.footer}>
        <Pressable
          onPress={onPlay}
          style={({ pressed }) => [rowStyles.playBtn, isPlaying && rowStyles.playBtnActive, { opacity: pressed ? 0.7 : 1 }]}
        >
          {isLoadingAudio ? (
            <ActivityIndicator size="small" color={isPlaying ? '#fff' : '#3D6B35'} />
          ) : (
            <Ionicons
              name={isPlaying ? 'pause' : 'play'}
              size={14}
              color={isPlaying ? '#fff' : '#3D6B35'}
            />
          )}
        </Pressable>
        <View style={[rowStyles.numBadge, isPlaying && rowStyles.numBadgeActive]}>
          <Text style={[rowStyles.numText, isPlaying && rowStyles.numTextActive]}>
            {toArabicNumber(ayah.numberInSurah)}
          </Text>
        </View>
      </View>
    </View>
  );
}

const rowStyles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderBottomColor: '#EDE7DA',
  },
  containerPlaying: {
    backgroundColor: '#F0EBD8',
  },
  textRow: { marginBottom: 10 },
  ayahText: {
    fontFamily: 'Amiri_400Regular',
    fontSize: 24,
    lineHeight: 50,
    textAlign: 'right',
    color: '#2A2A2A',
    writingDirection: 'rtl',
  },
  footer: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  numBadge: {
    minWidth: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#EFF5EC',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: '#C4D4BB',
  },
  numBadgeActive: { backgroundColor: '#3D6B35', borderColor: '#3D6B35' },
  numText: { fontFamily: 'Cairo_700Bold', fontSize: 13, color: '#3D6B35' },
  numTextActive: { color: '#fff' },
  playBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#EFF5EC',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#C4D4BB',
  },
  playBtnActive: { backgroundColor: '#3D6B35', borderColor: '#3D6B35' },
});

export default function SurahScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const surahNumber = parseInt(id || '1', 10);
  const surah = SURAHS.find(s => s.number === surahNumber);
  const prevSurah = SURAHS.find(s => s.number === surahNumber - 1);
  const nextSurah = SURAHS.find(s => s.number === surahNumber + 1);

  const { setLastRead, markSurahComplete } = useQuran();
  const { currentReciter } = useAudio();

  const [ayahs, setAyahs] = useState<Ayah[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [currentPage, setCurrentPage] = useState(0);
  const [playingAyah, setPlayingAyah] = useState<number | null>(null);
  const [ayahLoading, setAyahLoading] = useState<number | null>(null);
  const soundRef = useRef<Audio.Sound | null>(null);
  const pagerRef = useRef<FlatList>(null);
  const webTopInset = Platform.OS === 'web' ? 67 : 0;

  const pages = useMemo(() => {
    const result: Ayah[][] = [];
    for (let i = 0; i < ayahs.length; i += AYAHS_PER_PAGE) {
      result.push(ayahs.slice(i, i + AYAHS_PER_PAGE));
    }
    return result;
  }, [ayahs]);

  const fetchSurah = useCallback(async () => {
    setLoading(true);
    setError(false);
    setCurrentPage(0);
    try {
      const cacheKey = `surah_v3_${surahNumber}`;
      const cached = await AsyncStorage.getItem(cacheKey);
      if (cached) {
        setAyahs(JSON.parse(cached));
        setLoading(false);
        return;
      }

      const res = await fetch(`https://api.alquran.cloud/v1/surah/${surahNumber}`);
      const json = await res.json();
      if (json.data?.ayahs) {
        const ayahData: Ayah[] = json.data.ayahs.map((a: any) => {
          let text = a.text;
          if (surahNumber !== 1 && surahNumber !== 9 && a.numberInSurah === 1) {
            for (const variant of BISMILLAH_VARIANTS) {
              if (text.startsWith(variant)) {
                text = text.slice(variant.length).trim();
                break;
              }
            }
          }
          return { number: a.number, text, numberInSurah: a.numberInSurah };
        });
        setAyahs(ayahData);
        await AsyncStorage.setItem(cacheKey, JSON.stringify(ayahData));
      }
    } catch (e) {
      console.error('Failed to fetch surah:', e);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [surahNumber]);

  useEffect(() => {
    fetchSurah();
    return () => { cleanupAyahSound(); };
  }, [fetchSurah]);

  useEffect(() => {
    if (ayahs.length > 0) setLastRead(surahNumber, 1);
  }, [ayahs.length, surahNumber, setLastRead]);

  const cleanupAyahSound = async () => {
    if (soundRef.current) {
      try { await soundRef.current.unloadAsync(); } catch {}
      soundRef.current = null;
    }
    setPlayingAyah(null);
    setAyahLoading(null);
  };

  const playAyahAudio = useCallback(async (ayah: Ayah) => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    if (playingAyah === ayah.numberInSurah) {
      await cleanupAyahSound();
      return;
    }

    await cleanupAyahSound();
    setAyahLoading(ayah.numberInSurah);

    try {
      await Audio.setAudioModeAsync({ playsInSilentModeIOS: true, staysActiveInBackground: true });
      const url = `https://cdn.islamic.network/quran/audio/128/ar.alafasy/${ayah.number}.mp3`;
      const { sound } = await Audio.Sound.createAsync(
        { uri: url },
        { shouldPlay: true },
        (status) => {
          if (status.isLoaded && status.didJustFinish) {
            setPlayingAyah(null);
            setAyahLoading(null);
          }
        }
      );
      soundRef.current = sound;
      setPlayingAyah(ayah.numberInSurah);
    } catch (e) {
      console.error('Failed to play ayah:', e);
    } finally {
      setAyahLoading(null);
    }
  }, [playingAyah]);

  const navigateToSurah = useCallback((num: number) => {
    cleanupAyahSound();
    router.replace({ pathname: '/surah/[id]', params: { id: num.toString() } });
  }, []);

  const handleComplete = useCallback(() => {
    markSurahComplete(surahNumber);
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, [surahNumber, markSurahComplete]);

  const goNextPage = useCallback(() => {
    if (currentPage < pages.length - 1) {
      const next = currentPage + 1;
      pagerRef.current?.scrollToIndex({ index: next, animated: true });
      setCurrentPage(next);
      setLastRead(surahNumber, pages[next][0].numberInSurah);
    }
  }, [currentPage, pages, surahNumber, setLastRead]);

  const goPrevPage = useCallback(() => {
    if (currentPage > 0) {
      const prev = currentPage - 1;
      pagerRef.current?.scrollToIndex({ index: prev, animated: true });
      setCurrentPage(prev);
      setLastRead(surahNumber, pages[prev][0].numberInSurah);
    }
  }, [currentPage, pages, surahNumber, setLastRead]);

  const pageWidth = SCREEN_WIDTH;

  if (!surah) {
    return (
      <View style={[styles.centerContainer, { paddingTop: insets.top + webTopInset }]}>
        <Text style={styles.errorText}>السورة غير موجودة</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top + webTopInset }]}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} style={styles.topBtn}>
          <Ionicons name="arrow-forward" size={22} color="#3D6B35" />
        </Pressable>
        <View style={styles.topCenter}>
          <Text style={styles.topBarTitle}>{surah.name}</Text>
          <Text style={styles.topBarSub}>
            {surah.revelationType === 'meccan' ? 'مكية' : 'مدنية'} - {toArabicNumber(surah.versesCount)} آية
          </Text>
        </View>
        <Pressable onPress={handleComplete} style={styles.topBtn}>
          <Ionicons name="checkmark-done" size={22} color="#3D6B35" />
        </Pressable>
      </View>

      {loading && (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color="#3D6B35" />
          <Text style={styles.loadingText}>جاري تحميل السورة...</Text>
        </View>
      )}

      {error && !loading && (
        <View style={styles.loadingBox}>
          <Ionicons name="cloud-offline-outline" size={48} color="#999" />
          <Text style={styles.errorText}>فشل في تحميل السورة</Text>
          <Pressable style={styles.retryBtn} onPress={fetchSurah}>
            <Text style={styles.retryBtnText}>إعادة المحاولة</Text>
          </Pressable>
        </View>
      )}

      {!loading && !error && pages.length > 0 && (
        <>
          <FlatList
            ref={pagerRef}
            data={pages}
            horizontal
            pagingEnabled
            inverted
            showsHorizontalScrollIndicator={false}
            keyExtractor={(_, i) => i.toString()}
            getItemLayout={(_, index) => ({ length: pageWidth, offset: pageWidth * index, index })}
            onMomentumScrollEnd={(e) => {
              const idx = Math.round(e.nativeEvent.contentOffset.x / pageWidth);
              setCurrentPage(idx);
              if (pages[idx]?.[0]) setLastRead(surahNumber, pages[idx][0].numberInSurah);
            }}
            renderItem={({ item: pageAyahs, index: pageIndex }) => (
              <View style={[styles.pageContainer, { width: pageWidth }]}>
                <View style={styles.outerFrame}>
                  <View style={styles.innerFrame}>
                    {pageIndex === 0 && (
                      <>
                        <View style={styles.surahHeader}>
                          <View style={styles.surahHeaderLine} />
                          <View style={styles.surahHeaderCenter}>
                            <MaterialCommunityIcons name="star-four-points" size={12} color="#3D6B35" />
                            <Text style={styles.surahHeaderText}>سُورَةُ {surah.name}</Text>
                            <MaterialCommunityIcons name="star-four-points" size={12} color="#3D6B35" />
                          </View>
                          <View style={styles.surahHeaderLine} />
                        </View>

                        {surahNumber !== 9 && surahNumber !== 1 && (
                          <View style={styles.bismillahBox}>
                            <Text style={styles.bismillahText}>{BISMILLAH}</Text>
                          </View>
                        )}
                      </>
                    )}

                    <FlatList
                      data={pageAyahs}
                      scrollEnabled={true}
                      showsVerticalScrollIndicator={false}
                      keyExtractor={a => a.number.toString()}
                      renderItem={({ item: ayah }) => (
                        <AyahRow
                          ayah={ayah}
                          isPlaying={playingAyah === ayah.numberInSurah}
                          isLoadingAudio={ayahLoading === ayah.numberInSurah}
                          onPlay={() => playAyahAudio(ayah)}
                        />
                      )}
                    />

                    <View style={styles.frameCornerTL} />
                    <View style={styles.frameCornerTR} />
                    <View style={styles.frameCornerBL} />
                    <View style={styles.frameCornerBR} />
                  </View>
                </View>
              </View>
            )}
          />

          <View style={[styles.bottomBar, { paddingBottom: insets.bottom + (Platform.OS === 'web' ? 34 : 10) }]}>
            {playingAyah !== null && (
              <View style={styles.ayahPlayerBar}>
                <Pressable onPress={cleanupAyahSound} style={styles.ayahPlayerStop}>
                  <Ionicons name="stop" size={16} color="#fff" />
                </Pressable>
                <Text style={styles.ayahPlayerText}>
                  الآية {toArabicNumber(playingAyah)}
                </Text>
                <Ionicons name="volume-high" size={18} color="#3D6B35" />
              </View>
            )}

            <View style={styles.navRow}>
              <Pressable
                onPress={goNextPage}
                disabled={currentPage >= pages.length - 1}
                style={({ pressed }) => [styles.navArrowBtn, (currentPage >= pages.length - 1) && styles.navDisabled, { opacity: pressed ? 0.7 : 1 }]}
              >
                <Ionicons name="chevron-forward" size={20} color="#3D6B35" />
              </Pressable>

              {nextSurah ? (
                <Pressable
                  onPress={() => navigateToSurah(nextSurah.number)}
                  style={({ pressed }) => [styles.surahNavBtn, { opacity: pressed ? 0.8 : 1 }]}
                >
                  <Ionicons name="play-forward" size={14} color="#fff" />
                  <Text style={styles.surahNavBtnText}>{nextSurah.name}</Text>
                </Pressable>
              ) : <View style={{ width: 70 }} />}

              <View style={styles.pageIndicator}>
                <Text style={styles.pageIndicatorText}>
                  {toArabicNumber(currentPage + 1)} / {toArabicNumber(pages.length)}
                </Text>
              </View>

              {prevSurah ? (
                <Pressable
                  onPress={() => navigateToSurah(prevSurah.number)}
                  style={({ pressed }) => [styles.surahNavBtn, { opacity: pressed ? 0.8 : 1 }]}
                >
                  <Text style={styles.surahNavBtnText}>{prevSurah.name}</Text>
                  <Ionicons name="play-back" size={14} color="#fff" />
                </Pressable>
              ) : <View style={{ width: 70 }} />}

              <Pressable
                onPress={goPrevPage}
                disabled={currentPage <= 0}
                style={({ pressed }) => [styles.navArrowBtn, currentPage <= 0 && styles.navDisabled, { opacity: pressed ? 0.7 : 1 }]}
              >
                <Ionicons name="chevron-back" size={20} color="#3D6B35" />
              </Pressable>
            </View>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FDF8F0' },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FDF8F0' },
  topBar: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#FFFCF5',
    borderBottomWidth: 1,
    borderBottomColor: '#E8DFD0',
  },
  topBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#EFF5EC', justifyContent: 'center', alignItems: 'center' },
  topCenter: { alignItems: 'center' },
  topBarTitle: { fontFamily: 'Cairo_700Bold', fontSize: 18, color: '#3D6B35' },
  topBarSub: { fontFamily: 'Cairo_400Regular', fontSize: 11, color: '#8B7355' },
  loadingBox: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 16 },
  loadingText: { fontFamily: 'Cairo_400Regular', fontSize: 14, color: '#999' },
  errorText: { fontFamily: 'Cairo_600SemiBold', fontSize: 16, color: '#999' },
  retryBtn: { backgroundColor: '#3D6B35', borderRadius: 12, paddingHorizontal: 24, paddingVertical: 10 },
  retryBtnText: { fontFamily: 'Cairo_600SemiBold', fontSize: 14, color: '#fff' },
  pageContainer: { flex: 1, paddingHorizontal: 10, paddingTop: 10 },
  outerFrame: {
    flex: 1,
    borderWidth: 2,
    borderColor: '#C4A265',
    borderRadius: 8,
    padding: 3,
    backgroundColor: '#FFFCF5',
  },
  innerFrame: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: '#D4B87A',
    borderRadius: 6,
    overflow: 'hidden',
    position: 'relative',
  },
  surahHeader: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 6,
    gap: 8,
  },
  surahHeaderLine: { flex: 1, height: 1.5, backgroundColor: '#C4A265' },
  surahHeaderCenter: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F5EFE0',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#D4B87A',
  },
  surahHeaderText: { fontFamily: 'Amiri_700Bold', fontSize: 18, color: '#3D6B35' },
  bismillahBox: {
    alignItems: 'center',
    paddingVertical: 12,
    marginHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E8DFD0',
  },
  bismillahText: { fontFamily: 'Amiri_700Bold', fontSize: 22, color: '#3D6B35', lineHeight: 40 },
  frameCornerTL: { position: 'absolute', top: 0, left: 0, width: 14, height: 14, borderTopWidth: 2, borderLeftWidth: 2, borderColor: '#C4A265' },
  frameCornerTR: { position: 'absolute', top: 0, right: 0, width: 14, height: 14, borderTopWidth: 2, borderRightWidth: 2, borderColor: '#C4A265' },
  frameCornerBL: { position: 'absolute', bottom: 0, left: 0, width: 14, height: 14, borderBottomWidth: 2, borderLeftWidth: 2, borderColor: '#C4A265' },
  frameCornerBR: { position: 'absolute', bottom: 0, right: 0, width: 14, height: 14, borderBottomWidth: 2, borderRightWidth: 2, borderColor: '#C4A265' },
  bottomBar: {
    backgroundColor: '#FFFCF5',
    borderTopWidth: 1,
    borderTopColor: '#E8DFD0',
    paddingTop: 8,
    paddingHorizontal: 12,
  },
  ayahPlayerBar: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#EFF5EC',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#C4D4BB',
  },
  ayahPlayerStop: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#3D6B35',
    justifyContent: 'center',
    alignItems: 'center',
  },
  ayahPlayerText: { flex: 1, fontFamily: 'Cairo_600SemiBold', fontSize: 13, color: '#3D6B35', textAlign: 'right' },
  navRow: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 4,
  },
  navArrowBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EFF5EC',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#C4D4BB',
  },
  navDisabled: { opacity: 0.3 },
  surahNavBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#3D6B35',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
  },
  surahNavBtnText: { fontFamily: 'Cairo_600SemiBold', fontSize: 11, color: '#fff' },
  pageIndicator: {
    backgroundColor: '#EFF5EC',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#3D6B35',
  },
  pageIndicatorText: { fontFamily: 'Cairo_700Bold', fontSize: 13, color: '#3D6B35' },
});
