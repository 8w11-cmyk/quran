import { useState, useCallback } from 'react';
import { StyleSheet, Text, View, FlatList, Pressable, Platform, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { RECITERS, Reciter } from '@/constants/reciters';
import { SURAHS, SurahInfo, toArabicNumber } from '@/constants/quran-data';
import { useAudio } from '@/lib/audio-context';
import Colors from '@/constants/colors';

function ReciterChip({ reciter, isSelected, onPress }: { reciter: Reciter; isSelected: boolean; onPress: () => void }) {
  return (
    <Pressable
      style={[styles.reciterChip, isSelected && styles.reciterChipActive]}
      onPress={onPress}
    >
      <View style={[styles.reciterAvatar, isSelected && styles.reciterAvatarActive]}>
        <Ionicons name="person" size={16} color={isSelected ? '#fff' : Colors.light.primary} />
      </View>
      <Text style={[styles.reciterChipName, isSelected && styles.reciterChipNameActive]} numberOfLines={1}>
        {reciter.name}
      </Text>
    </Pressable>
  );
}

function SurahAudioItem({ surah, isPlaying, isLoading, onPlay }: { surah: SurahInfo; isPlaying: boolean; isLoading: boolean; onPlay: () => void }) {
  return (
    <Pressable
      style={({ pressed }) => [styles.surahRow, isPlaying && styles.surahRowPlaying, { opacity: pressed ? 0.8 : 1 }]}
      onPress={onPlay}
    >
      <View style={styles.surahRowRight}>
        <View style={[styles.surahNumBadge, isPlaying && styles.surahNumBadgePlaying]}>
          <Text style={[styles.surahNum, isPlaying && styles.surahNumPlaying]}>{toArabicNumber(surah.number)}</Text>
        </View>
        <View style={styles.surahRowInfo}>
          <Text style={[styles.surahName, isPlaying && styles.surahNamePlaying]}>{surah.name}</Text>
          <Text style={styles.surahVersesText}>{toArabicNumber(surah.versesCount)} آية</Text>
        </View>
      </View>
      <View style={[styles.playBtn, isPlaying && styles.playBtnActive]}>
        {isLoading ? (
          <ActivityIndicator size="small" color={isPlaying ? '#fff' : Colors.light.primary} />
        ) : (
          <Ionicons
            name={isPlaying ? 'pause' : 'play'}
            size={18}
            color={isPlaying ? '#fff' : Colors.light.primary}
          />
        )}
      </View>
    </Pressable>
  );
}

export default function RecitersScreen() {
  const insets = useSafeAreaInsets();
  const { currentReciter, setCurrentReciter, playingSurah, isPlaying, isLoading, playSurah, pauseAudio, resumeAudio, stopAudio, progress } = useAudio();
  const webTopInset = Platform.OS === 'web' ? 67 : 0;

  const handleReciterSelect = useCallback((reciter: Reciter) => {
    if (reciter.id !== currentReciter.id) {
      stopAudio();
      setCurrentReciter(reciter);
      if (Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
    }
  }, [currentReciter, setCurrentReciter, stopAudio]);

  const handleSurahPlay = useCallback(async (surah: SurahInfo) => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    if (playingSurah === surah.number) {
      if (isPlaying) {
        await pauseAudio();
      } else {
        await resumeAudio();
      }
    } else {
      await playSurah(surah.number);
    }
  }, [playingSurah, isPlaying, playSurah, pauseAudio, resumeAudio]);

  const playingSurahInfo = playingSurah ? SURAHS.find(s => s.number === playingSurah) : null;

  return (
    <View style={[styles.container, { paddingTop: insets.top + webTopInset }]}>
      <Text style={styles.title}>الاستماع</Text>

      <View style={styles.reciterSection}>
        <FlatList
          data={RECITERS}
          horizontal
          inverted
          showsHorizontalScrollIndicator={false}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.reciterList}
          renderItem={({ item }) => (
            <ReciterChip
              reciter={item}
              isSelected={currentReciter.id === item.id}
              onPress={() => handleReciterSelect(item)}
            />
          )}
        />
      </View>

      <View style={styles.selectedReciterBox}>
        <Ionicons name="mic" size={18} color={Colors.light.primary} />
        <Text style={styles.selectedReciterText}>{currentReciter.name}</Text>
      </View>

      <FlatList
        data={SURAHS}
        keyExtractor={item => item.number.toString()}
        renderItem={({ item }) => (
          <SurahAudioItem
            surah={item}
            isPlaying={playingSurah === item.number && isPlaying}
            isLoading={playingSurah === item.number && isLoading}
            onPlay={() => handleSurahPlay(item)}
          />
        )}
        contentContainerStyle={[styles.surahList, { paddingBottom: insets.bottom + (playingSurah ? 180 : 100) }]}
        showsVerticalScrollIndicator={false}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
      />

      {playingSurahInfo && (
        <View style={[styles.miniPlayer, { bottom: insets.bottom + (Platform.OS === 'web' ? 84 : 90) }]}>
          <View style={styles.miniPlayerProgress}>
            <View style={[styles.miniPlayerProgressFill, { width: `${progress * 100}%` }]} />
          </View>
          <View style={styles.miniPlayerContent}>
            <View style={styles.miniPlayerInfo}>
              <Text style={styles.miniPlayerSurah}>{playingSurahInfo.name}</Text>
              <Text style={styles.miniPlayerReciter}>{currentReciter.name}</Text>
            </View>
            <View style={styles.miniPlayerControls}>
              <Pressable onPress={() => isPlaying ? pauseAudio() : resumeAudio()}>
                <Ionicons name={isPlaying ? 'pause' : 'play'} size={28} color="#fff" />
              </Pressable>
              <Pressable onPress={stopAudio}>
                <Ionicons name="close" size={24} color="rgba(255,255,255,0.7)" />
              </Pressable>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.light.background },
  title: { fontSize: 28, fontFamily: 'Cairo_700Bold', color: Colors.light.text, textAlign: 'right', paddingHorizontal: 20, marginBottom: 14 },
  reciterSection: { marginBottom: 12 },
  reciterList: { paddingHorizontal: 20, gap: 10 },
  reciterChip: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8, backgroundColor: Colors.light.surface, borderRadius: 24, paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1, borderColor: Colors.light.border },
  reciterChipActive: { backgroundColor: Colors.light.primary, borderColor: Colors.light.primary },
  reciterAvatar: { width: 30, height: 30, borderRadius: 15, backgroundColor: Colors.light.primaryLight, justifyContent: 'center', alignItems: 'center' },
  reciterAvatarActive: { backgroundColor: 'rgba(255,255,255,0.2)' },
  reciterChipName: { fontFamily: 'Cairo_600SemiBold', fontSize: 13, color: Colors.light.text, maxWidth: 100 },
  reciterChipNameActive: { color: '#fff' },
  selectedReciterBox: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8, paddingHorizontal: 20, paddingVertical: 8, marginBottom: 8 },
  selectedReciterText: { fontFamily: 'Cairo_600SemiBold', fontSize: 14, color: Colors.light.primary },
  surahList: { paddingHorizontal: 20 },
  surahRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12 },
  surahRowPlaying: { backgroundColor: Colors.light.primaryLight, marginHorizontal: -10, paddingHorizontal: 10, borderRadius: 12 },
  surahRowRight: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, flex: 1 },
  surahNumBadge: { width: 38, height: 38, borderRadius: 10, backgroundColor: Colors.light.surfaceSecondary, justifyContent: 'center', alignItems: 'center' },
  surahNumBadgePlaying: { backgroundColor: Colors.light.primary },
  surahNum: { fontSize: 14, fontFamily: 'Cairo_700Bold', color: Colors.light.text },
  surahNumPlaying: { color: '#fff' },
  surahRowInfo: { flex: 1 },
  surahName: { fontFamily: 'Cairo_700Bold', fontSize: 16, color: Colors.light.text, textAlign: 'right' },
  surahNamePlaying: { color: Colors.light.primaryDark },
  surahVersesText: { fontFamily: 'Cairo_400Regular', fontSize: 12, color: Colors.light.textSecondary, textAlign: 'right' },
  playBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: Colors.light.primaryLight, justifyContent: 'center', alignItems: 'center' },
  playBtnActive: { backgroundColor: Colors.light.primary },
  separator: { height: 1, backgroundColor: Colors.light.border, marginRight: 50 },
  miniPlayer: { position: 'absolute', left: 16, right: 16, borderRadius: 16, backgroundColor: Colors.light.primary, overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.2, shadowRadius: 12, elevation: 8 },
  miniPlayerProgress: { height: 3, backgroundColor: 'rgba(255,255,255,0.2)' },
  miniPlayerProgressFill: { height: '100%', backgroundColor: Colors.light.gold },
  miniPlayerContent: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingVertical: 14 },
  miniPlayerInfo: { flex: 1 },
  miniPlayerSurah: { fontFamily: 'Cairo_700Bold', fontSize: 16, color: '#fff', textAlign: 'right' },
  miniPlayerReciter: { fontFamily: 'Cairo_400Regular', fontSize: 12, color: 'rgba(255,255,255,0.7)', textAlign: 'right' },
  miniPlayerControls: { flexDirection: 'row-reverse', alignItems: 'center', gap: 14 },
});
