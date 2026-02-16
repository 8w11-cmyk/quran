import { useState, useMemo } from 'react';
import { StyleSheet, Text, View, FlatList, Pressable, TextInput, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { SURAHS, SurahInfo, toArabicNumber } from '@/constants/quran-data';
import { useQuran } from '@/lib/quran-context';
import Colors from '@/constants/colors';

type FilterType = 'all' | 'meccan' | 'medinan';

function SurahItem({ surah, isCompleted }: { surah: SurahInfo; isCompleted: boolean }) {
  return (
    <Pressable
      style={({ pressed }) => [styles.surahItem, { opacity: pressed ? 0.8 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }]}
      onPress={() => router.push({ pathname: '/surah/[id]', params: { id: surah.number.toString() } })}
    >
      <View style={styles.surahRight}>
        <View style={[styles.surahNumBadge, isCompleted && styles.surahNumBadgeComplete]}>
          <Text style={[styles.surahNum, isCompleted && styles.surahNumComplete]}>{toArabicNumber(surah.number)}</Text>
        </View>
        <View style={styles.surahInfo}>
          <Text style={styles.surahName}>{surah.name}</Text>
          <View style={styles.surahMeta}>
            <Text style={styles.surahMetaText}>
              {surah.revelationType === 'meccan' ? 'مكية' : 'مدنية'}
            </Text>
            <View style={styles.metaDot} />
            <Text style={styles.surahMetaText}>
              {toArabicNumber(surah.versesCount)} آية
            </Text>
          </View>
        </View>
      </View>
      <View style={styles.surahLeft}>
        {isCompleted && (
          <Ionicons name="checkmark-circle" size={22} color={Colors.light.success} />
        )}
        <Ionicons name="chevron-back" size={18} color={Colors.light.textTertiary} />
      </View>
    </Pressable>
  );
}

export default function QuranScreen() {
  const insets = useSafeAreaInsets();
  const { completedSurahs } = useQuran();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterType>('all');
  const webTopInset = Platform.OS === 'web' ? 67 : 0;

  const filtered = useMemo(() => {
    let result = SURAHS;
    if (filter !== 'all') result = result.filter(s => s.revelationType === filter);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      result = result.filter(s =>
        s.name.includes(q) ||
        s.englishName.toLowerCase().includes(q) ||
        s.number.toString() === q
      );
    }
    return result;
  }, [search, filter]);

  return (
    <View style={[styles.container, { paddingTop: insets.top + webTopInset }]}>
      <View style={styles.headerSection}>
        <Text style={styles.title}>القرآن الكريم</Text>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color={Colors.light.textTertiary} />
          <TextInput
            style={styles.searchInput}
            placeholder="ابحث عن سورة..."
            placeholderTextColor={Colors.light.textTertiary}
            value={search}
            onChangeText={setSearch}
            textAlign="right"
          />
          {search.length > 0 && (
            <Pressable onPress={() => setSearch('')}>
              <Ionicons name="close-circle" size={18} color={Colors.light.textTertiary} />
            </Pressable>
          )}
        </View>
        <View style={styles.filterRow}>
          {([['all', 'الكل'], ['meccan', 'مكية'], ['medinan', 'مدنية']] as const).map(([key, label]) => (
            <Pressable
              key={key}
              style={[styles.filterChip, filter === key && styles.filterChipActive]}
              onPress={() => setFilter(key as FilterType)}
            >
              <Text style={[styles.filterChipText, filter === key && styles.filterChipTextActive]}>{label}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={item => item.number.toString()}
        renderItem={({ item }) => (
          <SurahItem surah={item} isCompleted={completedSurahs.includes(item.number)} />
        )}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 100 }]}
        showsVerticalScrollIndicator={false}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="search-outline" size={48} color={Colors.light.textTertiary} />
            <Text style={styles.emptyText}>لا توجد نتائج</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.light.background },
  headerSection: { paddingHorizontal: 20, paddingBottom: 12 },
  title: { fontSize: 28, fontFamily: 'Cairo_700Bold', color: Colors.light.text, textAlign: 'right', marginBottom: 14 },
  searchBox: { flexDirection: 'row-reverse', alignItems: 'center', backgroundColor: Colors.light.surface, borderRadius: 14, paddingHorizontal: 14, height: 46, gap: 10, borderWidth: 1, borderColor: Colors.light.border },
  searchInput: { flex: 1, fontFamily: 'Cairo_400Regular', fontSize: 15, color: Colors.light.text, height: '100%' },
  filterRow: { flexDirection: 'row-reverse', gap: 8, marginTop: 12 },
  filterChip: { paddingHorizontal: 16, paddingVertical: 6, borderRadius: 20, backgroundColor: Colors.light.surface, borderWidth: 1, borderColor: Colors.light.border },
  filterChipActive: { backgroundColor: Colors.light.primary, borderColor: Colors.light.primary },
  filterChipText: { fontFamily: 'Cairo_600SemiBold', fontSize: 13, color: Colors.light.textSecondary },
  filterChipTextActive: { color: '#fff' },
  list: { paddingHorizontal: 20 },
  surahItem: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14 },
  surahRight: { flexDirection: 'row-reverse', alignItems: 'center', gap: 14, flex: 1 },
  surahNumBadge: { width: 42, height: 42, borderRadius: 12, backgroundColor: Colors.light.primaryLight, justifyContent: 'center', alignItems: 'center' },
  surahNumBadgeComplete: { backgroundColor: '#DCFCE7' },
  surahNum: { fontSize: 15, fontFamily: 'Cairo_700Bold', color: Colors.light.primary },
  surahNumComplete: { color: Colors.light.success },
  surahInfo: { flex: 1 },
  surahName: { fontSize: 18, fontFamily: 'Cairo_700Bold', color: Colors.light.text, textAlign: 'right' },
  surahMeta: { flexDirection: 'row-reverse', alignItems: 'center', gap: 6, marginTop: 2 },
  surahMetaText: { fontSize: 12, fontFamily: 'Cairo_400Regular', color: Colors.light.textSecondary },
  metaDot: { width: 3, height: 3, borderRadius: 1.5, backgroundColor: Colors.light.textTertiary },
  surahLeft: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8 },
  separator: { height: 1, backgroundColor: Colors.light.border, marginRight: 56 },
  emptyState: { alignItems: 'center', paddingTop: 60, gap: 12 },
  emptyText: { fontFamily: 'Cairo_400Regular', fontSize: 16, color: Colors.light.textTertiary },
});
